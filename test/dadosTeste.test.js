const test = require('node:test');
const assert = require('node:assert');
const { abrir } = require('../src/db');
const { popularDadosTeste } = require('../src/dadosTeste');

test('dados fictícios de validação: rede completa e telefones que não existem', async () => {
  const db = await abrir(':memory:');
  const agora = new Date(2026, 11, 29, 10, 30);
  const resumo = await popularDadosTeste(db, agora);
  assert.strictEqual(resumo.unidades, 7);
  assert.ok(resumo.agendamentos > 1000 && resumo.fechamentos > 50);
  const tels = await db.all('SELECT telefone FROM clientes');
  assert.ok(tels.every((t) => /^\(00\) 9\d{4}-\d{4}$/.test(t.telefone)), 'todos os telefones com DDD 00');
  const emails = await db.all('SELECT email FROM clientes WHERE email IS NOT NULL');
  assert.ok(emails.every((e) => e.email.endsWith('@example.com')));
  assert.strictEqual(await popularDadosTeste(db, agora), false, 'não duplica');
  // Mesma semente, mesmos dados (vários servidores da Vercel mostram a mesma base)
  const outro = await abrir(':memory:');
  await popularDadosTeste(outro, agora);
  const ultimo = (d) => d.get('SELECT cliente_id, data, hora, status FROM agendamentos ORDER BY id DESC LIMIT 1');
  assert.deepStrictEqual(await ultimo(db), await ultimo(outro));
});

test('sistema de teste: login continua valendo em outro servidor (outro banco temporário)', async () => {
  process.env.MODO_TESTE = '1';
  delete require.cache[require.resolve('../src/rotas')];
  const { criarApp } = require('../src/rotas');
  const subir = async () => {
    const db = await abrir(':memory:');
    await popularDadosTeste(db, new Date());
    const srv = criarApp(db).listen(0);
    await new Promise((r) => srv.once('listening', r));
    return { srv, base: `http://localhost:${srv.address().port}` };
  };
  const [a, b] = [await subir(), await subir()];
  try {
    const login = await fetch(`${a.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'centro@diniz.com', senha: 'diniz123' }) });
    assert.strictEqual(login.status, 200);
    const cookie = login.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    const me = await (await fetch(`${b.base}/api/auth/me`, { headers: { cookie } })).json();
    assert.strictEqual(me.usuario?.email, 'centro@diniz.com');
    const falso = cookie.replace(/sessao_teste=\d+/, 'sessao_teste=1');
    assert.strictEqual((await (await fetch(`${b.base}/api/auth/me`, { headers: { cookie: falso } })).json()).usuario, null, 'assinatura protege o cookie');
  } finally {
    a.srv.close();
    b.srv.close();
    delete process.env.MODO_TESTE;
    delete require.cache[require.resolve('../src/rotas')];
  }
});
