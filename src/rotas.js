const express = require('express');
const cookieParser = require('cookie-parser');
const crypto = require('crypto');
const path = require('path');
const bcrypt = require('bcryptjs');
const { criarUnidade, configuracao, definirConfiguracao, novoToken } = require('./db');
const { PERFIS, ehAdmin, ehPrincipal, ehSupervisor, variasUnidades, gerencia, podeAgendar, perfisGerenciaveis, permissoes } = require('./permissoes');
const agenda = require('./agenda');
const integracao = require('./integracao');
const whatsapp = require('./whatsapp');

const DURACAO_SESSAO_H = 12;
const STATUS = ['agendado', 'confirmado', 'compareceu', 'faltou', 'cancelado'];

class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}
const falha = (status, msg) => {
  throw new ErroHttp(status, msg);
};

// Valores em reais: aceita número ou texto como "39,90", "R$ 1.234,50" ou "39.90"
const dinheiro = (v) => {
  if (typeof v === 'number') return Math.round(v * 100) / 100;
  let t = String(v ?? '').replace(/[R$\s]/g, '');
  if (!t) return 0;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};

// Login assinado do sistema de teste (MODO_TESTE=1): "<usuário>.<expira em ms>.<assinatura>"
const SESSAO_TESTE = process.env.MODO_TESTE === '1';
const segredoTeste = () => process.env.SESSAO_SEGREDO || 'visaomais-teste-local';
const assinaturaTeste = (corpo) => crypto.createHmac('sha256', segredoTeste()).update(corpo).digest('base64url');
const assinarSessaoTeste = (usuarioId) => {
  const corpo = `${usuarioId}.${Date.now() + DURACAO_SESSAO_H * 3600 * 1000}`;
  return `${corpo}.${assinaturaTeste(corpo)}`;
};
function lerSessaoTeste(valor) {
  const [id, expira, assinatura] = String(valor).split('.');
  if (!id || !expira || !assinatura) return null;
  const esperada = assinaturaTeste(`${id}.${expira}`);
  if (esperada.length !== assinatura.length || !crypto.timingSafeEqual(Buffer.from(esperada), Buffer.from(assinatura))) return null;
  return Number(expira) > Date.now() ? Number(id) : null;
}

