// Dados fictícios para validação do sistema de teste (MODO_TESTE=1).
// Gera uma rede com 6 unidades ativas e 1 inativa, equipe de todos os perfis, cerca de
// 180 clientes, agendamentos de 45 dias atrás até 21 dias à frente, fechamentos do dia,
// feriados, eventos da integração com o CRM e registros de log.
//
// Tudo é inventado e determinístico (mesma semente => mesmos dados em qualquer servidor).
// Os telefones usam o DDD 00, que não existe no Brasil: nenhum pertence a uma pessoa real
// e o envio de WhatsApp para eles é bloqueado. Os e-mails de clientes usam example.com,
// domínio reservado para exemplos.
const bcrypt = require('bcryptjs');

const SENHA = 'diniz123';
const DDD_FICTICIO = '00';

// Gerador pseudoaleatório com semente (mulberry32)
function aleatorio(semente) {
  let a = semente >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.entre = (min, max) => min + Math.floor(r() * (max - min + 1));
  r.um = (lista) => lista[Math.floor(r() * lista.length)];
  r.chance = (p) => r() < p;
  return r;
}

const p2 = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dataHora = (d) => `${iso(d)} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
const minutos = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const hora = (m) => `${p2(Math.floor(m / 60))}:${p2(m % 60)}`;
const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const PRIMEIROS = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elaine', 'Fábio', 'Gabriela', 'Henrique', 'Isabela', 'João', 'Karina', 'Lucas', 'Mariana', 'Nelson', 'Olívia', 'Paulo', 'Quésia', 'Rafael', 'Simone', 'Tiago', 'Úrsula', 'Vinícius', 'Wesley', 'Yasmin', 'Zélia', 'Antônia', 'Benedito', 'Cláudia', 'Davi', 'Eduarda', 'Francisco', 'Giovana', 'Heloísa', 'Igor', 'Jéssica', 'Leandro', 'Márcia', 'Natália', 'Otávio', 'Patrícia', 'Raimundo', 'Sônia', 'Thaís', 'Valéria', 'Wagner'];
const SOBRENOMES = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Lima', 'Pereira', 'Costa', 'Ribeiro', 'Almeida', 'Carvalho', 'Gomes', 'Martins', 'Araújo', 'Barbosa', 'Rocha', 'Mendes', 'Castro', 'Nunes', 'Pires', 'Alves', 'Moraes', 'Teixeira', 'Cardoso', 'Freitas', 'Batista', 'Moura', 'Campos', 'Ramos', 'Sales', 'Farias'];
const OBSERVACOES = ['Primeira consulta', 'Usa lentes de contato', 'Trazer o óculos antigo', 'Indicação de uma amiga', 'Paciente idoso, precisa de apoio', 'Quer orçamento de multifocal', 'Criança de 8 anos, vem com a mãe', 'Reclama de dor de cabeça ao ler', 'Prefere ser chamado no WhatsApp', 'Veio pela campanha de boleto em 12x'];
const MOTIVOS = ['Cliente pediu para cancelar', 'Conflito com o horário do trabalho', 'Remarcou para outra unidade', 'Problema de saúde', 'Não conseguiu transporte', 'Agendamento duplicado'];

// Unidades: [dados, login, pode_agendar, taxa de comparecimento, agendamentos por dia [mín, máx], optometrista]
const UNIDADES = [
  [{ nome: 'Óticas Diniz Centro', endereco: 'Rua Grande, 410', cidade: 'São Luís - MA', hora_abertura: '08:00', hora_fechamento: '18:00', vagas_por_horario: 2, meta_diaria: 1000, chave_pix: 'centro@diniz.com' }, 'centro@diniz.com', true, 0.86, [6, 11], 'Lázaro Fernando'],
  [{ nome: 'Óticas Diniz Aventureiro', endereco: 'Rua Dona Francisca, 2000', cidade: 'Joinville - SC', hora_abertura: '09:00', hora_fechamento: '19:00', meta_diaria: 800, chave_pix: 'aventureiro@diniz.com' }, 'aventureiro@diniz.com', false, 0.71, [3, 7], 'Marta Cristina Vieira'],
  [{ nome: 'Óticas Diniz Shopping', endereco: 'Av. dos Holandeses, 2000, loja 112', cidade: 'São Luís - MA', hora_abertura: '10:00', hora_fechamento: '22:00', vagas_por_horario: 2, meta_diaria: 1500, chave_pix: 'shopping@diniz.com' }, 'shopping@diniz.com', true, 0.82, [7, 12], 'Renato Albuquerque'],
  [{ nome: 'Óticas Diniz Cohama', endereco: 'Av. Daniel de La Touche, 850', cidade: 'São Luís - MA', hora_abertura: '08:00', hora_fechamento: '18:00', meta_diaria: 900 }, 'cohama@diniz.com', false, 0.45, [3, 8], 'Priscila Monteiro'],
  [{ nome: 'Óticas Diniz Imperatriz', endereco: 'Rua Simplício Moreira, 1200', cidade: 'Imperatriz - MA', hora_abertura: '08:00', hora_fechamento: '18:00', meta_diaria: 700, chave_pix: 'imperatriz@diniz.com' }, 'imperatriz@diniz.com', true, 0.66, [3, 7], 'Jorge Henrique Lopes'],
  [{ nome: 'Óticas Diniz Blumenau', endereco: 'Rua XV de Novembro, 950', cidade: 'Blumenau - SC', hora_abertura: '09:00', hora_fechamento: '18:00', meta_diaria: 800 }, 'blumenau@diniz.com', false, 0.9, [2, 6], 'Fernanda Kuhn'],
];

async function popularDadosTeste(db, agora = new Date(), { semente = 20261229 } = {}) {
  if ((await db.get('SELECT COUNT(*) n FROM usuarios')).n > 0) return false;
  const { criarUnidade } = require('./db');
  const r = aleatorio(semente);
  const hash = bcrypt.hashSync(SENHA, 10);
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const hojeIso = iso(hoje);
  const agoraMin = agora.getHours() * 60 + agora.getMinutes();
  const dia = (n) => new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + n);
  const momento = (n, h = 9, m = 0) => {
    const d = dia(n);
    d.setHours(h, m, r.entre(0, 59));
    return dataHora(d);
  };
  const resumo = { unidades: 0, usuarios: 0, clientes: 0, agendamentos: 0, fechamentos: 0 };

  await db.transacao(async (tx) => {
    const usuario = async (nome, email, perfil, { loja = null, pode = 0, principal = 0, ativo = 1, telefone = null } = {}) => {
      resumo.usuarios++;
      return (
        await tx.run(
          'INSERT INTO usuarios (nome, email, senha_hash, telefone, perfil, loja_id, pode_agendar, principal, ativo) VALUES (?,?,?,?,?,?,?,?,?)',
          nome, email, hash, telefone, perfil, loja, pode ? 1 : 0, principal ? 1 : 0, ativo ? 1 : 0
        )
      ).lastInsertRowid;
    };

    const admin = await usuario('Administrador da Rede', 'admin@diniz.com', 'admin', { pode: 1, principal: 1 });
    const financeiro = await usuario('Financeiro da Rede', 'financeiro@diniz.com', 'admin', { pode: 1 });

    // Unidades e acesso de cada uma (gerente)
    const lojas = [];
    for (const [dados, email, pode, taxa, faixa, opto] of UNIDADES) {
      const { lojaId, usuarioId } = await criarUnidade(tx, dados, { email, senha: SENHA, pode_agendar: pode, nome: `Gerência ${dados.nome.replace('Óticas Diniz ', '')}` });
      resumo.unidades++;
      resumo.usuarios++;
      lojas.push({ id: lojaId, gerente: usuarioId, ...dados, vagas: dados.vagas_por_horario || 1, taxa, faixa, opto });
    }
    const [centro, aventureiro, shopping, cohama, imperatriz, blumenau] = lojas;
    // Sábado mais curto no Centro e domingo à tarde no Shopping
    await tx.run("UPDATE horarios_loja SET hora_fim = '12:00' WHERE loja_id = ? AND dia_semana = 6", centro.id);
    await tx.run("INSERT INTO horarios_loja (loja_id, dia_semana, hora_inicio, hora_fim) VALUES (?, 0, '14:00', '20:00')", shopping.id);
    // Centro com intervalo de almoço (dois turnos de segunda a sexta)
    await tx.run("UPDATE horarios_loja SET hora_fim = '12:00' WHERE loja_id = ? AND dia_semana BETWEEN 1 AND 5", centro.id);
    for (let d = 1; d <= 5; d++) await tx.run("INSERT INTO horarios_loja (loja_id, dia_semana, hora_inicio, hora_fim) VALUES (?, ?, '13:30', '18:00')", centro.id, d);
    // Unidade inativa, sem movimento
    await criarUnidade(tx, { nome: 'Óticas Diniz Caxias (desativada)', cidade: 'Caxias - MA', ativa: false }, { email: 'caxias@diniz.com', senha: SENHA });
    resumo.unidades++;
    resumo.usuarios++;

    // Equipe: recepção, supervisores e um usuário desativado
    await usuario('Recepção Centro', 'recepcao.centro@diniz.com', 'atendente', { loja: centro.id });
    await usuario('Recepção Shopping', 'recepcao.shopping@diniz.com', 'atendente', { loja: shopping.id, pode: 1 });
    await usuario('Recepção Aventureiro', 'recepcao.aventureiro@diniz.com', 'atendente', { loja: aventureiro.id });
    await usuario('Recepção Imperatriz', 'recepcao.imperatriz@diniz.com', 'atendente', { loja: imperatriz.id, pode: 1 });
    await usuario('Ex-recepção Cohama', 'recepcao.antiga@diniz.com', 'atendente', { loja: cohama.id, ativo: 0 });
    const supMA = await usuario('Supervisão Maranhão', 'supervisor@diniz.com', 'supervisor', { pode: 1 });
    const supSC = await usuario('Supervisão Santa Catarina', 'supervisor.sc@diniz.com', 'supervisor');
    for (const l of [centro, shopping, cohama, imperatriz]) await tx.run('INSERT INTO usuario_lojas (usuario_id, loja_id) VALUES (?,?)', supMA, l.id);
    for (const l of [aventureiro, blumenau]) await tx.run('INSERT INTO usuario_lojas (usuario_id, loja_id) VALUES (?,?)', supSC, l.id);

    // Feriados e fechamentos pontuais
    const bloqueios = new Set();
    const bloquear = async (loja, data, motivo, inicio = '00:00', fim = '23:59') => {
      await tx.run('INSERT INTO bloqueios_loja (loja_id, data, hora_inicio, hora_fim, motivo) VALUES (?,?,?,?,?)', loja.id, data, inicio, fim, motivo);
      if (inicio === '00:00') bloqueios.add(`${loja.id}|${data}`);
    };
    for (const ano of [hoje.getFullYear() - 1, hoje.getFullYear(), hoje.getFullYear() + 1]) {
      for (const l of lojas) {
        await bloquear(l, `${ano}-12-25`, 'Natal');
        await bloquear(l, `${ano}-01-01`, 'Confraternização Universal');
      }
    }
    await bloquear(centro, iso(dia(9)), 'Inventário da loja');
    await bloquear(cohama, iso(dia(4)), 'Optometrista em curso', '13:00', '18:00');

    // Clientes fictícios
    const clientes = [];
    for (let i = 0; i < 180; i++) {
      const nome = `${PRIMEIROS[i % PRIMEIROS.length]} ${r.um(SOBRENOMES)}${r.chance(0.35) ? ' ' + r.um(SOBRENOMES) : ''}`;
      const telefone = `(${DDD_FICTICIO}) 9${String(1000 + i).padStart(4, '0')}-${String(r.entre(0, 9999)).padStart(4, '0')}`;
      const email = r.chance(0.4) ? `${semAcento(nome).split(' ').join('.')}${i}@example.com` : null;
      const crm = r.chance(0.45) ? `dc-lead-${10000 + i}` : null;
      const id = (await tx.run('INSERT INTO clientes (nome, telefone, email, crm_id, criado_em) VALUES (?,?,?,?,?)', nome, telefone, email, crm, momento(-r.entre(46, 200)))).lastInsertRowid;
      clientes.push({ id, nome, crm });
      resumo.clientes++;
    }

    // Horários de atendimento de cada unidade por dia da semana
    const turnos = new Map();
    for (const t of await tx.all('SELECT * FROM horarios_loja')) {
      const k = `${t.loja_id}|${t.dia_semana}`;
      if (!turnos.has(k)) turnos.set(k, []);
      turnos.get(k).push(t);
    }

    // Agendamentos de 45 dias atrás até 21 dias à frente
    let externo = 5000;
    const compareceram = new Map(); // "loja|data" => [{ agendamentoId, cliente }]
    for (const l of lojas) {
      for (let n = -45; n <= 21; n++) {
        const d = dia(n);
        const data = iso(d);
        const ts = turnos.get(`${l.id}|${d.getDay()}`);
        if (!ts || bloqueios.has(`${l.id}|${data}`)) continue;
        const slots = [];
        for (const t of ts) for (let m = minutos(t.hora_inicio); m + 30 <= minutos(t.hora_fim); m += 30) slots.push(hora(m));
        let qtd = r.entre(l.faixa[0], l.faixa[1]);
        if (d.getDay() === 6 || d.getDay() === 0) qtd = Math.ceil(qtd / 2);
        if (n > 7) qtd = Math.ceil(qtd * (n > 14 ? 0.35 : 0.6)); // agenda futura ainda enchendo
        const ocupado = new Map();
        for (let j = 0; j < qtd; j++) {
          const h = r.um(slots);
          if ((ocupado.get(h) || 0) >= l.vagas) continue;
          ocupado.set(h, (ocupado.get(h) || 0) + 1);
          const cli = r.um(clientes);
          const passou = n < 0 || (n === 0 && minutos(h) < agoraMin);
          let status;
          if (passou) status = r.chance(l.taxa) ? 'compareceu' : r.chance(0.75) ? 'faltou' : 'cancelado';
          else if (r.chance(0.05)) status = 'cancelado';
          else status = n <= 2 && r.chance(0.45) ? 'confirmado' : 'agendado';
          const crm = !!cli.crm && r.chance(0.8);
          const criadoDias = n - r.entre(1, 12);
          const criado = momento(Math.min(criadoDias, 0), r.entre(8, 19), r.entre(0, 59));
          const atualizado = passou ? `${data} ${h}:00` : criado;
          const id = (
            await tx.run(
              'INSERT INTO agendamentos (loja_id, cliente_id, data, hora, status, observacoes, motivo_cancelamento, origem, id_externo, criado_por, criado_em, atualizado_em) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
              l.id, cli.id, data, h, status,
              r.chance(0.18) ? r.um(OBSERVACOES) : null,
              status === 'cancelado' ? r.um(MOTIVOS) : null,
              crm ? 'crm' : 'sistema',
              crm ? `dc-${externo++}` : null,
              crm ? null : l.gerente,
              criado, atualizado
            )
          ).lastInsertRowid;
          resumo.agendamentos++;
          if (status === 'compareceu') {
            const k = `${l.id}|${data}`;
            if (!compareceram.has(k)) compareceram.set(k, []);
            compareceram.get(k).push({ id, h, nome: cli.nome });
          }
        }
      }
    }

    // Fechamentos do dia dos últimos 30 dias (alguns dias ficam sem lançar, de propósito)
    let os = 1200;
    for (const l of lojas) {
      for (let n = -30; n <= -1; n++) {
        const data = iso(dia(n));
        const lista = (compareceram.get(`${l.id}|${data}`) || []).sort((a, b) => a.h.localeCompare(b.h));
        if (!lista.length || r.chance(l === cohama ? 0.3 : 0.08)) continue;
        const fid = (
          await tx.run(
            'INSERT INTO fechamentos (loja_id, data, opto, observacoes, meta, atualizado_por, criado_em, atualizado_em) VALUES (?,?,?,?,?,?,?,?)',
            l.id, data, l.opto, r.chance(0.1) ? 'Movimento fraco por causa da chuva' : null, l.meta_diaria, l.gerente, `${data} 18:40:00`, `${data} 18:55:00`
          )
        ).lastInsertRowid;
        resumo.fechamentos++;
        for (const [i, item] of lista.entries()) {
          const cortesia = r.chance(0.4);
          const vendeu = r.chance(0.38);
          await tx.run(
            'INSERT INTO fechamento_itens (fechamento_id, ordem, nome, valor, forma, os, valor_venda, agendamento_id) VALUES (?,?,?,?,?,?,?,?)',
            fid, i + 1, item.nome,
            cortesia ? 0 : 39.9,
            cortesia ? 'cortesia' : r.um(['dinheiro', 'debito', 'credito', 'pix', 'pix', 'credito']),
            vendeu ? String(os++).padStart(5, '0') : null,
            vendeu ? r.entre(28, 260) * 10 : null,
            item.id
          );
        }
      }
    }

    // Histórico da integração com o CRM
    for (let i = 0; i < 25; i++) {
      const falha = r.chance(0.12);
      const evento = r.um(['agendamento.criado', 'agendamento.criado', 'agendamento.remarcado', 'agendamento.cancelado']);
      await tx.run(
        'INSERT INTO integracao_eventos (direcao, evento, sucesso, detalhe, criado_em) VALUES (?,?,?,?,?)',
        'entrada', evento, falha ? 0 : 1,
        falha ? 'Unidade não encontrada: "Diniz Centro Histórico"' : `agendamento dc-${r.entre(5000, externo)} · ${r.um(lojas).nome}`,
        momento(-Math.floor(i / 2), r.entre(8, 20), r.entre(0, 59))
      );
    }

    // Logs de exemplo (somente o administrador principal vê)
    const usuarios = await tx.all('SELECT id, perfil FROM usuarios WHERE ativo = 1');
    const acoes = [['login', 'usuario'], ['status', 'agendamento'], ['remarcar', 'agendamento'], ['salvar', 'fechamento'], ['editar', 'loja'], ['editar_horarios', 'loja']];
    for (let i = 0; i < 60; i++) {
      const u = r.um(usuarios);
      const [acao, entidade] = r.um(acoes);
      await tx.run(
        'INSERT INTO auditoria (usuario_id, acao, entidade, entidade_id, detalhes, criado_em) VALUES (?,?,?,?,?,?)',
        u.id, acao, entidade, acao === 'login' ? u.id : r.entre(1, 300),
        acao === 'status' ? JSON.stringify({ status: r.um(['compareceu', 'faltou', 'confirmado']) }) : null,
        momento(-Math.floor(i / 4), r.entre(8, 19), r.entre(0, 59))
      );
    }
    await tx.run("INSERT INTO auditoria (usuario_id, acao, entidade, detalhes, criado_em) VALUES (?, 'carga_dados_teste', 'sistema', ?, ?)", admin, JSON.stringify({ aviso: 'Dados fictícios para validação' }), dataHora(agora));
    void financeiro;
  });
  return resumo;
}

module.exports = { popularDadosTeste, DDD_FICTICIO, SENHA };
