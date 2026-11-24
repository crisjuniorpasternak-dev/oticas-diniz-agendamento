process.env.TZ = 'America/Sao_Paulo';
const test = require('node:test');
const assert = require('node:assert');
const { abrir, popularDemo } = require('../src/db');
const { criarApp } = require('../src/rotas');
const { numeroWhatsapp } = require('../src/whatsapp');

// Evolution API falsa, em memória
const instancias = {};
const chamadas = [];
const evolutionFalsa = async (url, op = {}) => {
  const u = new URL(url);
  chamadas.push({ metodo: op.method, caminho: u.pathname + u.search, apikey: op.headers?.apikey, corpo: op.body ? JSON.parse(op.body) : null });
  const json = (status, d) => new Response(JSON.stringify(d), { status, headers: { 'Content-Type': 'application/json' } });
  if (op.headers?.apikey !== 'chave-teste') return json(401, { status: 401, error: 'Unauthorized', response: { message: 'Unauthorized' } });
  const [, , acao, nome] = u.pathname.split('/');
  if (u.pathname === '/instance/fetchInstances') return json(200, Object.entries(instancias).map(([name, i]) => ({ name, connectionStatus: i.estado, ownerJid: i.jid, profileName: i.perfil })));
  if (acao === 'create') {
    const n = JSON.parse(op.body).instanceName;
    instancias[n] = { estado: 'connecting' };
    return json(201, { instance: { instanceName: n, status: 'created' }, qrcode: { base64: 'data:image/png;base64,QRNOVO', pairingCode: null } });
  }
  if (acao === 'connectionState') return instancias[nome] ? json(200, { instance: { instanceName: nome, state: instancias[nome].estado } }) : json(404, { status: 404, response: { message: [`The "${nome}" instance does not exist`] } });
  if (acao === 'connect') return json(200, { base64: 'QRBASE64', code: '2@abc', pairingCode: u.searchParams.get('number') ? 'ABCD1234' : null, count: 1 });
  if (acao === 'logout') return json(200, { status: 'SUCCESS' });
  if (acao === 'delete') {
    delete instancias[nome];
    return json(200, { status: 'SUCCESS' });
  }
  if (u.pathname.startsWith('/message/sendText/')) return json(201, { key: { id: 'MSG1', remoteJid: JSON.parse(op.body).number + '@s.whatsapp.net' } });
  return json(404, { message: 'rota falsa inexistente' });
};

let base, servidor, db;
const relogio = new Date(2026, 10, 2, 9, 0);
test.before(async () => {
  db = await abrir(':memory:');
  await popularDemo(db, relogio);
  servidor = criarApp(db, { agora: () => relogio, evolution: { url: 'https://evo.teste', chave: 'chave-teste', prefixo: 'teste', fetchImpl: evolutionFalsa } }).listen(0);
  await new Promise((r) => servidor.once('listening', r));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
test.after(() => servidor.close());

async function entrar(email) {
  const r = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, senha: 'diniz123' }) });
  const cookie = r.headers.get('set-cookie').split(';')[0];
  return async (metodo, url, corpo) => {
    const resp = await fetch(base + url, { method: metodo, headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: corpo ? JSON.stringify(corpo) : undefined });
    return { status: resp.status, corpo: await resp.json() };
  };
}

test('número de WhatsApp é normalizado com o código do Brasil', () => {
  assert.strictEqual(numeroWhatsapp('(47) 99999-0000'), '5547999990000');
  assert.strictEqual(numeroWhatsapp('+55 47 3333-4444'), '554733334444');
  assert.strictEqual(numeroWhatsapp('123'), null);
});