function criarApp(db, { agora = () => new Date(), fetchImpl = fetch, evolution: confEvolution = whatsapp.configuracaoEvolution() } = {}) {
  const evolution = whatsapp.criarClienteEvolution({ ...confEvolution, fetchImpl: confEvolution.fetchImpl || fetchImpl });
  const instanciaDa = (lojaId) => whatsapp.nomeInstancia(confEvolution.prefixo || 'visaomais', lojaId);
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());

  const WEBHOOK = '/api/integracoes/crm/webhook';

  // Proteção simples contra CSRF: escrita na API só aceita JSON (exige preflight CORS).
  // O webhook do CRM é autenticado por token e pode vir como formulário.
  app.use('/api', (req, res, next) => {
    if (req.originalUrl.startsWith(WEBHOOK)) return next();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !req.is('application/json')) {
      return res.status(415).json({ erro: 'Envie os dados em JSON.' });
    }
    next();
  });

  const auditar = async (usuarioId, acao, entidade, entidadeId, detalhes) =>
    db.run(
      'INSERT INTO auditoria (usuario_id, acao, entidade, entidade_id, detalhes) VALUES (?,?,?,?,?)',
      usuarioId ?? null,
      acao,
      entidade ?? null,
      entidadeId ?? null,
      detalhes ? JSON.stringify(detalhes) : null
    );

  const usuarioPublico = (u) =>
    u && {
      id: u.id,
      nome: u.nome,
      email: u.email,
      telefone: u.telefone,
      perfil: u.perfil,
      perfil_rotulo: ehPrincipal(u) ? 'Administrador principal' : PERFIS[u.perfil]?.rotulo,
      loja_id: u.loja_id,
      lojas: u.lojas ?? undefined,
      pode_agendar: podeAgendar(u),
      principal: !!u.principal,
      ativo: !!u.ativo,
      criado_em: u.criado_em,
    };

  // ---------- Autenticação ----------
  app.use(async (req, res, next) => {
    const token = req.cookies.sessao;
    if (token) {
      const u = await db.get(
        `SELECT u.* FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
         WHERE s.token = ? AND s.expira_em > datetime('now') AND u.ativo = 1`,
        token
      );
      if (u) req.usuario = await comUnidades(u);
    }
    // Sistema de teste: cada servidor da Vercel tem o próprio banco temporário, então a sessão
    // gravada num servidor não existe no outro. Um cookie assinado mantém o login entre eles.
    if (!req.usuario && SESSAO_TESTE && req.cookies.sessao_teste) {
      const id = lerSessaoTeste(req.cookies.sessao_teste);
      const u = id && (await db.get('SELECT * FROM usuarios WHERE id = ? AND ativo = 1', id));
      if (u) req.usuario = await comUnidades(u);
    }
    next();
  });

  // Unidades que o usuário enxerga: null = todas (administrador)
  async function comUnidades(u) {
    if (ehAdmin(u)) u.lojas = null;
    else if (ehSupervisor(u)) u.lojas = (await db.all('SELECT loja_id FROM usuario_lojas WHERE usuario_id = ? ORDER BY loja_id', u.id)).map((x) => x.loja_id);
    else u.lojas = u.loja_id ? [u.loja_id] : [];
    return u;
  }

  const exigirLogin = (req, res, next) => (req.usuario ? next() : res.status(401).json({ erro: 'Faça login para continuar.' }));
  const exigir = (permissao) => [
    exigirLogin,
    (req, res, next) =>
      permissoes(req.usuario)[permissao] ? next() : res.status(403).json({ erro: 'Seu perfil não tem acesso a esta função.' }),
  ];

  const abrirSessao = async (res, usuarioId) => {
    const token = crypto.randomBytes(32).toString('hex');
    await db.run(
      `INSERT INTO sessoes (token, usuario_id, expira_em) VALUES (?, ?, datetime('now', '+${DURACAO_SESSAO_H} hours'))`,
      token,
      usuarioId
    );
    res.cookie('sessao', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production' || !!process.env.VERCEL,
      maxAge: DURACAO_SESSAO_H * 3600 * 1000,
    });
    if (SESSAO_TESTE)
      res.cookie('sessao_teste', assinarSessaoTeste(usuarioId), {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production' || !!process.env.VERCEL,
        maxAge: DURACAO_SESSAO_H * 3600 * 1000,
      });
  };

  const tentativas = new Map(); // e-mail -> { n, ate }
  app.post('/api/auth/login', async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const t = tentativas.get(email);
    if (t && t.ate > Date.now()) return res.status(429).json({ erro: 'Muitas tentativas. Aguarde alguns minutos.' });
    const u = await db.get('SELECT * FROM usuarios WHERE email = ?', email);
    if (!u || !u.ativo || !bcrypt.compareSync(String(req.body.senha || ''), u.senha_hash)) {
      const n = (t?.n || 0) + 1;
      tentativas.set(email, { n, ate: n >= 5 ? Date.now() + 5 * 60 * 1000 : 0 });
      return res.status(401).json({ erro: 'E-mail ou senha inválidos.' });
    }
    tentativas.delete(email);
    await db.run("DELETE FROM sessoes WHERE expira_em <= datetime('now')");
    await abrirSessao(res, u.id);
    await auditar(u.id, 'login', 'usuario', u.id);
    res.json({ usuario: usuarioPublico(await comUnidades(u)), permissoes: permissoes(u) });
  });

  app.post('/api/auth/logout', async (req, res) => {
    if (req.cookies.sessao) await db.run('DELETE FROM sessoes WHERE token = ?', req.cookies.sessao);
    res.clearCookie('sessao');
    res.clearCookie('sessao_teste');
    res.json({ ok: true });
  });

  app.get('/api/auth/me', async (req, res) => {
    if (!req.usuario) {
      // Mostra os acessos de demonstração na tela de login só quando o banco é o de demonstração
      const demo = !!(await db.get("SELECT 1 FROM usuarios WHERE email = 'admin@diniz.com'")) && (!process.env.VERCEL || process.env.MODO_TESTE === '1');
      return res.json({ usuario: null, demo, teste: process.env.MODO_TESTE === '1' });
    }
    const loja = req.usuario.loja_id ? await db.get('SELECT id, nome FROM lojas WHERE id = ?', req.usuario.loja_id) : null;
    res.json({ usuario: usuarioPublico(req.usuario), loja, permissoes: permissoes(req.usuario), teste: process.env.MODO_TESTE === '1' });
  });

  app.put('/api/perfil', exigirLogin, async (req, res) => {
    const u = req.usuario;
    const nome = req.body.nome !== undefined ? String(req.body.nome).trim() : u.nome;
    if (!nome) falha(400, 'Informe o nome.');
    const telefone = req.body.telefone !== undefined ? String(req.body.telefone).trim() || null : u.telefone;
    let hash = u.senha_hash;
    if (req.body.nova_senha) {
      if (!bcrypt.compareSync(String(req.body.senha_atual || ''), u.senha_hash)) falha(400, 'Senha atual incorreta.');
      if (String(req.body.nova_senha).length < 8) falha(400, 'A nova senha deve ter ao menos 8 caracteres.');
      hash = bcrypt.hashSync(String(req.body.nova_senha), 10);
    }
    await db.run('UPDATE usuarios SET nome = ?, telefone = ?, senha_hash = ? WHERE id = ?', nome, telefone, hash, u.id);
    await auditar(u.id, 'editar_perfil', 'usuario', u.id);
    res.json({ usuario: usuarioPublico(await comUnidades(await db.get('SELECT * FROM usuarios WHERE id = ?', u.id))) });
  });

  app.get('/api/saude', (req, res) => res.json({ ok: true }));

  // ---------- Escopo por unidade ----------
  // Administrador vê todas; supervisor, as unidades dele; os demais, só a sua.
  const podeLoja = (u, lojaId) => u.lojas === null || u.lojas.includes(Number(lojaId));
  const garantirLoja = (u, lojaId) => {
    if (!podeLoja(u, lojaId)) falha(403, 'Você não tem acesso a esta unidade.');
  };
  // Condição SQL das unidades visíveis, opcionalmente limitada à unidade pedida
  // (quem só tem uma unidade ignora a unidade pedida e fica na sua)
  const condLojas = (u, coluna, lojaPedida) => {
    if (lojaPedida && variasUnidades(u)) {
      garantirLoja(u, lojaPedida);
      return [`${coluna} = ?`, [Number(lojaPedida)]];
    }
    if (u.lojas === null) return ['1=1', []];
    if (!u.lojas.length) return ['0', []];
    return [`${coluna} IN (${u.lojas.map(() => '?').join(',')})`, [...u.lojas]];
  };
  // Unidade de um cadastro: quem vê várias escolhe; os demais usam a sua
  const lojaInformada = (u, lojaId) => {
    const id = variasUnidades(u) ? Number(lojaId) : u.loja_id;
    if (id) garantirLoja(u, id);
    return id;
  };

  // ---------- Unidades ----------
  app.get('/api/lojas', exigirLogin, async (req, res) => {
    const u = req.usuario;
    if (!ehAdmin(u)) {
      const [cond, p] = condLojas(u, 'id');
      return res.json(await db.all(`SELECT * FROM lojas WHERE ${cond} ${ehSupervisor(u) ? 'AND ativa = 1' : ''} ORDER BY nome`, ...p));
    }
    const todas = req.query.todas === '1';
    res.json(await db.all(`SELECT * FROM lojas ${todas ? '' : 'WHERE ativa = 1'} ORDER BY nome`));
  });

  const validarLoja = (b, atual = {}) => {
    const nome = String(b.nome ?? atual.nome ?? '').trim();
    if (!nome) falha(400, 'Informe o nome da unidade.');
    const dur = Number(b.duracao_consulta ?? atual.duracao_consulta ?? 30);
    if (!Number.isInteger(dur) || dur < 5 || dur > 240) falha(400, 'A duração do atendimento deve ficar entre 5 e 240 minutos.');
    const vagas = Number(b.vagas_por_horario ?? atual.vagas_por_horario ?? 1);
    if (!Number.isInteger(vagas) || vagas < 1 || vagas > 50) falha(400, 'Vagas por horário deve ficar entre 1 e 50.');
    const abre = b.hora_abertura ?? atual.hora_abertura ?? '09:00';
    const fecha = b.hora_fechamento ?? atual.hora_fechamento ?? '18:00';
    if (!agenda.horaValida(abre) || !agenda.horaValida(fecha) || abre >= fecha) falha(400, 'Horário de funcionamento inválido.');
    const metaBruta = b.meta_diaria === undefined ? atual.meta_diaria : b.meta_diaria;
    const meta = metaBruta === null || metaBruta === '' || metaBruta === undefined ? null : dinheiro(metaBruta);
    if (Number.isNaN(meta) || meta < 0) falha(400, 'Meta diária inválida.');
    return {
      nome,
      endereco: b.endereco ?? atual.endereco ?? null,
      cidade: b.cidade ?? atual.cidade ?? null,
      telefone: b.telefone ?? atual.telefone ?? null,
      hora_abertura: abre,
      hora_fechamento: fecha,
      duracao_consulta: dur,
      vagas_por_horario: vagas,
      meta_diaria: meta,
      chave_pix: String(b.chave_pix ?? atual.chave_pix ?? '').trim() || null,
      ativa: b.ativa === undefined ? (atual.ativa ?? 1) !== 0 : !!b.ativa,
    };
  };

  const validarEmail = (email) => {
    const e = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) falha(400, 'Informe um e-mail válido.');
    return e;
  };
  const validarSenha = (senha) => {
    if (!senha || String(senha).length < 8) falha(400, 'A senha deve ter ao menos 8 caracteres.');
    return String(senha);
  };

  // Criar uma unidade exige o e-mail e a senha de acesso dela
  app.post('/api/lojas', exigir('unidades'), async (req, res) => {
    const loja = validarLoja(req.body);
    const email = validarEmail(req.body.acesso_email);
    const senha = validarSenha(req.body.acesso_senha);
    if (await db.get('SELECT 1 FROM usuarios WHERE email = ?', email)) falha(409, 'Já existe um usuário com o e-mail de acesso informado.');
    const { lojaId } = await db.transacao((tx) =>
      criarUnidade(tx, loja, { email, senha, nome: req.body.acesso_nome, pode_agendar: !!req.body.acesso_pode_agendar })
    );
    await auditar(req.usuario.id, 'criar', 'unidade', lojaId, { ...loja, acesso_email: email });
    res.status(201).json(await db.get('SELECT * FROM lojas WHERE id = ?', lojaId));
  });

  app.put('/api/lojas/:id', exigir('unidades'), async (req, res) => {
    const atual = await db.get('SELECT * FROM lojas WHERE id = ?', Number(req.params.id));
    if (!atual) falha(404, 'Unidade não encontrada.');
    const l = validarLoja(req.body, atual);
    await db.run(
      'UPDATE lojas SET nome=?, endereco=?, cidade=?, telefone=?, hora_abertura=?, hora_fechamento=?, duracao_consulta=?, vagas_por_horario=?, meta_diaria=?, chave_pix=?, ativa=? WHERE id=?',
      l.nome, l.endereco, l.cidade, l.telefone, l.hora_abertura, l.hora_fechamento, l.duracao_consulta, l.vagas_por_horario, l.meta_diaria, l.chave_pix, l.ativa ? 1 : 0, atual.id
    );
    await auditar(req.usuario.id, 'editar', 'unidade', atual.id, req.body);
    res.json(await db.get('SELECT * FROM lojas WHERE id = ?', atual.id));
  });

  // Horários de atendimento da unidade (substitui a lista inteira)
  app.get('/api/lojas/:id/horarios', exigir('horarios'), async (req, res) => {
    garantirLoja(req.usuario, req.params.id);
    const loja = await db.get('SELECT * FROM lojas WHERE id = ?', Number(req.params.id));
    if (!loja) falha(404, 'Unidade não encontrada.');
    const horarios = await db.all('SELECT dia_semana, hora_inicio, hora_fim FROM horarios_loja WHERE loja_id = ? ORDER BY dia_semana, hora_inicio', loja.id);
    res.json({ loja, horarios });
  });

  app.put('/api/lojas/:id/horarios', exigir('horarios'), async (req, res) => {
    garantirLoja(req.usuario, req.params.id);
    const loja = await db.get('SELECT * FROM lojas WHERE id = ?', Number(req.params.id));
    if (!loja) falha(404, 'Unidade não encontrada.');
    const horarios = Array.isArray(req.body.horarios) ? req.body.horarios : falha(400, 'Envie a lista de horários.');
    for (const h of horarios) {
      const d = Number(h.dia_semana);
      if (!Number.isInteger(d) || d < 0 || d > 6) falha(400, 'Dia da semana inválido.');
      if (!agenda.horaValida(h.hora_inicio) || !agenda.horaValida(h.hora_fim) || h.hora_inicio >= h.hora_fim)
        falha(400, `Horário inválido na ${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][d]}.`);
    }
    const l = validarLoja({ duracao_consulta: req.body.duracao_consulta, vagas_por_horario: req.body.vagas_por_horario }, loja);
    await db.transacao(async (tx) => {
      await tx.run('DELETE FROM horarios_loja WHERE loja_id = ?', loja.id);
      for (const h of horarios)
        await tx.run('INSERT INTO horarios_loja (loja_id, dia_semana, hora_inicio, hora_fim) VALUES (?,?,?,?)', loja.id, Number(h.dia_semana), h.hora_inicio, h.hora_fim);
      await tx.run('UPDATE lojas SET duracao_consulta = ?, vagas_por_horario = ? WHERE id = ?', l.duracao_consulta, l.vagas_por_horario, loja.id);
    });
    await auditar(req.usuario.id, 'editar_horarios', 'unidade', loja.id, req.body);
    res.json({ ok: true });
  });

  app.get('/api/bloqueios', exigir('horarios'), async (req, res) => {
    const [cond, p] = condLojas(req.usuario, 'b.loja_id', req.query.loja_id);
    res.json(
      await db.all(
        `SELECT b.*, l.nome AS loja_nome FROM bloqueios_loja b JOIN lojas l ON l.id = b.loja_id
         WHERE b.data >= ? AND ${cond} ORDER BY b.data, b.hora_inicio`,
        agenda.hojeISO(agora()),
        ...p
      )
    );
  });

  app.post('/api/bloqueios', exigir('horarios'), async (req, res) => {
    const lojaId = lojaInformada(req.usuario, req.body.loja_id);
    if (!(await db.get('SELECT 1 FROM lojas WHERE id = ?', lojaId))) falha(400, 'Escolha a unidade.');
    const { data } = req.body;
    const hi = req.body.hora_inicio || '00:00';
    const hf = req.body.hora_fim || '23:59';
    if (!agenda.dataValida(data)) falha(400, 'Data inválida.');
    if (!agenda.horaValida(hi) || !agenda.horaValida(hf) || hi >= hf) falha(400, 'Horário inválido.');
    const id = (
      await db.run('INSERT INTO bloqueios_loja (loja_id, data, hora_inicio, hora_fim, motivo) VALUES (?,?,?,?,?)', lojaId, data, hi, hf, req.body.motivo || null)
    ).lastInsertRowid;
    await auditar(req.usuario.id, 'criar', 'bloqueio', id, req.body);
    const afetados = await db.all(
      `SELECT a.id, a.hora, c.nome AS cliente_nome FROM agendamentos a JOIN clientes c ON c.id = a.cliente_id
       WHERE a.loja_id = ? AND a.data = ? AND a.status IN ('agendado','confirmado') AND a.hora >= ? AND a.hora < ?`,
      lojaId, data, hi, hf
    );
    res.status(201).json({ id, agendamentos_afetados: afetados });
  });

  app.delete('/api/bloqueios/:id', exigir('horarios'), async (req, res) => {
    const b = await db.get('SELECT * FROM bloqueios_loja WHERE id = ?', Number(req.params.id));
    if (!b || !podeLoja(req.usuario, b.loja_id)) falha(404, 'Bloqueio não encontrado.');
    await db.run('DELETE FROM bloqueios_loja WHERE id = ?', b.id);
    await auditar(req.usuario.id, 'excluir', 'bloqueio', b.id, b);
    res.json({ ok: true });
  });

  // ---------- Usuários ----------
  // Usuário alvo está no escopo de quem o gerencia?
  const noEscopo = (eu, alvo) =>
    perfisGerenciaveis(eu).includes(alvo.perfil) && (ehAdmin(eu) || (alvo.loja_id && podeLoja(eu, alvo.loja_id)));

  app.get('/api/usuarios', exigir('usuarios'), async (req, res) => {
    const eu = req.usuario;
    const f = [];
    const p = [];
    if (!ehAdmin(eu) || req.query.loja_id) {
      const [cond, pl] = condLojas(eu, 'loja_id', req.query.loja_id);
      // Supervisores das unidades filtradas aparecem junto (só para o administrador)
      const sup = ehAdmin(eu) ? ` OR id IN (SELECT usuario_id FROM usuario_lojas WHERE loja_id = ?)` : '';
      f.push(`(${cond}${sup})`);
      p.push(...pl, ...(sup ? [Number(req.query.loja_id)] : []));
    }
    if (req.query.perfil) {
      f.push('perfil = ?');
      p.push(req.query.perfil);
    }
    if (req.query.busca) {
      f.push('(nome LIKE ? OR email LIKE ?)');
      p.push(`%${req.query.busca}%`, `%${req.query.busca}%`);
    }
    const lista = await db.all(
      `SELECT * FROM usuarios ${f.length ? 'WHERE ' + f.join(' AND ') : ''} ORDER BY perfil = 'admin' DESC, nome LIMIT 500`,
      ...p
    );
    const vinculos = await db.all('SELECT usuario_id, loja_id FROM usuario_lojas ORDER BY loja_id');
    for (const u of lista) if (ehSupervisor(u)) u.lojas = vinculos.filter((v) => v.usuario_id === u.id).map((v) => v.loja_id);
    res.json(lista.map((u) => ({ ...usuarioPublico(u), editavel: u.id !== eu.id && noEscopo(eu, u) })));
  });

  const resolverLoja = async (eu, perfil, lojaId) => {
    if (perfil === 'admin' || perfil === 'supervisor') return null;
    const id = lojaInformada(eu, lojaId);
    if (!id || !(await db.get('SELECT 1 FROM lojas WHERE id = ?', id))) falha(400, 'Escolha a unidade deste usuário.');
    return id;
  };
  // Unidades acompanhadas pelo supervisor (só o administrador define)
  const resolverUnidades = async (lojas) => {
    const ids = [...new Set((Array.isArray(lojas) ? lojas : []).map(Number).filter(Boolean))];
    if (!ids.length) falha(400, 'Escolha ao menos uma unidade para o supervisor.');
    const existem = await db.all(`SELECT id FROM lojas WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids);
    if (existem.length !== ids.length) falha(400, 'Unidade inválida na lista do supervisor.');
    return ids;
  };
  const gravarUnidades = async (usuarioId, ids) => {
    await db.run('DELETE FROM usuario_lojas WHERE usuario_id = ?', usuarioId);
    for (const id of ids) await db.run('INSERT INTO usuario_lojas (usuario_id, loja_id) VALUES (?,?)', usuarioId, id);
  };
  const publicoCompleto = async (id) => usuarioPublico(await comUnidades(await db.get('SELECT * FROM usuarios WHERE id = ?', id)));

  app.post('/api/usuarios', exigir('usuarios'), async (req, res) => {
    const eu = req.usuario;
    const perfil = req.body.perfil || 'atendente';
    if (!perfisGerenciaveis(eu).includes(perfil)) falha(403, 'Você não pode cadastrar usuários com este perfil.');
    const nome = String(req.body.nome || '').trim() || falha(400, 'Informe o nome.');
    const email = validarEmail(req.body.email);
    const senha = validarSenha(req.body.senha);
    if (await db.get('SELECT 1 FROM usuarios WHERE email = ?', email)) falha(409, 'Já existe um usuário com este e-mail.');
    const lojaId = await resolverLoja(eu, perfil, req.body.loja_id);
    const unidades = perfil === 'supervisor' ? await resolverUnidades(req.body.lojas) : null;
    const pode = ehAdmin(eu) ? !!req.body.pode_agendar : false;
    const id = (
      await db.run(
        'INSERT INTO usuarios (nome, email, senha_hash, telefone, perfil, loja_id, pode_agendar) VALUES (?,?,?,?,?,?,?)',
        nome, email, bcrypt.hashSync(senha, 10), req.body.telefone || null, perfil, lojaId, pode ? 1 : 0
      )
    ).lastInsertRowid;
    if (unidades) await gravarUnidades(id, unidades);
    await auditar(eu.id, 'criar', 'usuario', id, { perfil, loja_id: lojaId, lojas: unidades ?? undefined, pode_agendar: pode });
    res.status(201).json(await publicoCompleto(id));
  });

  app.put('/api/usuarios/:id', exigir('usuarios'), async (req, res) => {
    const eu = req.usuario;
    const alvo = await db.get('SELECT * FROM usuarios WHERE id = ?', Number(req.params.id));
    if (!alvo || !noEscopo(eu, alvo)) falha(404, 'Usuário não encontrado.');
    if (alvo.id === eu.id) falha(400, 'Use "Meu perfil" para alterar seus próprios dados.');
    const perfil = req.body.perfil || alvo.perfil;
    if (!perfisGerenciaveis(eu).includes(perfil)) falha(403, 'Você não pode atribuir este perfil.');
    const nome = String(req.body.nome ?? alvo.nome).trim() || falha(400, 'Informe o nome.');
    const email = validarEmail(req.body.email ?? alvo.email);
    if (await db.get('SELECT 1 FROM usuarios WHERE email = ? AND id <> ?', email, alvo.id)) falha(409, 'Já existe um usuário com este e-mail.');
    const lojaId = await resolverLoja(eu, perfil, req.body.loja_id ?? alvo.loja_id);
    const unidades =
      perfil !== 'supervisor' ? [] : req.body.lojas !== undefined || alvo.perfil !== 'supervisor' ? await resolverUnidades(req.body.lojas) : null;
    const ativo = req.body.ativo === undefined ? alvo.ativo : req.body.ativo ? 1 : 0;
    const pode = ehAdmin(eu) && req.body.pode_agendar !== undefined ? (req.body.pode_agendar ? 1 : 0) : alvo.pode_agendar;
    const hash = req.body.senha ? bcrypt.hashSync(validarSenha(req.body.senha), 10) : alvo.senha_hash;
    await db.run(
      'UPDATE usuarios SET nome=?, email=?, telefone=?, perfil=?, loja_id=?, pode_agendar=?, ativo=?, senha_hash=? WHERE id=?',
      nome, email, req.body.telefone ?? alvo.telefone, perfil, lojaId, pode, ativo, hash, alvo.id
    );
    if (unidades) await gravarUnidades(alvo.id, unidades);
    if (!ativo || req.body.senha) await db.run('DELETE FROM sessoes WHERE usuario_id = ?', alvo.id);
    const { senha, ...semSenha } = req.body;
    await auditar(eu.id, 'editar', 'usuario', alvo.id, { ...semSenha, senha_alterada: !!senha });
    res.json(await publicoCompleto(alvo.id));
  });

  // ---------- Clientes ----------
  const exigirAgendar = [exigirLogin, (req, res, next) => (podeAgendar(req.usuario) ? next() : res.status(403).json({ erro: 'O administrador ainda não liberou a criação de agendamentos para você.' }))];

  app.get('/api/clientes', exigirAgendar, async (req, res) => {
    const termo = String(req.query.busca || '').trim();
    if (termo.length < 2) return res.json([]);
    const digitos = termo.replace(/\D/g, '');
    const porNumero = "OR replace(replace(replace(replace(telefone, '(', ''), ')', ''), ' ', ''), '-', '') LIKE ? OR cpf LIKE ?";
    res.json(
      await db.all(
        `SELECT * FROM clientes WHERE nome LIKE ? OR email LIKE ? ${digitos.length >= 4 ? porNumero : ''}
         ORDER BY nome LIMIT 30`,
        ...[`%${termo}%`, `%${termo}%`, ...(digitos.length >= 4 ? [`%${digitos}%`, `%${digitos}%`] : [])]
      )
    );
  });

  async function obterCliente(dbx, dados) {
    if (dados.crm_id) {
      const c = await dbx.get('SELECT * FROM clientes WHERE crm_id = ?', String(dados.crm_id));
      if (c) return c.id;
    }
    const digitos = String(dados.telefone || '').replace(/\D/g, '');
    if (digitos.length >= 8) {
      const final = digitos.slice(-8);
      const candidatos = await dbx.all('SELECT * FROM clientes WHERE telefone IS NOT NULL');
      const achado = candidatos.find((c) => String(c.telefone).replace(/\D/g, '').endsWith(final));
      if (achado) {
        if (dados.crm_id && !achado.crm_id) await dbx.run('UPDATE clientes SET crm_id = ? WHERE id = ?', String(dados.crm_id), achado.id);
        return achado.id;
      }
    }
    const nome = String(dados.nome || '').trim();
    if (!nome) falha(400, 'Informe o nome do cliente.');
    return (
      await dbx.run(
        'INSERT INTO clientes (nome, telefone, email, cpf, crm_id) VALUES (?,?,?,?,?)',
        nome, dados.telefone || null, dados.email || null, dados.cpf ? String(dados.cpf).replace(/\D/g, '') : null, dados.crm_id ? String(dados.crm_id) : null
      )
    ).lastInsertRowid;
  }

  // ---------- Horários livres ----------
  app.get('/api/horarios', exigirLogin, async (req, res) => {
    const { loja_id, data } = req.query;
    garantirLoja(req.usuario, loja_id);
    if (!agenda.dataValida(data)) falha(400, 'Data inválida.');
    res.json(await agenda.horariosLivres(db, { lojaId: Number(loja_id), data, agora: agora() }));
  });

  // ---------- Agendamentos ----------
  const SELECT_AG = `SELECT a.*, l.nome AS loja_nome, c.nome AS cliente_nome, c.telefone AS cliente_telefone,
      c.email AS cliente_email, c.crm_id AS cliente_crm_id, u.nome AS criado_por_nome
    FROM agendamentos a JOIN lojas l ON l.id = a.loja_id JOIN clientes c ON c.id = a.cliente_id
    LEFT JOIN usuarios u ON u.id = a.criado_por`;

  const escopo = (eu) => condLojas(eu, 'a.loja_id');

  async function buscarAgendamento(eu, id) {
    const [cond, p] = escopo(eu);
    const ag = await db.get(`${SELECT_AG} WHERE a.id = ? AND ${cond}`, Number(id), ...p);
    if (!ag) falha(404, 'Agendamento não encontrado.');
    return ag;
  }

  async function notificarCrm(evento, ag) {
    const url = await configuracao(db, 'saida_url');
    if (!url) return;
    await integracao.enviarEvento(db, evento, ag, { url, token: await configuracao(db, 'saida_token'), fetchImpl });
  }

  function filtrosAgendamento(eu, q) {
    const [cond, p] = escopo(eu);
    const f = [cond];
    const params = [...p];
    if (q.data_inicio) f.push('a.data >= ?') && params.push(q.data_inicio);
    if (q.data_fim) f.push('a.data <= ?') && params.push(q.data_fim);
    if (q.loja_id && variasUnidades(eu)) {
      garantirLoja(eu, q.loja_id);
      f.push('a.loja_id = ?') && params.push(Number(q.loja_id));
    }
    if (q.origem) f.push('a.origem = ?') && params.push(q.origem);
    if (q.status) {
      const sts = String(q.status).split(',').filter((s) => STATUS.includes(s));
      if (sts.length) {
        f.push(`a.status IN (${sts.map(() => '?').join(',')})`);
        params.push(...sts);
      }
    }
    if (q.busca) {
      f.push('(c.nome LIKE ? OR c.telefone LIKE ?)');
      params.push(`%${q.busca}%`, `%${q.busca}%`);
    }
    return [f.join(' AND '), params];
  }

  app.get('/api/agendamentos', exigirLogin, async (req, res) => {
    const [where, params] = filtrosAgendamento(req.usuario, req.query);
    const ordem = req.query.ordem === 'desc' ? 'DESC' : 'ASC';
    res.json(await db.all(`${SELECT_AG} WHERE ${where} ORDER BY a.data ${ordem}, a.hora ${ordem}, a.id LIMIT 1000`, ...params));
  });

  // Contagem por dia (calendário) e por unidade (tela de seleção)
  const SOMAS = `COUNT(*) total, SUM(a.status = 'agendado') agendado, SUM(a.status = 'confirmado') confirmado,
      SUM(a.status = 'compareceu') compareceu, SUM(a.status = 'faltou') faltou, SUM(a.status = 'cancelado') cancelado`;

  app.get('/api/agendamentos/contagem', exigirLogin, async (req, res) => {
    const [where, params] = filtrosAgendamento(req.usuario, req.query);
    const por = req.query.por === 'unidade' ? 'unidade' : 'dia';
    const sql =
      por === 'dia'
        ? `SELECT a.data, ${SOMAS} FROM agendamentos a JOIN clientes c ON c.id = a.cliente_id WHERE ${where} GROUP BY a.data ORDER BY a.data`
        : `SELECT a.loja_id, ${SOMAS} FROM agendamentos a JOIN clientes c ON c.id = a.cliente_id WHERE ${where} GROUP BY a.loja_id`;
    res.json(await db.all(sql, ...params));
  });

  app.get('/api/agendamentos/:id', exigirLogin, async (req, res) => res.json(await buscarAgendamento(req.usuario, req.params.id)));

  app.post('/api/agendamentos', exigirAgendar, async (req, res) => {
    const eu = req.usuario;
    const lojaId = lojaInformada(eu, req.body.loja_id);
    if (!(await db.get('SELECT 1 FROM lojas WHERE id = ? AND ativa = 1', lojaId))) falha(400, 'Escolha a unidade.');
    const { data, hora } = req.body;
    if (!agenda.dataValida(data) || !agenda.horaValida(hora)) falha(400, 'Escolha data e horário.');
    const encaixe = !!req.body.encaixe && gerencia(eu);

    const id = await db.transacao(async (tx) => {
      const clienteId = req.body.cliente_id
        ? (await tx.get('SELECT id FROM clientes WHERE id = ?', Number(req.body.cliente_id)))?.id ?? falha(400, 'Cliente não encontrado.')
        : await obterCliente(tx, req.body.cliente || {});
      const jaTem = await tx.get(
        "SELECT 1 FROM agendamentos WHERE cliente_id = ? AND data = ? AND status IN ('agendado','confirmado')",
        clienteId, data
      );
      if (jaTem) falha(409, 'Este cliente já tem um agendamento nesta data.');
      if (!encaixe) {
        const livres = await agenda.horariosLivres(tx, { lojaId, data, agora: agora() });
        if (!livres.some((s) => s.hora === hora)) falha(409, 'Este horário não está disponível. Escolha outro.');
      }
      return (
        await tx.run(
          'INSERT INTO agendamentos (loja_id, cliente_id, data, hora, observacoes, origem, criado_por) VALUES (?,?,?,?,?,?,?)',
          lojaId, clienteId, data, hora, req.body.observacoes || null, 'sistema', eu.id
        )
      ).lastInsertRowid;
    });
    await auditar(eu.id, 'criar', 'agendamento', id, { loja_id: lojaId, data, hora, encaixe });
    const ag = await buscarAgendamento(eu, id);
    await notificarCrm('agendamento.criado', ag);
    res.status(201).json(ag);
  });

  const minutosAte = (ag) => {
    const [a, m, d] = ag.data.split('-').map(Number);
    const [hh, mm] = ag.hora.split(':').map(Number);
    return (new Date(a, m - 1, d, hh, mm) - agora()) / 60000;
  };

  // Para cada status: de quais status pode vir e quem pode aplicar
  const TRANSICOES = {
    confirmado: { de: ['agendado'], pode: () => true },
    compareceu: { de: ['agendado', 'confirmado', 'faltou'], pode: () => true },
    faltou: { de: ['agendado', 'confirmado', 'compareceu'], pode: () => true },
    cancelado: { de: ['agendado', 'confirmado'], pode: podeAgendar },
    agendado: { de: ['compareceu', 'faltou', 'cancelado'], pode: (u) => gerencia(u) },
  };

  app.patch('/api/agendamentos/:id/status', exigirLogin, async (req, res) => {
    const eu = req.usuario;
    const ag = await buscarAgendamento(eu, req.params.id);
    const novo = req.body.status;
    const regra = TRANSICOES[novo] || falha(400, 'Status inválido.');
    if (!regra.pode(eu)) falha(403, 'Seu usuário não pode fazer esta alteração.');
    if (!regra.de.includes(ag.status)) falha(409, 'Não é possível fazer esta alteração no status atual.');
    if (novo === 'compareceu' && ag.data > agenda.hojeISO(agora())) falha(409, 'Só é possível marcar presença no dia do agendamento.');
    if (novo === 'faltou' && minutosAte(ag) > 0) falha(409, 'Só é possível marcar falta depois do horário agendado.');
    await db.run(
      "UPDATE agendamentos SET status = ?, motivo_cancelamento = ?, atualizado_em = datetime('now') WHERE id = ?",
      novo, novo === 'cancelado' ? req.body.motivo || null : ag.motivo_cancelamento, ag.id
    );
    await auditar(eu.id, 'status', 'agendamento', ag.id, { de: ag.status, para: novo, motivo: req.body.motivo });
    const atualizado = await buscarAgendamento(eu, ag.id);
    await notificarCrm(`agendamento.${novo}`, atualizado);
    res.json(atualizado);
  });

  app.put('/api/agendamentos/:id/remarcar', exigirAgendar, async (req, res) => {
    const eu = req.usuario;
    const ag = await buscarAgendamento(eu, req.params.id);
    if (!['agendado', 'confirmado'].includes(ag.status)) falha(409, 'Só agendamentos em aberto podem ser remarcados.');
    const { data, hora } = req.body;
    if (!agenda.dataValida(data) || !agenda.horaValida(hora)) falha(400, 'Escolha data e horário.');
    const encaixe = !!req.body.encaixe && gerencia(eu);
    await db.transacao(async (tx) => {
      if (!encaixe) {
        const livres = await agenda.horariosLivres(tx, { lojaId: ag.loja_id, data, ignorarAgendamentoId: ag.id, agora: agora() });
        if (!livres.some((s) => s.hora === hora)) falha(409, 'Este horário não está disponível. Escolha outro.');
      }
      await tx.run("UPDATE agendamentos SET data = ?, hora = ?, status = 'agendado', atualizado_em = datetime('now') WHERE id = ?", data, hora, ag.id);
    });
    await auditar(eu.id, 'remarcar', 'agendamento', ag.id, { de: `${ag.data} ${ag.hora}`, para: `${data} ${hora}` });
    const atualizado = await buscarAgendamento(eu, ag.id);
    await notificarCrm('agendamento.remarcado', atualizado);
    res.json(atualizado);
  });

  // ---------- Relatórios ----------
  app.get('/api/relatorios/resumo', exigir('relatorios'), async (req, res) => {
    const eu = req.usuario;
    const hoje = agenda.hojeISO(agora());
    const inicio = agenda.dataValida(req.query.inicio) ? req.query.inicio : agenda.somarDias(hoje, -30);
    const fim = agenda.dataValida(req.query.fim) ? req.query.fim : hoje;
    const [cond, pl] = condLojas(eu, 'a.loja_id', req.query.loja_id);
    const filtro = `a.data BETWEEN ? AND ? AND ${cond}`;
    const p = [inicio, fim, ...pl];
    res.json({
      inicio,
      fim,
      loja_id: variasUnidades(eu) ? (req.query.loja_id ? Number(req.query.loja_id) : null) : eu.loja_id,
      geral: await db.get(`SELECT ${SOMAS} FROM agendamentos a WHERE ${filtro}`, ...p),
      por_unidade: await db.all(
        `SELECT l.id, l.nome, ${SOMAS} FROM agendamentos a JOIN lojas l ON l.id = a.loja_id WHERE ${filtro} GROUP BY l.id ORDER BY total DESC`,
        ...p
      ),
      por_origem: await db.all(`SELECT a.origem, ${SOMAS} FROM agendamentos a WHERE ${filtro} GROUP BY a.origem`, ...p),
    });
  });

  // ---------- Fechamento diário ----------
  // A gerente registra as consultas do dia (valor, forma de pagamento e OS quando
  // virou venda), no mesmo modelo da planilha que as unidades já usam.
  const FORMAS = { cortesia: 'Cortesia', dinheiro: 'Dinheiro', debito: 'Débito máquina clínica', credito: 'Crédito máquina clínica', pix: 'Pix máquina clínica' };
  const MAQUINA = ['debito', 'credito', 'pix'];
  const centavos = (n) => Math.round(n * 100) / 100;

  const totaisFechamento = (itens, meta) => {
    const soma = (f) => centavos(itens.filter(f).reduce((t, i) => t + (i.valor || 0), 0));
    const t = {
      consultas: itens.length,
      cortesias: itens.filter((i) => i.forma === 'cortesia').length,
      pagantes: itens.filter((i) => i.forma !== 'cortesia').length,
      dinheiro: soma((i) => i.forma === 'dinheiro'),
      cartao: soma((i) => MAQUINA.includes(i.forma)),
      vendas: itens.filter((i) => i.os).length,
      valor_vendas: centavos(itens.reduce((s, i) => s + (i.valor_venda || 0), 0)),
    };
    t.total = centavos(t.dinheiro + t.cartao);
    t.nao_vendeu = t.consultas - t.vendas;
    t.conversao = t.consultas ? Math.round((t.vendas / t.consultas) * 1000) / 10 : 0;
    t.meta = meta ?? null;
    t.faltou_meta = meta ? centavos(Math.max(0, meta - t.total)) : null;
    return t;
  };

  const validarItem = (b, n) => {
    const onde = `Linha ${n}`;
    const nome = String(b.nome ?? '').trim();
    if (!nome) falha(400, `${onde}: informe o nome do cliente.`);
    const forma = String(b.forma ?? '').trim().toLowerCase();
    if (!FORMAS[forma]) falha(400, `${onde}: escolha a forma de pagamento (${Object.values(FORMAS).join(', ')}).`);
    const valor = forma === 'cortesia' ? 0 : dinheiro(b.valor);
    if (Number.isNaN(valor) || valor < 0) falha(400, `${onde}: valor da consulta inválido.`);
    if (forma !== 'cortesia' && !valor) falha(400, `${onde}: informe o valor da consulta ou marque como cortesia.`);
    const os = String(b.os ?? '').trim() || null;
    const venda = b.valor_venda === undefined || b.valor_venda === null || b.valor_venda === '' ? null : dinheiro(b.valor_venda);
    if (Number.isNaN(venda) || venda < 0) falha(400, `${onde}: valor da venda inválido.`);
    if (venda && !os) falha(400, `${onde}: informe o nº da OS da venda.`);
    return { nome, forma, valor, os, valor_venda: venda, agendamento_id: Number(b.agendamento_id) || null };
  };

  const lojaDoFechamento = async (eu, lojaId) => {
    const id = lojaInformada(eu, lojaId);
    const loja = id && (await db.get('SELECT id, nome, cidade, meta_diaria, chave_pix FROM lojas WHERE id = ?', id));
    if (!loja) falha(400, 'Escolha a unidade.');
    return loja;
  };

  app.get('/api/fechamentos/dia', exigir('fechamento'), async (req, res) => {
    const loja = await lojaDoFechamento(req.usuario, req.query.loja_id);
    const data = agenda.dataValida(req.query.data) ? req.query.data : agenda.hojeISO(agora());
    const f = await db.get('SELECT * FROM fechamentos WHERE loja_id = ? AND data = ?', loja.id, data);
    const itens = f ? await db.all('SELECT * FROM fechamento_itens WHERE fechamento_id = ? ORDER BY ordem', f.id) : [];
    const agenda_dia = await db.all(
      `SELECT a.id, a.hora, a.status, c.nome FROM agendamentos a JOIN clientes c ON c.id = a.cliente_id
       WHERE a.loja_id = ? AND a.data = ? AND a.status IN ('compareceu','faltou') ORDER BY a.hora`,
      loja.id, data
    );
    const lancados = new Set(itens.map((i) => i.agendamento_id).filter(Boolean));
    res.json({
      loja,
      data,
      formas: FORMAS,
      fechamento: f || null,
      itens,
      totais: totaisFechamento(itens, f ? f.meta : loja.meta_diaria),
      compareceram: agenda_dia.filter((a) => a.status === 'compareceu' && !lancados.has(a.id)),
      faltaram: agenda_dia.filter((a) => a.status === 'faltou').length,
    });
  });

  app.put('/api/fechamentos/dia', exigir('fechamento'), async (req, res) => {
    const eu = req.usuario;
    const loja = await lojaDoFechamento(eu, req.body.loja_id);
    const { data } = req.body;
    if (!agenda.dataValida(data)) falha(400, 'Data inválida.');
    if (data > agenda.hojeISO(agora())) falha(400, 'Não é possível fechar um dia que ainda não aconteceu.');
    const lista = Array.isArray(req.body.itens) ? req.body.itens : falha(400, 'Envie a lista de consultas.');
    if (lista.length > 200) falha(400, 'Limite de 200 consultas por dia.');
    const itens = lista.map((b, i) => validarItem(b, i + 1));
    const opto = String(req.body.opto ?? '').trim() || null;
    const obs = String(req.body.observacoes ?? '').trim() || null;
    const id = await db.transacao(async (tx) => {
      const atual = await tx.get('SELECT id FROM fechamentos WHERE loja_id = ? AND data = ?', loja.id, data);
      let fid = atual?.id;
      if (fid) {
        await tx.run("UPDATE fechamentos SET opto = ?, observacoes = ?, atualizado_por = ?, atualizado_em = datetime('now') WHERE id = ?", opto, obs, eu.id, fid);
        await tx.run('DELETE FROM fechamento_itens WHERE fechamento_id = ?', fid);
      } else {
        fid = (
          await tx.run('INSERT INTO fechamentos (loja_id, data, opto, observacoes, meta, atualizado_por) VALUES (?,?,?,?,?,?)', loja.id, data, opto, obs, loja.meta_diaria, eu.id)
        ).lastInsertRowid;
      }
      for (const [i, it] of itens.entries()) {
        const ag = it.agendamento_id && (await tx.get('SELECT id FROM agendamentos WHERE id = ? AND loja_id = ?', it.agendamento_id, loja.id));
        await tx.run(
          'INSERT INTO fechamento_itens (fechamento_id, ordem, nome, valor, forma, os, valor_venda, agendamento_id) VALUES (?,?,?,?,?,?,?,?)',
          fid, i + 1, it.nome, it.valor, it.forma, it.os, it.valor_venda, ag ? ag.id : null
        );
      }
      return fid;
    });
    const f = await db.get('SELECT * FROM fechamentos WHERE id = ?', id);
    const salvos = await db.all('SELECT * FROM fechamento_itens WHERE fechamento_id = ? ORDER BY ordem', id);
    const totais = totaisFechamento(salvos, f.meta);
    await auditar(eu.id, 'salvar', 'fechamento', id, { loja_id: loja.id, data, consultas: totais.consultas, total: totais.total });
    res.json({ fechamento: f, itens: salvos, totais });
  });

  // Relatório dos fechamentos por período (e unidade)
  app.get('/api/fechamentos/relatorio', exigir('fechamento'), async (req, res) => {
    const eu = req.usuario;
    const hoje = agenda.hojeISO(agora());
    const inicio = agenda.dataValida(req.query.inicio) ? req.query.inicio : agenda.somarDias(hoje, -30);
    const fim = agenda.dataValida(req.query.fim) ? req.query.fim : hoje;
    const [cond, pl] = condLojas(eu, 'f.loja_id', req.query.loja_id);
    const fechamentos = await db.all(
      `SELECT f.*, l.nome AS loja_nome FROM fechamentos f JOIN lojas l ON l.id = f.loja_id
       WHERE f.data BETWEEN ? AND ? AND ${cond} ORDER BY f.data DESC, l.nome`,
      inicio, fim, ...pl
    );
    const itens = fechamentos.length
      ? await db.all(`SELECT * FROM fechamento_itens WHERE fechamento_id IN (${fechamentos.map(() => '?').join(',')}) ORDER BY fechamento_id, ordem`, ...fechamentos.map((f) => f.id))
      : [];
    const por = (chave) => {
      const g = new Map();
      for (const f of fechamentos) {
        const k = chave(f);
        if (!g.has(k)) g.set(k, { fechamentos: [], itens: [] });
        g.get(k).fechamentos.push(f);
      }
      for (const i of itens) {
        const f = fechamentos.find((x) => x.id === i.fechamento_id);
        g.get(chave(f)).itens.push(i);
      }
      return [...g.entries()].map(([k, v]) => {
        const meta = v.fechamentos.some((f) => f.meta) ? centavos(v.fechamentos.reduce((s, f) => s + (f.meta || 0), 0)) : null;
        return { chave: k, dias: v.fechamentos.length, ...totaisFechamento(v.itens, meta) };
      });
    };
    const metaGeral = fechamentos.some((f) => f.meta) ? centavos(fechamentos.reduce((s, f) => s + (f.meta || 0), 0)) : null;
    res.json({
      inicio,
      fim,
      formas: FORMAS,
      geral: { dias: fechamentos.length, ...totaisFechamento(itens, metaGeral) },
      por_unidade: por((f) => f.loja_nome).sort((a, b) => b.total - a.total),
      por_opto: por((f) => f.opto || 'Não informado').sort((a, b) => b.consultas - a.consultas),
      por_forma: Object.entries(FORMAS).map(([forma, rotulo]) => {
        const d = itens.filter((i) => i.forma === forma);
        return { forma, rotulo, consultas: d.length, valor: centavos(d.reduce((s, i) => s + i.valor, 0)) };
      }),
      dias: fechamentos.map((f) => ({
        id: f.id,
        data: f.data,
        loja_id: f.loja_id,
        loja_nome: f.loja_nome,
        opto: f.opto,
        ...totaisFechamento(itens.filter((i) => i.fechamento_id === f.id), f.meta),
      })),
      itens: itens.map((i) => {
        const f = fechamentos.find((x) => x.id === i.fechamento_id);
        return { ...i, data: f.data, loja_nome: f.loja_nome, opto: f.opto, forma_rotulo: FORMAS[i.forma] };
      }),
    });
  });

  // ---------- Integração com o CRM ----------
  const tokenEntrada = () => configuracao(db, 'entrada_token', novoToken);

  app.get('/api/integracao', exigir('integracao'), async (req, res) => {
    const origem = `${req.protocol}://${req.get('host')}`;
    res.json({
      url_entrada: `${origem}${WEBHOOK}?token=${await tokenEntrada()}`,
      saida_url: (await configuracao(db, 'saida_url')) || '',
      saida_token_definido: !!(await configuracao(db, 'saida_token')),
      eventos: await db.all('SELECT * FROM integracao_eventos ORDER BY id DESC LIMIT 50'),
    });
  });

  app.put('/api/integracao', exigir('integracao'), async (req, res) => {
    const url = String(req.body.saida_url || '').trim();
    if (url && !/^https:\/\/[^\s]+$/i.test(url)) falha(400, 'A URL de envio deve começar com https://');
    await definirConfiguracao(db, 'saida_url', url || null);
    if (req.body.saida_token !== undefined) await definirConfiguracao(db, 'saida_token', String(req.body.saida_token).trim() || null);
    await auditar(req.usuario.id, 'editar', 'integracao', null, { saida_url: url, token_alterado: req.body.saida_token !== undefined });
    res.json({ ok: true });
  });

  app.post('/api/integracao/novo-token', exigir('integracao'), async (req, res) => {
    await definirConfiguracao(db, 'entrada_token', novoToken());
    await auditar(req.usuario.id, 'novo_token', 'integracao');
    res.json({ ok: true });
  });

  app.post('/api/integracao/testar', exigir('integracao'), async (req, res) => {
    const url = await configuracao(db, 'saida_url');
    if (!url) falha(400, 'Configure a URL de envio primeiro.');
    const exemplo = {
      id: 0, id_externo: null, origem: 'sistema', status: 'agendado', data: agenda.hojeISO(agora()), hora: '10:00',
      loja_id: 0, loja_nome: 'Teste', cliente_id: 0, cliente_nome: 'Cliente de teste', cliente_telefone: '(00) 00000-0000',
    };
    res.json(await integracao.enviarEvento(db, 'teste', exemplo, { url, token: await configuracao(db, 'saida_token'), fetchImpl }));
  });

  // Recebe agendamentos feitos no CRM. Autenticado pelo token da URL (ou cabeçalho X-Webhook-Token).
  // Toda resposta traz "ok"; nos erros vêm também "codigo", "erro" (o que houve), "campo" e "como_corrigir".
  app.post(WEBHOOK, express.urlencoded({ extended: true }), async (req, res) => {
    const token = req.query.token || req.get('x-webhook-token');
    const esperado = await tokenEntrada();
    const valido = token && token.length === esperado.length && crypto.timingSafeEqual(Buffer.from(token), Buffer.from(esperado));
    if (!valido) {
      const corpo = {
        ok: false,
        codigo: token ? 'TOKEN_INVALIDO' : 'TOKEN_AUSENTE',
        erro: token ? 'O token do endereço não confere.' : 'O endereço foi chamado sem o token.',
        como_corrigir: 'Copie o endereço completo (com ?token=...) em Configurações → Integrações → Receber agendamentos.',
      };
      await integracao.registrar(db, 'entrada', 'agendamento', false, JSON.stringify({ resposta: corpo }));
      return res.status(401).json(corpo);
    }

    const d = integracao.interpretarEntrada(req.body);
    const responder = async (status, corpo) => {
      await integracao.registrar(db, 'entrada', d.cancelar ? 'cancelamento' : 'agendamento', !!corpo.ok, JSON.stringify({ resposta: corpo, recebido: req.body }));
      res.status(status).json(corpo);
    };
    const recusar = (status, codigo, erro, extra = {}) => responder(status, { ok: false, codigo, erro, ...extra });
    const nomesUnidades = (lista) => lista.map((l) => l.nome);
    try {
      if (!req.body || !Object.keys(req.body).length)
        return recusar(400, 'CORPO_VAZIO', 'Nenhum dado foi recebido.', { como_corrigir: 'Envie os dados do agendamento em JSON (Content-Type: application/json).' });

      const existente = d.id_externo
        ? await db.get("SELECT * FROM agendamentos WHERE origem = 'crm' AND id_externo = ?", String(d.id_externo))
        : null;

      if (d.cancelar) {
        if (!d.id_externo) return recusar(422, 'ID_AUSENTE', 'Para cancelar, envie o "id" do negócio no CRM.', { campo: 'id' });
        if (!existente)
          return recusar(404, 'AGENDAMENTO_NAO_ENCONTRADO', `Nenhum agendamento do CRM com id "${d.id_externo}" para cancelar.`, { campo: 'id', recebido: d.id_externo });
        await db.run("UPDATE agendamentos SET status = 'cancelado', motivo_cancelamento = 'Cancelado no CRM', atualizado_em = datetime('now') WHERE id = ?", existente.id);
        return responder(200, { ok: true, agendamento_id: existente.id, status: 'cancelado' });
      }

      const FORMATOS = 'Formatos aceitos: "30/10/2026", "2026-10-30" ou "2026-10-30T14:30:00-03:00".';
      if (d.data_recebida === undefined)
        return recusar(422, 'DATA_AUSENTE', 'Falta a data do exame.', { campo: 'data', como_corrigir: `Envie o campo "data". ${FORMATOS}` });
      if (!d.data)
        return recusar(422, 'DATA_INVALIDA', `Não foi possível ler a data "${d.data_recebida}".`, { campo: 'data', recebido: d.data_recebida, como_corrigir: FORMATOS });
      if (!d.hora)
        return d.hora_recebida === undefined
          ? recusar(422, 'HORA_AUSENTE', 'Falta o horário do exame.', { campo: 'hora', como_corrigir: 'Envie o campo "hora" no formato "14:30", ou a hora junto da data.' })
          : recusar(422, 'HORA_INVALIDA', `Não foi possível ler a hora "${d.hora_recebida}".`, { campo: 'hora', recebido: d.hora_recebida, como_corrigir: 'Use o formato "14:30".' });

      const lojas = await db.all('SELECT id, nome FROM lojas WHERE ativa = 1');
      let loja;
      if (d.unidade === undefined) {
        if (lojas.length !== 1)
          return recusar(422, 'UNIDADE_AUSENTE', 'Falta a unidade do agendamento.', { campo: 'unidade', unidades_disponiveis: nomesUnidades(lojas), como_corrigir: 'Envie "unidade" com o nome (ou parte dele) ou o código da unidade.' });
        loja = lojas[0];
      } else {
        const u = String(d.unidade).trim().toLowerCase();
        const exata = lojas.find((l) => String(l.id) === u) || lojas.find((l) => l.nome.toLowerCase() === u);
        const parciais = lojas.filter((l) => l.nome.toLowerCase().includes(u));
        if (!exata && parciais.length > 1)
          return recusar(422, 'UNIDADE_AMBIGUA', `"${d.unidade}" corresponde a mais de uma unidade.`, { campo: 'unidade', recebido: d.unidade, unidades_encontradas: nomesUnidades(parciais), como_corrigir: 'Envie o nome completo ou o código da unidade.' });
        loja = exata || parciais[0];
        if (!loja)
          return recusar(422, 'UNIDADE_NAO_ENCONTRADA', `Unidade "${d.unidade}" não encontrada.`, { campo: 'unidade', recebido: d.unidade, unidades_disponiveis: nomesUnidades(lojas), como_corrigir: 'Envie o nome (ou parte dele) ou o código de uma das unidades disponíveis.' });
      }

      if (!existente && !String(d.cliente.nome || '').trim() && !d.cliente.crm_id && String(d.cliente.telefone || '').replace(/\D/g, '').length < 8)
        return recusar(422, 'CLIENTE_AUSENTE', 'Faltam os dados do cliente.', { campo: 'lead.name', como_corrigir: 'Envie ao menos o nome do cliente (lead.name ou nome).' });

      const id = await db.transacao(async (tx) => {
        const clienteId = await obterCliente(tx, d.cliente);
        if (existente) {
          await tx.run(
            `UPDATE agendamentos SET loja_id = ?, cliente_id = ?, data = ?, hora = ?, observacoes = COALESCE(?, observacoes),
             status = CASE WHEN status = 'cancelado' THEN 'agendado' ELSE status END, atualizado_em = datetime('now') WHERE id = ?`,
            loja.id, clienteId, d.data, d.hora, d.observacoes || null, existente.id
          );
          return existente.id;
        }
        return (
          await tx.run(
            "INSERT INTO agendamentos (loja_id, cliente_id, data, hora, observacoes, origem, id_externo) VALUES (?,?,?,?,?,'crm',?)",
            loja.id, clienteId, d.data, d.hora, d.observacoes || null, d.id_externo ? String(d.id_externo) : null
          )
        ).lastInsertRowid;
      });
      await auditar(null, existente ? 'atualizar_crm' : 'criar_crm', 'agendamento', id, { id_externo: d.id_externo });
      const avisos = [];
      if (`${d.data} ${d.hora}` < `${agenda.hojeISO(agora())} ${String(agora().getHours()).padStart(2, '0')}:${String(agora().getMinutes()).padStart(2, '0')}`)
        avisos.push(`A data do exame (${d.data.split('-').reverse().join('/')} às ${d.hora}) já passou. O agendamento foi salvo mesmo assim.`);
      if (!d.id_externo) avisos.push('Sem "id" do negócio: se o CRM reenviar, será criado outro agendamento em vez de atualizar este.');
      return responder(existente ? 200 : 201, {
        ok: true,
        acao: existente ? 'atualizado' : 'criado',
        agendamento_id: id,
        unidade: loja.nome,
        data: d.data,
        hora: d.hora,
        ...(avisos.length ? { avisos } : {}),
      });
    } catch (e) {
      if (e instanceof ErroHttp) return recusar(e.status === 400 ? 422 : e.status, 'DADOS_INVALIDOS', e.message);
      console.error(e);
      return recusar(500, 'ERRO_INTERNO', `Erro interno ao salvar o agendamento: ${e.message}`, { como_corrigir: 'Tente reenviar. Se continuar, avise o suporte com este código.' });
    }
  });

  // ---------- Logs (somente administrador principal) ----------
  app.get('/api/auditoria', exigir('logs'), async (req, res) => {
    res.json(
      await db.all(
        `SELECT x.*, u.nome AS usuario_nome FROM auditoria x LEFT JOIN usuarios u ON u.id = x.usuario_id ORDER BY x.id DESC LIMIT 500`
      )
    );
  });

  // ---------- Front-end ----------
  // ---------- WhatsApp (Evolution API) ----------
  // Erros da Evolution viram respostas claras para a tela
  const comEvolution = async (fn) => {
    try {
      return await fn();
    } catch (e) {
      if (e instanceof whatsapp.ErroEvolution) falha(e.status, e.message);
      throw e;
    }
  };
  const lojaVisivel = async (u, id) => {
    garantirLoja(u, id);
    const l = await db.get('SELECT id, nome FROM lojas WHERE id = ?', Number(id));
    if (!l) falha(404, 'Unidade não encontrada.');
    return l;
  };

  // Situação do WhatsApp de cada unidade visível
  app.get('/api/whatsapp', exigir('whatsapp'), async (req, res) => {
    const [cond, params] = condLojas(req.usuario, 'id');
    const lojas = await db.all(`SELECT id, nome FROM lojas WHERE ativa = 1 AND ${cond} ORDER BY nome`, ...params);
    if (!evolution.configurado) return res.json({ configurado: false, unidades: lojas.map((l) => ({ loja_id: l.id, loja_nome: l.nome, estado: 'desconectado' })) });
    let instancias = [];
    let erro = null;
    try {
      instancias = await evolution.listar();
    } catch (e) {
      erro = e.message;
    }
    const porNome = Object.fromEntries(instancias.map((i) => [i.nome, i]));
    res.json({
      configurado: true,
      erro,
      unidades: lojas.map((l) => {
        const i = porNome[instanciaDa(l.id)];
        return { loja_id: l.id, loja_nome: l.nome, instancia: instanciaDa(l.id), criada: !!i, estado: i?.estado || 'desconectado', numero: i?.numero || null, nome_perfil: i?.nome_perfil || null, foto: i?.foto || null };
      }),
    });
  });

  // Gera o QR code (cria a instância da unidade na primeira vez)
  app.post('/api/whatsapp/:loja/conectar', exigir('whatsapp'), async (req, res) => {
    const l = await lojaVisivel(req.usuario, req.params.loja);
    const nome = instanciaDa(l.id);
    const numero = req.body.numero ? whatsapp.numeroWhatsapp(req.body.numero) : null;
    if (req.body.numero && !numero) falha(400, 'Informe o número com DDD, por exemplo (47) 99999-0000.');
    const r = await comEvolution(async () => {
      let estado = await evolution.estado(nome);
      if (estado === 'inexistente') {
        const criada = await evolution.criar(nome);
        await auditar(req.usuario.id, 'criar_instancia', 'whatsapp', l.id, { instancia: nome });
        estado = 'aguardando';
        const qr = criada?.qrcode?.base64;
        if (qr && !numero) return { estado, qr: qr.startsWith('data:') ? qr : `data:image/png;base64,${qr}`, codigo_pareamento: criada.qrcode.pairingCode || null };
      }
      if (estado === 'conectado') return { estado };
      const c = await evolution.conectar(nome, numero);
      return { ...c, estado: c.estado === 'conectado' ? 'conectado' : 'aguardando' };
    });
    res.json({ instancia: nome, ...r });
  });

  app.get('/api/whatsapp/:loja/estado', exigir('whatsapp'), async (req, res) => {
    const l = await lojaVisivel(req.usuario, req.params.loja);
    const estado = await comEvolution(() => evolution.estado(instanciaDa(l.id)));
    res.json({ estado: estado === 'inexistente' ? 'desconectado' : estado });
  });

  app.post('/api/whatsapp/:loja/desconectar', exigir('whatsapp'), async (req, res) => {
    const l = await lojaVisivel(req.usuario, req.params.loja);
    const nome = instanciaDa(l.id);
    await comEvolution(async () => {
      const estado = await evolution.estado(nome);
      if (estado === 'inexistente') return;
      // Desliga o aparelho e apaga a instância, para o próximo QR começar do zero
      await evolution.sair(nome).catch(() => {});
      await evolution.excluir(nome);
    });
    await auditar(req.usuario.id, 'desconectar', 'whatsapp', l.id, { instancia: nome });
    res.json({ ok: true });
  });

  // Envia uma mensagem de texto pelo WhatsApp da unidade
  const enviarWhatsapp = async (u, lojaId, numeroInformado, textoInformado, agendamentoId) => {
    if (/^009\d{8}$/.test(String(numeroInformado || '').replace(/\D/g, ''))) falha(400, 'Número fictício (DDD 00) dos dados de teste: o envio foi bloqueado. Troque pelo seu número para testar.');
    const numero = whatsapp.numeroWhatsapp(numeroInformado);
    if (!numero) falha(400, 'Número inválido. Use o DDD, por exemplo (47) 99999-0000.');
    const texto = String(textoInformado || '').trim();
    if (!texto) falha(400, 'Escreva a mensagem.');
    if (texto.length > 4000) falha(400, 'Mensagem muito longa (máximo de 4000 caracteres).');
    try {
      const r = await comEvolution(() => evolution.enviarTexto(instanciaDa(lojaId), numero, texto));
      await db.run('INSERT INTO whatsapp_mensagens (loja_id, usuario_id, agendamento_id, numero, texto, sucesso, detalhe) VALUES (?,?,?,?,?,1,?)', lojaId, u.id, agendamentoId ?? null, numero, texto, String(r?.key?.id || '').slice(0, 200));
      return { ok: true, numero };
    } catch (e) {
      await db.run('INSERT INTO whatsapp_mensagens (loja_id, usuario_id, agendamento_id, numero, texto, sucesso, detalhe) VALUES (?,?,?,?,?,0,?)', lojaId, u.id, agendamentoId ?? null, numero, texto, String(e.message).slice(0, 500));
      throw e;
    }
  };

  app.post('/api/whatsapp/:loja/enviar', exigir('whatsapp'), async (req, res) => {
    const l = await lojaVisivel(req.usuario, req.params.loja);
    res.json(await enviarWhatsapp(req.usuario, l.id, req.body.numero, req.body.texto));
  });

  app.get('/api/whatsapp/:loja/mensagens', exigir('whatsapp'), async (req, res) => {
    const l = await lojaVisivel(req.usuario, req.params.loja);
    res.json(
      await db.all(
        `SELECT m.*, u.nome usuario_nome FROM whatsapp_mensagens m LEFT JOIN usuarios u ON u.id = m.usuario_id WHERE m.loja_id = ? ORDER BY m.id DESC LIMIT 50`,
        l.id
      )
    );
  });

  // Lembrete ao cliente de um agendamento (qualquer usuário que vê o agendamento)
  app.post('/api/agendamentos/:id/whatsapp', exigirLogin, async (req, res) => {
    const a = await buscarAgendamento(req.usuario, req.params.id);
    res.json(await enviarWhatsapp(req.usuario, a.loja_id, req.body.numero || a.cliente_telefone, req.body.texto, a.id));
  });

  app.use(express.static(path.join(__dirname, '..', 'public')));
  app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

  app.use((err, req, res, next) => {
    if (err instanceof ErroHttp) return res.status(err.status).json({ erro: err.message });
    if (err.type === 'entity.parse.failed')
      return res.status(400).json({ ok: false, codigo: 'JSON_INVALIDO', erro: 'O corpo enviado não é um JSON válido.', detalhe: err.message });
    console.error(err);
    res.status(500).json({ erro: 'Erro interno. Tente novamente.' });
  });

  return app;
}

module.exports = { criarApp };