test('unidade conecta pelo QR code, envia mensagem e desconecta', async () => {
  const gerente = await entrar('centro@diniz.com');
  const lista = await gerente('GET', '/api/whatsapp');
  assert.strictEqual(lista.status, 200);
  assert.strictEqual(lista.corpo.configurado, true);
  assert.strictEqual(lista.corpo.unidades.length, 1, 'gerente só vê a própria unidade');
  const loja = lista.corpo.unidades[0];
  assert.strictEqual(loja.estado, 'desconectado');

  // Primeira conexão cria a instância e já devolve o QR
  let r = await gerente('POST', `/api/whatsapp/${loja.loja_id}/conectar`, {});
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.corpo.instancia, `teste-unidade-${loja.loja_id}`);
  assert.match(r.corpo.qr, /^data:image\/png;base64,/);
  assert.ok(chamadas.every((c) => c.apikey === 'chave-teste'));

  // Renovar o QR usa o connect (base64 sem prefixo vira data URL)
  r = await gerente('POST', `/api/whatsapp/${loja.loja_id}/conectar`, {});
  assert.strictEqual(r.corpo.qr, 'data:image/png;base64,QRBASE64');
  r = await gerente('POST', `/api/whatsapp/${loja.loja_id}/conectar`, { numero: '(47) 98888-7777' });
  assert.strictEqual(r.corpo.codigo_pareamento, 'ABCD1234');
  assert.ok(chamadas.at(-1).caminho.endsWith('?number=5547988887777'));

  // Celular leu o QR
  instancias[`teste-unidade-${loja.loja_id}`] = { estado: 'open', jid: '5547988887777@s.whatsapp.net', perfil: 'Óticas Centro' };
  assert.strictEqual((await gerente('GET', `/api/whatsapp/${loja.loja_id}/estado`)).corpo.estado, 'conectado');
  const depois = (await gerente('GET', '/api/whatsapp')).corpo.unidades[0];
  assert.deepStrictEqual([depois.estado, depois.numero, depois.nome_perfil], ['conectado', '5547988887777', 'Óticas Centro']);

  r = await gerente('POST', `/api/whatsapp/${loja.loja_id}/enviar`, { numero: '47 99999-0000', texto: 'Olá!' });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(chamadas.at(-1).corpo, { number: '5547999990000', text: 'Olá!' });
  assert.strictEqual((await gerente('POST', `/api/whatsapp/${loja.loja_id}/enviar`, { numero: '12', texto: 'x' })).status, 400);
  const hist = (await gerente('GET', `/api/whatsapp/${loja.loja_id}/mensagens`)).corpo;
  assert.strictEqual(hist.length, 1);
  assert.strictEqual(hist[0].sucesso, 1);

  // Outra unidade é bloqueada
  const outra = (await (await entrar('admin@diniz.com'))('GET', '/api/whatsapp')).corpo.unidades.find((u) => u.loja_id !== loja.loja_id);
  assert.strictEqual((await gerente('POST', `/api/whatsapp/${outra.loja_id}/conectar`, {})).status, 403);

  // Lembrete de um agendamento, pela recepção
  const recepcao = await entrar('recepcao.centro@diniz.com');
  assert.strictEqual((await recepcao('GET', '/api/whatsapp')).status, 403, 'recepção não gerencia a conexão');
  const ag = (await recepcao('GET', '/api/agendamentos')).corpo.find((a) => a.cliente_telefone);
  r = await recepcao('POST', `/api/agendamentos/${ag.id}/whatsapp`, { texto: 'Lembrete do exame' });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(chamadas.at(-1).caminho, `/message/sendText/teste-unidade-${loja.loja_id}`);

  r = await gerente('POST', `/api/whatsapp/${loja.loja_id}/desconectar`, {});
  assert.strictEqual(r.status, 200);
  assert.ok(!instancias[`teste-unidade-${loja.loja_id}`]);
});

test('chave errada na Evolution vira mensagem clara', async () => {
  const s = criarApp(db, { evolution: { url: 'https://evo.teste', chave: 'errada', prefixo: 'teste', fetchImpl: evolutionFalsa } }).listen(0);
  await new Promise((r) => s.once('listening', r));
  const b = `http://127.0.0.1:${s.address().port}`;
  const login = await fetch(`${b}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@diniz.com', senha: 'diniz123' }) });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const lojas = await (await fetch(`${b}/api/lojas`, { headers: { Cookie: cookie } })).json();
  const r = await fetch(`${b}/api/whatsapp/${lojas[0].id}/conectar`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: '{}' });
  const corpo = await r.json();
  s.close();
  assert.strictEqual(r.status, 502);
  assert.match(corpo.erro, /HTTP 401/);
});
