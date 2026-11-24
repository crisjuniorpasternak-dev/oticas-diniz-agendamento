'use strict';

// ---------- Utilidades ----------
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const STATUS = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  compareceu: 'Compareceu',
  faltou: 'Não compareceu',
  cancelado: 'Cancelado',
};
// Ícones em traço (24x24)
const ICONES = {
  inicio: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
  agendamentos: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 3v3M16 3v3M7.5 13.5h3M7.5 17h6"/>',
  novo: '<path d="M12 5v14M5 12h14"/>',
  relatorios: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  configuracoes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  unidades: '<path d="M12 21s-7-5.6-7-11.5a7 7 0 0 1 14 0C19 15.4 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  sair: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  lua: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
  vazio: '<rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M3 9.5h18M8 3v3M16 3v3M9.5 14.5l5 3M14.5 14.5l-5 3"/>',
  anterior: '<path d="m15 6-6 6 6 6"/>',
  falta: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  baixar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  crm: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 7M21 20a6 6 0 0 0-3.5-5.5"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  webhook: '<circle cx="12" cy="6" r="2.5"/><circle cx="6" cy="17" r="2.5"/><circle cx="18" cy="17" r="2.5"/><path d="M10.8 8.2 7.2 14.8M8.5 17h7M13.2 8.2l3.6 6.6"/>',
  proximo: '<path d="m9 6 6 6-6 6"/>',
  fechamento: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9.5v5M18 9.5v5"/>',
  whatsapp: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.8Z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-1.9-.9-.8.8a4 4 0 0 1-2.4-2.4l.8-.8-.9-1.9Z"/>',
  enviar: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4Z"/>',
  lixeira: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
};
// Logotipo enviado pelo cliente (public/logo.png) e o símbolo recortado dele (public/simbolo.png)
const simbolo = () => '<img class="simbolo" src="/simbolo.png" alt="">';

const icone = (n) => `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n] || ''}</svg>`;
const vazio = (texto) => `<div class="vazio">${icone('vazio')}${texto}</div>`;
const iniciais = (nome) => String(nome || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

const selo = (s) => `<span class="selo st-${s}">${STATUS[s] || s}</span>`;
const seloOrigem = (o) => (o === 'crm' ? '<span class="selo origem-crm">CRM</span>' : '');

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoje = () => iso(new Date());
const somarDias = (dataIso, n) => {
  const [a, m, d] = dataIso.split('-').map(Number);
  return iso(new Date(a, m - 1, d + n));
};
const dataBR = (dataIso) => (dataIso ? dataIso.split('-').reverse().join('/') : '');
const diaSemana = (dataIso) => {
  const [a, m, d] = dataIso.split('-').map(Number);
  return DIAS[new Date(a, m - 1, d).getDay()];
};
const jaPassou = (a) => new Date(`${a.data}T${a.hora}`) <= new Date();

async function api(metodo, url, corpo) {
  const r = await fetch(url, {
    method: metodo,
    headers: corpo ? { 'Content-Type': 'application/json' } : {},
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const dados = await r.json().catch(() => ({}));
  if (r.status === 401 && estado.usuario && !url.startsWith('/api/auth')) {
    estado.usuario = null;
    iniciar();
  }
  if (!r.ok) throw new Error(dados.erro || 'Não foi possível concluir a operação.');
  return dados;
}

function avisar(msg, ruim = false) {
  const el = $('#aviso');
  el.textContent = msg;
  el.hidden = true;
  el.className = 'aviso' + (ruim ? ' ruim' : '');
  void el.offsetWidth; // reinicia a animação de entrada
  el.hidden = false;
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => (el.hidden = true), 3500);
}

function abrirModal(html) {
  $('#modal-conteudo').innerHTML = html;
  $('#modal').hidden = false;
  return $('#modal-conteudo');
}
function fecharModal() {
  $('#modal').hidden = true;
  $('#modal-conteudo').innerHTML = '';
}
document.addEventListener('click', (e) => {
  if (e.target.matches('[data-fechar]') || e.target.id === 'modal') fecharModal();
});
document.addEventListener('keydown', (e) => e.key === 'Escape' && fecharModal());

const dadosForm = (form) => Object.fromEntries(new FormData(form).entries());

// Executa uma ação de formulário mostrando o erro no próprio formulário
async function tentar(form, fn) {
  const erro = $('.erro', form);
  const botao = $('button[type=submit]', form);
  if (erro) erro.textContent = '';
  if (botao) botao.classList.add('carregando');
  try {
    await fn();
  } catch (e) {
    if (erro && erro.isConnected) {
      erro.textContent = e.message;
      erro.classList.remove('tremer');
      void erro.offsetWidth;
      erro.classList.add('tremer');
    } else avisar(e.message, true);
  } finally {
    if (botao) botao.classList.remove('carregando');
  }
}

const guardar = (k, v) => {
  try {
    v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  } catch {}
};
const lembrar = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};

// ---------- Tema (fundo branco ou escuro) ----------
const temaAtual = () =>
  document.documentElement.dataset.tema || (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro');
const botaoTema = () =>
  `<button class="botao-tema" data-tema-alternar title="${temaAtual() === 'escuro' ? 'Usar fundo branco' : 'Usar fundo escuro'}" aria-label="Alternar fundo branco ou escuro">${icone(temaAtual() === 'escuro' ? 'sol' : 'lua')}</button>`;
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tema-alternar]');
  if (!b) return;
  const novo = temaAtual() === 'escuro' ? 'claro' : 'escuro';
  document.documentElement.dataset.tema = novo;
  guardar('tema', novo);
  $$('[data-tema-alternar]').forEach((x) => (x.outerHTML = botaoTema()));
});

// ---------- Estado e navegação ----------
const estado = { usuario: null, loja: null, permissoes: {}, lojas: [], unidade: null };
const pode = (p) => !!estado.permissoes[p];
const ehAdmin = () => estado.usuario?.perfil === 'admin';
const nomeLoja = (id) => estado.lojas.find((l) => l.id === id)?.nome || '—';
// Unidade em foco: a do usuário, ou a escolhida pelo administrador ('' = todas)
// Administrador e supervisor escolhem a unidade no topo; os demais ficam na sua
const variasUnidades = () => pode('varias_unidades');
const rotuloTodas = () => (ehAdmin() ? 'Todas as unidades' : 'Todas as minhas unidades');
const unidadeAtual = () => (variasUnidades() ? estado.unidade || '' : estado.usuario.loja_id);
const filtroUnidade = () => (unidadeAtual() ? `loja_id=${unidadeAtual()}` : '');

function menu() {
  // [rota, nome, nome curto para a barra inferior do celular]
  const m = [['inicio', 'Início', 'Início'], ['agendamentos', 'Agendamentos', 'Agenda']];
  if (pode('agendar')) m.push(['novo', 'Novo agendamento', 'Novo']);
  if (pode('fechamento')) m.push(['fechamento', 'Fechamento do dia', 'Caixa']);
  if (pode('relatorios')) m.push(['relatorios', 'Relatórios', 'Relatórios']);
  if (pode('whatsapp')) m.push(['whatsapp', 'WhatsApp', 'WhatsApp']);
  if (pode('usuarios') || pode('horarios') || pode('unidades')) m.push(['configuracoes', 'Configurações', 'Ajustes']);
  return m;
}

const TELAS = {};

function rotaAtual() {
  const [r, sub] = (location.hash.replace('#/', '') || '').split('/');
  if (r === 'unidades' && variasUnidades()) return ['unidades'];
  if (r === 'perfil') return ['perfil'];
  if (menu().some(([id]) => id === r)) return [r, sub];
  return [variasUnidades() && lembrar('unidade') === null ? 'unidades' : 'inicio'];
}

async function iniciar() {
  const me = await api('GET', '/api/auth/me').catch(() => ({ usuario: null }));
  if (!me.usuario) {
    estado.usuario = null;
    estado.demo = !!me.demo;
    return telaEntrada();
  }
  Object.assign(estado, { usuario: me.usuario, loja: me.loja, permissoes: me.permissoes, teste: !!me.teste });
  estado.lojas = await api('GET', '/api/lojas');
  const salva = lembrar('unidade');
  estado.unidade = variasUnidades() && salva && estado.lojas.some((l) => String(l.id) === salva) ? Number(salva) : null;
  renderizar();
}

// Faixa de destaque com a unidade que está sendo visualizada
function faixaUnidade() {
  const id = unidadeAtual();
  const loja = estado.lojas.find((l) => l.id === Number(id)) || estado.loja;
  const todas = !id;
  return `<div class="faixa-unidade ${todas ? 'todas' : ''}">
    <span class="faixa-icone">${icone(todas ? 'inicio' : 'unidades')}</span>
    <div class="faixa-texto"><span class="kpi-rotulo">${todas ? 'Visualizando' : 'Unidade em visualização'}</span>
      <b>${esc(todas ? rotuloTodas() : loja?.nome || '')}</b>
      <small>${todas ? `${estado.lojas.length} unidade(s) · a coluna Unidade mostra de onde é cada agendamento` : esc([loja?.cidade, loja?.endereco].filter(Boolean).join(' · '))}</small></div>
    ${variasUnidades() ? `<a class="btn sec peq" href="#/unidades">${icone('unidades')} Trocar unidade</a>` : ''}
  </div>`;
}

function renderizar() {
  const [rota, sub] = rotaAtual();
  const u = estado.usuario;
  const m = Object.fromEntries(menu().map((x) => [x[0], x]));
  const secoes = [
    ['', [m.inicio]],
    ['Agenda', [m.agendamentos, m.novo, variasUnidades() && ['unidades', 'Unidades', 'Unidades']]],
    ['Gestão', [m.fechamento, m.relatorios, m.whatsapp, pode('integracao') && ['configuracoes/integracao', 'Integrações', 'CRM', 'webhook'], m.configuracoes]],
  ].map(([t, l]) => [t, l.filter(Boolean)]);
  const atual = rota === 'configuracoes' && sub === 'integracao' ? 'configuracoes/integracao' : rota;
  const logo = `<span class="selo-logo">${simbolo()}</span>`;
  const logoCompleto = `<img class="logo-completo" src="/logo.png" alt="Visão+">`;
  $('#app').innerHTML = `
    <div class="casca">
      <aside class="lateral">
        <a href="#/inicio" class="logo" aria-label="Visão+ · Início">${logoCompleto}${logo}</a>
        <nav class="nav" aria-label="Menu principal">${secoes
          .filter(([, l]) => l.length)
          .map(
            ([titulo, l]) =>
              (titulo ? `<span class="nav-secao">${titulo}</span>` : '') +
              l.map(([id, nome, curto, ic]) => `<a href="#/${id}" class="nav-item ${id === atual ? 'ativo' : ''}" title="${nome}">${icone(ic || id)}<span class="longo">${nome}</span><span class="curto">${curto}</span></a>`).join('')
          )
          .join('')}</nav>
        <div class="rodape">
          <a href="#/perfil" class="cartao-usuario" title="Meu perfil"><span class="avatar">${esc(iniciais(u.nome))}</span><span class="nome"><b>${esc(u.nome)}</b><small>${esc(u.perfil_rotulo)}</small></span></a>
          <a href="#" class="nav-item sair" data-sair title="Sair">${icone('sair')}<span class="longo">Sair</span><span class="curto">Sair</span></a>
        </div>
      </aside>
      <div class="conteudo">
        <header class="barra">
          <a href="#/inicio" class="logo-celular" aria-label="Início">${logo}</a>
          <div class="seletor-unidade">${icone('unidades')}${
            variasUnidades()
              ? `<select id="unidade" aria-label="Unidade">
                  <option value="">${rotuloTodas()}</option>
                  ${estado.lojas.map((l) => `<option value="${l.id}" ${l.id === estado.unidade ? 'selected' : ''}>${esc(l.nome)}</option>`).join('')}
                </select>`
              : `<span>${esc(estado.loja?.nome || '')}</span>`
          }</div>
          <div class="espaco"></div>
          ${estado.teste ? '<span class="pilula selo-teste" title="Ambiente paralelo de testes, separado da produção">Ambiente de teste</span>' : ''}
          ${botaoTema()}
          <span class="pilula data-hoje">${icone('agendamentos')} ${diaSemana(hoje())}, ${dataBR(hoje())}</span>
          <a href="#/perfil" class="usuario" title="Meu perfil"><span class="nome"><b>${esc(u.nome)}</b><small>${esc(u.perfil_rotulo)}</small></span><span class="avatar">${esc(iniciais(u.nome))}</span></a>
        </header>
        <main>${['unidades', 'perfil'].includes(rota) ? '' : faixaUnidade()}<section id="tela"><div class="tela-carregando"><div class="esqueleto"></div><div class="esqueleto"></div><div class="esqueleto"></div></div></section></main>
      </div>
      <nav class="inferior" aria-label="Menu">${menu()
        .map(([id, , curto]) =>
          id === 'novo'
            ? `<a href="#/novo" class="principal ${id === rota ? 'ativo' : ''}"><span class="bolha">${icone('novo')}</span><span class="rotulo">${curto}</span></a>`
            : `<a href="#/${id}" class="${id === rota ? 'ativo' : ''}">${icone(id)}<span class="rotulo">${curto}</span></a>`
        )
        .join('')}</nav>
    </div>`;
  if ($('#unidade'))
    $('#unidade').onchange = (e) => {
      estado.unidade = e.target.value ? Number(e.target.value) : null;
      guardar('unidade', e.target.value);
      if (rota === 'unidades') location.hash = '#/inicio';
      else renderizar();
    };
  TELAS[rota]($('#tela'), sub);
}
window.addEventListener('hashchange', () => estado.usuario && renderizar());
document.addEventListener('click', async (e) => {
  if (!e.target.closest('[data-sair]')) return;
  e.preventDefault();
  await api('POST', '/api/auth/logout', {});
  estado.usuario = null;
  location.hash = '';
  telaEntrada();
});

// ---------- Entrada ----------
function telaEntrada() {
  $('#app').innerHTML = `
    <div class="entrada">
      <section class="arte">
        <img class="logo-entrada" src="/logo.png" alt="Visão+">
        <div><h1>Agendamentos de exame de vista</h1><p>Acompanhe quem foi agendado, quem compareceu e quem faltou em cada unidade.</p></div>
      </section>
      <section class="formulario">
        <div class="tema-entrada">${botaoTema()}</div>
        <form id="f">
          <h2 style="font-size:1.4rem">Entrar</h2>
          <p class="suave" style="margin-top:-6px;margin-bottom:24px">Use o e-mail e a senha da sua unidade.</p>
          <label>E-mail<input name="email" type="email" required autocomplete="username" placeholder="unidade@diniz.com"></label>
          <label>Senha<input name="senha" type="password" required autocomplete="current-password"></label>
          <p class="erro"></p>
          <button class="btn" type="submit">Entrar</button>
          ${
            estado.demo
              ? `<div class="demo"><b>Acessos de demonstração</b> (senha <code>diniz123</code>):<br>
                 <code>admin@diniz.com</code> · <code>centro@diniz.com</code><br>
                 <code>aventureiro@diniz.com</code> · <code>recepcao.centro@diniz.com</code><br><code>supervisor@diniz.com</code></div>`
              : ''
          }
        </form>
      </section>
    </div>`;
  const f = $('#f');
  f.onsubmit = (e) => {
    e.preventDefault();
    tentar(f, async () => {
      await api('POST', '/api/auth/login', dadosForm(f));
      location.hash = '';
      iniciar();
    });
  };
}

// ---------- Seleção de unidade (administrador) ----------
TELAS.unidades = async (el) => {
  const contagem = await api('GET', `/api/agendamentos/contagem?por=unidade&data_inicio=${hoje()}&data_fim=${hoje()}`);
  const de = (id) => contagem.find((c) => c.loja_id === id) || { total: 0, compareceu: 0, faltou: 0 };
  const total = contagem.reduce((s, c) => s + c.total, 0);
  el.innerHTML = `
    <div class="cabeca"><div><h1>Selecione a unidade</h1><p class="suave">Agendamentos de hoje, ${diaSemana(hoje()).toLowerCase()} ${dataBR(hoje())}</p></div></div>
    <div class="unidades">
      <button class="unidade todas" data-u=""><span class="topo-cartao"><span class="pino">${icone('inicio')}</span><span><b>${rotuloTodas()}</b><span class="suave">${estado.lojas.length} unidade(s)</span></span></span>
        <span class="num">${total}</span><span class="suave">agendamentos hoje</span></button>
      ${estado.lojas
        .map((l, i) => {
          const c = de(l.id);
          const base = c.total || 1;
          return `<button class="unidade" data-u="${l.id}" style="animation-delay:${Math.min(i + 1, 8) * 40}ms"><span class="topo-cartao"><span class="pino">${icone('unidades')}</span><span><b>${esc(l.nome)}</b><span class="suave">${esc(l.cidade || l.endereco || '')}</span></span></span>
            <span class="num">${c.total}</span><span class="suave">hoje · ${c.compareceu} compareceram · ${c.faltou} faltaram</span>
            <span class="barra-presenca"><i class="p-ok" style="width:${(c.compareceu / base) * 100}%"></i><i class="p-falta" style="width:${(c.faltou / base) * 100}%"></i></span></button>`;
        })
        .join('')}
    </div>
    ${!estado.lojas.length ? `<div class="cartao">${vazio('Nenhuma unidade cadastrada ainda. <a href="#/configuracoes/unidades">Cadastrar a primeira unidade</a>')}</div>` : ''}`;
  $$('[data-u]', el).forEach(
    (b) =>
      (b.onclick = () => {
        estado.unidade = b.dataset.u ? Number(b.dataset.u) : null;
        guardar('unidade', b.dataset.u);
        location.hash = '#/inicio';
      })
  );
};

// ---------- Início: números, gráfico, saúde e calendário ----------
const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '—');
const kpi = (rotulo, valor, sub, ic, tom = '') =>
  `<div class="kpi ${tom}"><div><span class="kpi-rotulo">${rotulo}</span><b>${valor}</b><small>${sub}</small></div><span class="kpi-icone">${icone(ic)}</span></div>`;

// Barras empilhadas por dia (compareceu / não compareceu / aguardando)
function grafico(dias, por) {
  const max = Math.max(1, ...dias.map((d) => (por[d] ? por[d].total - por[d].cancelado : 0)));
  const passo = Math.max(1, Math.ceil(max / 4));
  const topo = passo * 4;
  return `<div class="grafico">
    <div class="eixo">${[4, 3, 2, 1, 0].map((i) => `<span>${passo * i}</span>`).join('')}</div>
    <div class="barras">${dias
      .map((d) => {
        const c = por[d] || { compareceu: 0, faltou: 0, agendado: 0, confirmado: 0 };
        const esp = c.agendado + c.confirmado;
        const h = (n) => `${(n / topo) * 100}%`;
        return `<div class="coluna" title="${dataBR(d)} · ${c.compareceu} compareceram · ${c.faltou} faltaram · ${esp} aguardando" data-dia="${d}">
          <div class="pilha"><i class="g-espera" style="height:${h(esp)}"></i><i class="g-falta" style="height:${h(c.faltou)}"></i><i class="g-ok" style="height:${h(c.compareceu)}"></i></div>
          <span>${d.slice(8)}</span></div>`;
      })
      .join('')}</div></div>`;
}

TELAS.inicio = async (el) => {
  const st = (TELAS.inicio.st ||= { mes: hoje().slice(0, 7), dia: hoje(), aba: '' });
  const tituloUnidade = unidadeAtual() ? nomeLoja(unidadeAtual()) : rotuloTodas();
  const inicio30 = somarDias(hoje(), -29);
  el.innerHTML = `
    <div class="cabeca"><div><h1>Visão geral</h1><p class="suave">Hoje é ${diaSemana(hoje()).toLowerCase()}, ${dataBR(hoje())}</p></div>
      <div class="acoes"><span class="pilula">${icone('agendamentos')} Últimos 30 dias <span class="suave">${dataBR(inicio30).slice(0, 5)} – ${dataBR(hoje()).slice(0, 5)}</span></span>
      ${pode('agendar') ? `<a class="btn" href="#/novo">${icone('novo')} Novo agendamento</a>` : ''}</div></div>
    <div class="kpis" id="kpis">${'<div class="kpi carregando"><div><span class="kpi-rotulo">carregando</span><b>00</b><small>carregando</small></div></div>'.repeat(4)}</div>
    <div class="grade-inicio">
      <div class="cartao cartao-grafico">
        <div class="cartao-topo"><div><span class="kpi-rotulo">Agendamentos por dia</span><b class="grande" id="g-total"></b><small class="suave">${dataBR(inicio30).slice(0, 5)} – ${dataBR(hoje()).slice(0, 5)}</small></div>
          <div class="legenda"><span><i class="g-ok"></i>Compareceu</span><span><i class="g-falta"></i>Não compareceu</span><span><i class="g-espera"></i>Aguardando</span></div></div>
        <div id="grafico" class="area-grafico"><div class="esqueleto" style="height:220px"></div></div>
      </div>
      <div class="coluna-lado">
        <div class="cartao" id="saude"><div class="esqueleto" style="height:150px"></div></div>
        <div class="cartao"><div class="cartao-topo"><span class="kpi-rotulo">Próximos dias</span></div><ul class="proximos" id="proximos"></ul></div>
      </div>
    </div>
    <div class="cartao">
      <div class="calendario-topo">
        <div><span class="kpi-rotulo">Agenda</span><h2 id="mes-nome" style="margin:2px 0 0"></h2></div>
        <div class="acoes"><button class="btn sec icone-so" id="mes-ant" aria-label="Mês anterior">${icone('anterior')}</button>
        <button class="btn sec peq" id="mes-hoje">Hoje</button>
        <button class="btn sec icone-so" id="mes-prox" aria-label="Próximo mês">${icone('proximo')}</button></div>
      </div>
      <div class="calendario" id="cal"></div>
      <div class="legenda" style="margin-top:12px"><span><i class="g-espera"></i>Agendado</span><span><i class="g-info"></i>Confirmado</span><span><i class="g-ok"></i>Compareceu</span><span><i class="g-falta"></i>Não compareceu</span></div>
    </div>
    <div class="cartao" id="dia"></div>`;

  const f = filtroUnidade();
  const carregarResumo = async () => {
    const dias = Array.from({ length: 30 }, (_, i) => somarDias(inicio30, i));
    const [cont, porUnidade] = await Promise.all([
      api('GET', `/api/agendamentos/contagem?data_inicio=${inicio30}&data_fim=${hoje()}&${f}`),
      !unidadeAtual() && estado.lojas.length > 1 ? api('GET', `/api/agendamentos/contagem?por=unidade&data_inicio=${inicio30}&data_fim=${hoje()}`) : null,
    ]);
    const por = Object.fromEntries(cont.map((c) => [c.data, c]));
    const x = por[hoje()] || { total: 0, agendado: 0, confirmado: 0, compareceu: 0, faltou: 0, cancelado: 0 };
    const soma = (k) => cont.reduce((s, c) => s + (c[k] || 0), 0);
    const [ok, falta, canc, tot] = [soma('compareceu'), soma('faltou'), soma('cancelado'), soma('total')];
    $('#kpis').innerHTML = [
      kpi('Agendados hoje', x.total - x.cancelado, `${x.agendado + x.confirmado} aguardando`, 'agendamentos', 'destaque'),
      kpi('Compareceram hoje', x.compareceu, `${pct(x.compareceu, x.total - x.cancelado)} do dia`, 'ok', 't-ok'),
      kpi('Não compareceram hoje', x.faltou, x.faltou ? 'vale um contato de remarcação' : 'nenhuma falta', 'falta', 't-falta'),
      kpi('Comparecimento 30 dias', pct(ok, ok + falta), `${ok} de ${ok + falta} com presença registrada`, 'relatorios'),
    ].join('');
    $('#g-total').textContent = `${tot - canc} agendamentos`;
    $('#grafico').innerHTML = grafico(dias, por);
    $$('#grafico [data-dia]').forEach((c) => (c.onclick = () => escolherDia(c.dataset.dia)));

    // Saúde: por unidade (todas) ou situação da própria unidade
    const sem = soma('agendado') + soma('confirmado');
    if (porUnidade) {
      const faixas = { critico: [], atencao: [], saudavel: [] };
      for (const l of estado.lojas) {
        const c = porUnidade.find((p) => p.loja_id === l.id);
        const base = c ? c.compareceu + c.faltou : 0;
        const t = base ? c.compareceu / base : null;
        faixas[t === null ? 'saudavel' : t < 0.6 ? 'critico' : t < 0.8 ? 'atencao' : 'saudavel'].push({ ...l, t });
      }
      const n = estado.lojas.length;
      const linha = (k, nome, desc) =>
        `<li><i class="ponto p-${k}"></i><div><b>${nome}</b><small>${desc}</small>${faixas[k].length ? `<small class="nomes">${faixas[k].map((l) => esc(l.nome.replace(/^Óticas Diniz\s*/i, ''))).join(', ')}</small>` : ''}</div><b class="qtd">${faixas[k].length}</b></li>`;
      $('#saude').innerHTML = `<div class="cartao-topo"><div><span class="kpi-rotulo">Saúde das unidades</span><small class="suave" style="display:block">Comparecimento nos últimos 30 dias</small></div></div>
        <div class="barra-saude">${['critico', 'atencao', 'saudavel'].map((k) => `<i class="p-${k}" style="flex:${faixas[k].length || 0.0001}"></i>`).join('')}</div>
        <ul class="saude">${linha('critico', 'Crítico', 'abaixo de 60% de comparecimento')}${linha('atencao', 'Atenção', 'entre 60% e 79%')}${linha('saudavel', 'Saudável', '80% ou mais, ou sem faltas registradas')}</ul>
        <p class="suave" style="margin:8px 0 0;font-size:.8rem">${n} unidade(s) na rede</p>`;
    } else {
      const base = Math.max(1, ok + falta + sem);
      $('#saude').innerHTML = `<div class="cartao-topo"><div><span class="kpi-rotulo">Situação dos atendimentos</span><small class="suave" style="display:block">Últimos 30 dias</small></div></div>
        <div class="barra-saude"><i class="p-saudavel" style="flex:${ok || 0.0001}"></i><i class="p-atencao" style="flex:${falta || 0.0001}"></i><i class="p-espera" style="flex:${sem || 0.0001}"></i></div>
        <ul class="saude">
          <li><i class="ponto p-saudavel"></i><div><b>Compareceram</b><small>${pct(ok, base)} dos agendamentos</small></div><b class="qtd">${ok}</b></li>
          <li><i class="ponto p-atencao"></i><div><b>Não compareceram</b><small>${pct(falta, base)} dos agendamentos</small></div><b class="qtd">${falta}</b></li>
          <li><i class="ponto p-espera"></i><div><b>Sem registro de presença</b><small>marque Compareceu ou Faltou</small></div><b class="qtd">${sem}</b></li>
        </ul>`;
    }
  };

  const carregarProximos = async () => {
    const lista = await api('GET', `/api/agendamentos/contagem?data_inicio=${hoje()}&data_fim=${somarDias(hoje(), 13)}&status=agendado,confirmado&${f}`);
    $('#proximos').innerHTML = lista.length
      ? lista
          .slice(0, 5)
          .map((d) => `<li data-dia="${d.data}"><span>${d.data === hoje() ? '<b>Hoje</b>' : `${diaSemana(d.data)}, ${dataBR(d.data).slice(0, 5)}`}</span><span class="contador">${d.total}</span></li>`)
          .join('')
      : `<li class="suave" style="cursor:default">Nenhum agendamento nos próximos 14 dias.</li>`;
    $$('#proximos [data-dia]').forEach((li) => (li.onclick = () => escolherDia(li.dataset.dia)));
  };

  const carregarMes = async () => {
    const [a, m] = st.mes.split('-').map(Number);
    $('#mes-nome').textContent = `${MESES[m - 1][0].toUpperCase()}${MESES[m - 1].slice(1)} de ${a}`;
    const primeiro = new Date(a, m - 1, 1);
    const inicio = new Date(a, m - 1, 1 - primeiro.getDay());
    const dias = Array.from({ length: 42 }, (_, i) => iso(new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i)));
    const lista = await api('GET', `/api/agendamentos?data_inicio=${dias[0]}&data_fim=${dias[41]}&status=agendado,confirmado,compareceu,faltou&${f}`);
    const por = {};
    for (const ag of lista) (por[ag.data] ||= []).push(ag);
    $('#cal').innerHTML =
      DIAS.map((d) => `<div class="sem">${d.slice(0, 3)}</div>`).join('') +
      dias
        .map((d) => {
          const ags = por[d] || [];
          const cls = [d.slice(0, 7) !== st.mes ? 'fora' : '', d === hoje() ? 'hoje' : '', d === st.dia ? 'sel' : ''].join(' ');
          return `<button class="${cls}" data-dia="${d}"><span class="dia">${Number(d.slice(8))}</span>
            ${ags.length ? `<span class="qtd">${ags.length}</span>` : ''}
            ${ags.slice(0, 2).map((g) => `<span class="evento st-${g.status}">${g.hora} ${esc(g.cliente_nome.split(' ')[0])}</span>`).join('')}
            ${ags.length > 2 ? `<span class="mais">+${ags.length - 2}</span>` : ''}</button>`;
        })
        .join('');
    $$('#cal [data-dia]').forEach((b) => (b.onclick = () => escolherDia(b.dataset.dia)));
  };

  const ABAS_DIA = [['', 'Todos'], ['agendado,confirmado', 'Aguardando'], ['compareceu', 'Compareceram'], ['faltou', 'Não compareceram']];
  const carregarDia = async () => {
    const lista = await api('GET', `/api/agendamentos?data_inicio=${st.dia}&data_fim=${st.dia}&${f}`);
    const filtrada = st.aba ? lista.filter((a) => st.aba.split(',').includes(a.status)) : lista;
    $('#dia').innerHTML = `<div class="cartao-topo"><div><span class="kpi-rotulo">Agendamentos do dia</span><h2 style="margin:2px 0 0">${st.dia === hoje() ? 'Hoje' : diaSemana(st.dia)}, ${dataBR(st.dia)}</h2></div>
        <div class="segmentos">${ABAS_DIA.map(([k, n]) => `<button data-aba="${k}" class="${st.aba === k ? 'ativo' : ''}">${n}</button>`).join('')}</div></div>
      <div class="tabela-rolagem">${tabelaAgendamentos(filtrada, { rapido: true })}</div>`;
    $$('#dia [data-aba]').forEach((b) => (b.onclick = () => ((st.aba = b.dataset.aba), carregarDia())));
    ligarTabela($('#dia'), filtrada, recarregar);
  };

  const escolherDia = (d) => {
    st.dia = d;
    if (d.slice(0, 7) !== st.mes) st.mes = d.slice(0, 7);
    carregarMes();
    carregarDia().then(() => $('#dia').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const recarregar = () => Promise.all([carregarResumo(), carregarMes(), carregarDia(), carregarProximos()]);
  const mudarMes = (n) => {
    const [a, m] = st.mes.split('-').map(Number);
    st.mes = iso(new Date(a, m - 1 + n, 1)).slice(0, 7);
    carregarMes();
  };
  $('#mes-ant').onclick = () => mudarMes(-1);
  $('#mes-prox').onclick = () => mudarMes(1);
  $('#mes-hoje').onclick = () => {
    st.mes = hoje().slice(0, 7);
    carregarMes();
  };
  recarregar();
};

// Tabela de agendamentos com botões rápidos de presença
function tabelaAgendamentos(lista, { rapido = false, comData = false } = {}) {
  if (!lista.length) return vazio('Nenhum agendamento.');
  const todas = !unidadeAtual();
  return `<table class="cartoes"><thead><tr>${comData ? '<th>Data</th>' : ''}<th>Hora</th><th>Cliente</th><th class="esconder-celular">Telefone</th>
      ${todas ? '<th>Unidade</th>' : ''}<th>Status</th>${rapido ? '<th>Presença</th>' : ''}</tr></thead>
    <tbody>${lista
      .map(
        (a) => `<tr class="clicavel" data-id="${a.id}">${comData ? `<td data-label="Data">${dataBR(a.data)}</td>` : ''}<td class="c-hora"><b>${a.hora}</b></td>
        <td class="c-nome">${esc(a.cliente_nome)} ${seloOrigem(a.origem)}</td><td class="esconder-celular">${esc(a.cliente_telefone || '')}</td>
        ${todas ? `<td data-label="Unidade">${esc(a.loja_nome)}</td>` : ''}<td class="c-status">${selo(a.status)}</td>
        ${
          rapido
            ? `<td class="acoes">${
                ['agendado', 'confirmado'].includes(a.status) && a.data <= hoje()
                  ? `<button class="btn ok peq" data-rapido="compareceu" data-ag="${a.id}">${icone('ok')} Compareceu</button>
                     ${jaPassou(a) ? `<button class="btn alerta peq" data-rapido="faltou" data-ag="${a.id}">Faltou</button>` : ''}`
                  : a.status === 'faltou'
                    ? `<button class="btn sec peq discreto" data-rapido="compareceu" data-ag="${a.id}" title="Corrigir: o cliente veio">Mudar para compareceu</button>`
                    : a.status === 'compareceu' && jaPassou(a)
                      ? `<button class="btn sec peq discreto" data-rapido="faltou" data-ag="${a.id}" title="Corrigir: o cliente não veio">Mudar para faltou</button>`
                      : a.status === 'agendado' || a.status === 'confirmado'
                        ? '<span class="suave" style="font-size:.8rem">no dia do exame</span>'
                        : ''
              }</td>`
            : ''
        }</tr>`
      )
      .join('')}</tbody></table>`;
}

function ligarTabela(raiz, lista, aoMudar) {
  $$('tr[data-id]', raiz).forEach((tr) => (tr.onclick = () => detalheAgendamento(Number(tr.dataset.id), aoMudar)));
  $$('[data-rapido]', raiz).forEach(
    (b) =>
      (b.onclick = async (e) => {
        e.stopPropagation();
        b.classList.add('carregando');
        try {
          await api('PATCH', `/api/agendamentos/${b.dataset.ag}/status`, { status: b.dataset.rapido });
          avisar(b.dataset.rapido === 'compareceu' ? 'Presença registrada.' : 'Falta registrada.');
          aoMudar();
        } catch (err) {
          b.classList.remove('carregando');
          avisar(err.message, true);
        }
      })
  );
}

// Ações possíveis para o usuário, conforme o status atual
function acoesPara(a) {
  const gerencia = variasUnidades() || estado.usuario.perfil === 'gerente';
  const aberto = ['agendado', 'confirmado'].includes(a.status);
  const r = [];
  if (a.status === 'agendado') r.push(['confirmado', 'Confirmar', 'btn sec']);
  if ((aberto || a.status === 'faltou') && a.data <= hoje()) r.push(['compareceu', 'Compareceu', 'btn ok']);
  if ((aberto || a.status === 'compareceu') && jaPassou(a)) r.push(['faltou', 'Não compareceu', 'btn alerta']);
  if (aberto && pode('agendar')) r.push(['remarcar', 'Remarcar', 'btn sec'], ['cancelado', 'Cancelar', 'btn sec']);
  if (!aberto && gerencia) r.push(['agendado', 'Reabrir', 'btn sec']);
  return r;
}

async function detalheAgendamento(id, aoMudar) {
  const a = await api('GET', `/api/agendamentos/${id}`);
  const m = abrirModal(`
    <h2>${esc(a.cliente_nome)}</h2>
    <dl class="detalhe">
      <dt>Status</dt><dd>${selo(a.status)} ${seloOrigem(a.origem)}</dd>
      <dt>Quando</dt><dd>${diaSemana(a.data)}, ${dataBR(a.data)} às ${a.hora}</dd>
      <dt>Unidade</dt><dd>${esc(a.loja_nome)}</dd>
      <dt>Telefone</dt><dd>${esc(a.cliente_telefone || '—')}</dd>
      ${a.cliente_email ? `<dt>E-mail</dt><dd>${esc(a.cliente_email)}</dd>` : ''}
      ${a.observacoes ? `<dt>Observações</dt><dd>${esc(a.observacoes)}</dd>` : ''}
      ${a.motivo_cancelamento ? `<dt>Cancelamento</dt><dd>${esc(a.motivo_cancelamento)}</dd>` : ''}
      <dt>Origem</dt><dd>${a.origem === 'crm' ? `CRM${a.id_externo ? ` (id ${esc(a.id_externo)})` : ''}` : `Sistema${a.criado_por_nome ? ` · por ${esc(a.criado_por_nome)}` : ''}`}</dd>
    </dl>
    <div class="acoes">${acoesPara(a).map(([k, n, c]) => `<button class="${c}" data-acao="${k}">${n}</button>`).join('') || '<span class="suave">Nenhuma ação disponível.</span>'}
      ${a.cliente_telefone ? `<button class="btn sec" id="wpp-lembrete">${icone('whatsapp')} WhatsApp</button>` : ''}</div>`);
  if ($('#wpp-lembrete', m)) $('#wpp-lembrete', m).onclick = () => mensagemWhatsapp(a);
  $$('[data-acao]', m).forEach(
    (b) =>
      (b.onclick = async () => {
        const acao = b.dataset.acao;
        if (acao === 'remarcar') return telaRemarcar(a, aoMudar);
        let motivo;
        if (acao === 'cancelado') {
          motivo = window.prompt('Motivo do cancelamento (opcional):', '');
          if (motivo === null) return;
        }
        try {
          await api('PATCH', `/api/agendamentos/${a.id}/status`, { status: acao, motivo });
          avisar('Agendamento atualizado.');
          fecharModal();
          aoMudar && aoMudar();
        } catch (e) {
          avisar(e.message, true);
        }
      })
  );
}

// Seletor de data + horários livres (agendar e remarcar)
function seletorHorario(cont, { lojaId, aoEscolher }) {
  const encaixe = variasUnidades() || estado.usuario.perfil === 'gerente';
  cont.innerHTML = `
    <div class="linha">
      <label>Data<input type="date" id="sh-data" min="${hoje()}" value="${hoje()}"></label>
      ${encaixe ? '<label class="check fixo" style="margin-bottom:22px"><input type="checkbox" id="sh-encaixe"> Encaixe (fora da grade)</label>' : ''}
    </div>
    <div id="sh-lista"></div>`;
  const carregar = async () => {
    aoEscolher(null);
    const data = $('#sh-data', cont).value;
    if (!data) return;
    if ($('#sh-encaixe', cont)?.checked) {
      $('#sh-lista', cont).innerHTML = '<label>Horário do encaixe<input type="time" id="sh-hora" required></label>';
      $('#sh-hora', cont).oninput = (e) => aoEscolher(e.target.value ? { data, hora: e.target.value, encaixe: true } : null);
      return;
    }
    const lista = await api('GET', `/api/horarios?loja_id=${lojaId}&data=${data}`);
    $('#sh-lista', cont).innerHTML = lista.length
      ? `<p class="suave">${diaSemana(data)}, ${dataBR(data)}: escolha um horário</p>
         <div class="horarios">${lista.map((s) => `<button type="button" data-h="${s.hora}">${s.hora}<small>${s.vagas} vaga${s.vagas > 1 ? 's' : ''}</small></button>`).join('')}</div>`
      : vazio('Sem horários livres nesta data.');
    $$('[data-h]', cont).forEach(
      (b) =>
        (b.onclick = () => {
          $$('[data-h]', cont).forEach((x) => x.classList.remove('sel'));
          b.classList.add('sel');
          aoEscolher({ data, hora: b.dataset.h });
        })
    );
  };
  $('#sh-data', cont).onchange = carregar;
  if ($('#sh-encaixe', cont)) $('#sh-encaixe', cont).onchange = carregar;
  carregar();
}

function telaRemarcar(a, aoMudar) {
  const m = abrirModal(`
    <h2>Remarcar</h2>
    <p class="suave">${esc(a.cliente_nome)} · hoje marcado para ${dataBR(a.data)} às ${a.hora}</p>
    <div id="sel"></div>
    <form id="fr"><p class="erro"></p><button class="btn" type="submit" disabled>Confirmar nova data</button></form>`);
  let escolha = null;
  const f = $('#fr', m);
  seletorHorario($('#sel', m), {
    lojaId: a.loja_id,
    aoEscolher: (e) => {
      escolha = e;
      $('button[type=submit]', f).disabled = !e;
    },
  });
  f.onsubmit = (e) => {
    e.preventDefault();
    tentar(f, async () => {
      await api('PUT', `/api/agendamentos/${a.id}/remarcar`, escolha);
      avisar('Agendamento remarcado.');
      fecharModal();
      aoMudar && aoMudar();
    });
  };
}

// ---------- Lista de agendamentos ----------
TELAS.agendamentos = async (el) => {
  const st = (TELAS.agendamentos.st ||= { inicio: somarDias(hoje(), -7), fim: somarDias(hoje(), 30), status: '', origem: '', busca: '' });
  el.innerHTML = `
    <div class="cabeca"><div><h1>Agendamentos</h1><p class="suave">Todos os agendamentos da unidade, do sistema e do CRM.</p></div>
      ${pode('agendar') ? `<a class="btn" href="#/novo">${icone('novo')} Novo agendamento</a>` : ''}</div>
    <div class="barra-filtros">
      <div class="segmentos" id="f-origem">${[['', 'Todos', 'inicio'], ['sistema', 'Sistema', 'agendamentos'], ['crm', 'CRM Datacrazy', 'crm']]
        .map(([k, n, ic]) => `<button data-o="${k}" class="${st.origem === k ? 'ativo' : ''}">${icone(ic)} ${n}</button>`)
        .join('')}</div>
      <label class="pilula periodo">${icone('agendamentos')}<input type="date" id="f-ini" value="${st.inicio}" aria-label="De"><span>–</span><input type="date" id="f-fim" value="${st.fim}" aria-label="Até"></label>
    </div>
    <div class="barra-filtros direita">
      <select id="f-status" class="pilula" aria-label="Status"><option value="">Todos os status</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <label class="busca">${icone('busca')}<input id="f-busca" placeholder="Pesquisar cliente" value="${esc(st.busca)}" aria-label="Pesquisar cliente"></label>
      <button class="btn sec" id="csv">${icone('baixar')} Exportar CSV</button>
    </div>
    <div class="cartao tabela-rolagem" id="lista"></div>`;
  $('#f-status').value = st.status;
  let lista = [];
  const carregar = async () => {
    Object.assign(st, { inicio: $('#f-ini').value, fim: $('#f-fim').value, status: $('#f-status').value, busca: $('#f-busca').value.trim() });
    const q = new URLSearchParams({ data_inicio: st.inicio, data_fim: st.fim });
    if (unidadeAtual()) q.set('loja_id', unidadeAtual());
    for (const k of ['status', 'origem', 'busca']) if (st[k]) q.set(k, st[k]);
    lista = await api('GET', '/api/agendamentos?' + q);
    $('#lista').innerHTML = tabelaAgendamentos(lista, { rapido: true, comData: true }) + (lista.length ? `<p class="suave rodape-tabela">Mostrando ${lista.length} agendamento(s)</p>` : '');
    ligarTabela($('#lista'), lista, carregar);
  };
  let t;
  $('#f-busca').oninput = () => {
    clearTimeout(t);
    t = setTimeout(carregar, 300);
  };
  $$('#f-ini, #f-fim, #f-status').forEach((x) => (x.onchange = carregar));
  $$('#f-origem [data-o]').forEach(
    (b) =>
      (b.onclick = () => {
        st.origem = b.dataset.o;
        $$('#f-origem [data-o]').forEach((x) => x.classList.toggle('ativo', x === b));
        carregar();
      })
  );
  $('#csv').onclick = () => {
    const linhas = [['Data', 'Hora', 'Unidade', 'Cliente', 'Telefone', 'Status', 'Origem', 'Observações']].concat(
      lista.map((a) => [dataBR(a.data), a.hora, a.loja_nome, a.cliente_nome, a.cliente_telefone || '', STATUS[a.status], a.origem === 'crm' ? 'CRM' : 'Sistema', a.observacoes || ''])
    );
    const csv = '﻿' + linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = `agendamentos-${st.inicio}-a-${st.fim}.csv`;
    link.click();
  };
  carregar();
};

// ---------- Novo agendamento ----------
TELAS.novo = (el) => {
  const st = { cliente: null, escolha: null, loja: unidadeAtual() || (estado.lojas.length === 1 ? estado.lojas[0].id : null) };
  el.innerHTML = `
    <div class="cabeca"><div><h1>Novo agendamento</h1><p class="suave">Escolha o cliente, o dia e o horário</p></div></div>
    <div class="cartao" style="max-width:820px">
      ${
        variasUnidades()
          ? `<label>Unidade<select id="n-loja"><option value="">Escolha a unidade</option>${estado.lojas.map((l) => `<option value="${l.id}" ${l.id === st.loja ? 'selected' : ''}>${esc(l.nome)}</option>`).join('')}</select></label>`
          : ''
      }
      <h3 class="passo" style="margin-top:0"><i>1</i> Cliente</h3>
      <label>Buscar cliente já cadastrado (nome ou telefone)<input id="n-busca" placeholder="Digite ao menos 2 letras ou 4 números"></label>
      <div id="n-res"></div>
      <div id="n-cliente"></div>
      <h3 class="passo"><i>2</i> Data e horário</h3>
      <div id="n-horario"></div>
      <form id="n-form">
        <label>Observações (opcional)<textarea name="observacoes" rows="2"></textarea></label>
        <p class="erro"></p>
        <button class="btn" type="submit">Confirmar agendamento</button>
      </form>
    </div>`;

  const formNovoCliente = () => {
    st.cliente = null;
    $('#n-cliente').innerHTML = `<div class="linha">
      <label>Nome do cliente<input id="c-nome" required></label>
      <label>Telefone / WhatsApp<input id="c-tel"></label>
      <label>E-mail<input id="c-email" type="email"></label></div>`;
  };
  const clienteEscolhido = (c) => {
    st.cliente = c;
    $('#n-res').innerHTML = '';
    $('#n-busca').value = '';
    $('#n-cliente').innerHTML = `<div class="cliente-escolhido"><span class="avatar">${esc(iniciais(c.nome))}</span><div style="flex:1"><b>${esc(c.nome)}</b><br><span class="suave">${esc(c.telefone || '')}</span></div><a href="#" id="c-trocar">Trocar</a></div>`;
    $('#c-trocar').onclick = (e) => {
      e.preventDefault();
      formNovoCliente();
    };
  };
  formNovoCliente();

  let t;
  $('#n-busca').oninput = () => {
    clearTimeout(t);
    t = setTimeout(async () => {
      const termo = $('#n-busca').value.trim();
      if (termo.length < 2) return ($('#n-res').innerHTML = '');
      const lista = await api('GET', '/api/clientes?busca=' + encodeURIComponent(termo));
      $('#n-res').innerHTML = lista.length
        ? `<table style="margin-bottom:16px"><tbody>${lista.map((c) => `<tr class="clicavel" data-c="${c.id}"><td><b>${esc(c.nome)}</b></td><td>${esc(c.telefone || '')}</td></tr>`).join('')}</tbody></table>`
        : '<p class="suave">Nenhum cliente encontrado. Preencha os dados abaixo para cadastrar.</p>';
      $$('[data-c]', $('#n-res')).forEach((tr) => (tr.onclick = () => clienteEscolhido(lista.find((c) => c.id === Number(tr.dataset.c)))));
    }, 300);
  };

  const montarHorario = () => {
    st.escolha = null;
    if (!st.loja) return ($('#n-horario').innerHTML = '<p class="suave">Escolha a unidade para ver os horários.</p>');
    seletorHorario($('#n-horario'), { lojaId: st.loja, aoEscolher: (e) => (st.escolha = e) });
  };
  if ($('#n-loja'))
    $('#n-loja').onchange = (e) => {
      st.loja = e.target.value ? Number(e.target.value) : null;
      montarHorario();
    };
  montarHorario();

  const f = $('#n-form');
  f.onsubmit = (e) => {
    e.preventDefault();
    tentar(f, async () => {
      if (!st.loja) throw new Error('Escolha a unidade.');
      if (!st.escolha) throw new Error('Escolha a data e o horário.');
      const corpo = { ...st.escolha, loja_id: st.loja, observacoes: dadosForm(f).observacoes };
      if (st.cliente) corpo.cliente_id = st.cliente.id;
      else {
        const nome = $('#c-nome').value.trim();
        if (!nome) throw new Error('Informe o nome do cliente.');
        corpo.cliente = { nome, telefone: $('#c-tel').value.trim(), email: $('#c-email').value.trim() };
      }
      const ag = await api('POST', '/api/agendamentos', corpo);
      el.innerHTML = `<div class="cartao" style="max-width:560px">
        <div class="confirmado-icone">${icone('ok')}</div>
        <h1>Agendamento confirmado</h1>
        <dl class="detalhe">
          <dt>Cliente</dt><dd>${esc(ag.cliente_nome)}</dd>
          <dt>Quando</dt><dd>${diaSemana(ag.data)}, ${dataBR(ag.data)} às ${ag.hora}</dd>
          <dt>Unidade</dt><dd>${esc(ag.loja_nome)}</dd>
        </dl>
        <div class="acoes"><a class="btn" href="#/inicio">Ir para o início</a><button class="btn sec" id="outro">Novo agendamento</button></div>
      </div>`;
      $('#outro').onclick = () => TELAS.novo(el);
    });
  };
};

// ---------- Relatórios ----------
TELAS.relatorios = async (el) => {
  el.innerHTML = `
    <div class="cabeca"><div><h1>Relatórios</h1><p class="suave">Comparecimento por período, unidade e origem</p></div></div>
    <div class="cartao"><div class="linha">
      <label>De<input type="date" id="ini" value="${somarDias(hoje(), -30)}"></label>
      <label>Até<input type="date" id="fim" value="${hoje()}"></label>
    </div></div>
    <div id="res"></div>`;
  const carregar = async () => {
    const q = new URLSearchParams({ inicio: $('#ini').value, fim: $('#fim').value });
    if (unidadeAtual()) q.set('loja_id', unidadeAtual());
    const r = await api('GET', '/api/relatorios/resumo?' + q);
    const g = r.geral;
    const tabela = (titulo, linhas, nome) => `
      <div class="cartao tabela-rolagem"><h2>${titulo}</h2>${
        linhas.length
          ? `<table><thead><tr><th>${nome}</th><th>Agendados</th><th>Compareceram</th><th>Não compareceram</th><th>Cancelados</th><th>Comparecimento</th></tr></thead><tbody>
            ${linhas.map((l) => `<tr><td>${esc(l.nome)}</td><td>${l.total}</td><td>${l.compareceu}</td><td>${l.faltou}</td><td>${l.cancelado}</td><td><b>${pct(l.compareceu, l.compareceu + l.faltou)}</b></td></tr>`).join('')}</tbody></table>`
          : vazio('Sem dados no período.')
      }</div>`;
    $('#res').innerHTML = `
      <div class="kpis kpis-6">
        ${kpi('Comparecimento', pct(g.compareceu, g.compareceu + g.faltou), 'entre os que tiveram presença marcada', 'relatorios', 'destaque')}
        ${kpi('Agendamentos', g.total, 'no período', 'agendamentos')}
        ${kpi('Compareceram', g.compareceu || 0, 'clientes atendidos', 'ok', 't-ok')}
        ${kpi('Não compareceram', g.faltou || 0, 'oportunidade de remarcar', 'falta', 't-falta')}
        ${kpi('Cancelados', g.cancelado || 0, 'no período', 'novo')}
        ${kpi('Sem registro', (g.agendado || 0) + (g.confirmado || 0), 'falta marcar presença', 'inicio')}
      </div>
      ${!unidadeAtual() ? tabela('Por unidade', r.por_unidade, 'Unidade') : ''}
      ${tabela('Por origem', r.por_origem.map((o) => ({ ...o, nome: o.origem === 'crm' ? 'CRM (Datacrazy)' : 'Sistema' })), 'Origem')}`;
  };
  $$('#ini, #fim').forEach((x) => (x.onchange = carregar));
  carregar();
};

// ---------- Fechamento do dia ----------
// A gerente lança as consultas do dia no modelo da planilha (valor, forma de
// pagamento e nº da OS quando virou venda) e acompanha o relatório.
const reais = (n) => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const numeroBR = (n) => (Number(n) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lerReais = (t) => {
  let v = String(t ?? '').replace(/[R$\s]/g, '');
  if (!v) return 0;
  if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
  return Number(v) || 0;
};
const FORMAS_PADRAO = { cortesia: 'Cortesia', dinheiro: 'Dinheiro', debito: 'Débito máquina clínica', credito: 'Crédito máquina clínica', pix: 'Pix máquina clínica' };

// Mesmo cálculo do servidor, para os totais mudarem enquanto a gerente digita
function totaisDia(itens, meta) {
  const soma = (f) => itens.filter(f).reduce((t, i) => t + (i.valor || 0), 0);
  const t = {
    consultas: itens.length,
    cortesias: itens.filter((i) => i.forma === 'cortesia').length,
    dinheiro: soma((i) => i.forma === 'dinheiro'),
    cartao: soma((i) => ['debito', 'credito', 'pix'].includes(i.forma)),
    vendas: itens.filter((i) => i.os).length,
    valor_vendas: itens.reduce((s, i) => s + (i.valor_venda || 0), 0),
  };
  t.total = t.dinheiro + t.cartao;
  t.nao_vendeu = t.consultas - t.vendas;
  t.conversao = t.consultas ? Math.round((t.vendas / t.consultas) * 1000) / 10 : 0;
  t.meta = meta || null;
  t.faltou_meta = meta ? Math.max(0, meta - t.total) : null;
  return t;
}

TELAS.fechamento = (el, sub) => {
  const relatorio = sub === 'relatorio';
  el.innerHTML = `<div class="cabeca"><div><h1>Fechamento do dia</h1><p class="suave">Consultas, formas de pagamento e vendas de cada unidade</p></div></div>
    <nav class="abas"><a href="#/fechamento" class="${relatorio ? '' : 'ativo'}">Lançar dia</a><a href="#/fechamento/relatorio" class="${relatorio ? 'ativo' : ''}">Relatório</a></nav>
    <div id="fech"></div>`;
  (relatorio ? relatorioFechamento : lancarFechamento)($('#fech'));
};

async function lancarFechamento(el) {
  if (!unidadeAtual()) {
    el.innerHTML = `<div class="cartao">${vazio('Escolha uma unidade no topo da tela para lançar o fechamento. O relatório mostra todas juntas.')}</div>`;
    return;
  }
  const data = estado.fechData && estado.fechData <= hoje() ? estado.fechData : hoje();
  const r = await api('GET', `/api/fechamentos/dia?loja_id=${unidadeAtual()}&data=${data}`);
  const formas = r.formas || FORMAS_PADRAO;
  let itens = r.itens.map((i) => ({ ...i }));
  let compareceram = r.compareceram;
  let alterado = false;
  const meta = r.fechamento ? r.fechamento.meta : r.loja.meta_diaria;

  el.innerHTML = `
    <div class="cartao fech-cabeca">
      <div class="linha">
        <label>Data<input type="date" id="f-data" value="${r.data}" max="${hoje()}"></label>
        <label>Unidade<input value="${esc(r.loja.nome)}" disabled></label>
        <label>Optometrista<input id="f-opto" value="${esc(r.fechamento?.opto || '')}" placeholder="Quem atendeu"></label>
      </div>
      <p class="suave fech-situacao">${
        r.fechamento
          ? `${icone('ok')} Fechamento salvo. Você pode corrigir e salvar de novo.`
          : 'Este dia ainda não foi fechado.'
      }</p>
    </div>
    <div id="f-sugestao"></div>
    <div class="cartao">
      <div class="cabeca-cartao"><h2>Consultas</h2><span class="suave">Cortesia não tem valor. Preencha o nº da OS quando a consulta virou venda.</span></div>
      <div class="fech-grade fech-titulos" aria-hidden="true"><span>#</span><span>Nome</span><span>Valor</span><span>Forma de pagamento</span><span>Nº da OS</span><span>Valor da venda</span><span></span></div>
      <div id="f-linhas"></div>
      <button class="btn sec" id="f-mais" type="button">+ Adicionar consulta</button>
    </div>
    <div class="cartao">
      <h2>Totais do dia</h2>
      <div id="f-totais"></div>
      <label>Observações<textarea id="f-obs" rows="2" placeholder="Opcional">${esc(r.fechamento?.observacoes || '')}</textarea></label>
      <p class="erro" id="f-erro"></p>
      <div class="acoes-fech"><button class="btn" id="f-salvar" type="button">${icone('ok')} Salvar fechamento</button></div>
    </div>`;

  const linha = (i, n) => `
    <div class="fech-grade fech-linha" data-i="${n}">
      <span class="fech-n">${n + 1}</span>
      <label><span class="rotulo-cel">Nome</span><input data-c="nome" value="${esc(i.nome || '')}" placeholder="Nome do cliente"></label>
      <label><span class="rotulo-cel">Valor</span><input data-c="valor" inputmode="decimal" value="${i.forma === 'cortesia' ? '' : i.valor ? numeroBR(i.valor) : ''}" ${i.forma === 'cortesia' ? 'disabled placeholder="—"' : 'placeholder="0,00"'}></label>
      <label><span class="rotulo-cel">Forma</span><select data-c="forma"><option value="">Escolha</option>${Object.entries(formas)
        .map(([k, v]) => `<option value="${k}" ${i.forma === k ? 'selected' : ''}>${v}</option>`)
        .join('')}</select></label>
      <label><span class="rotulo-cel">Nº da OS</span><input data-c="os" value="${esc(i.os || '')}" placeholder="Se vendeu"></label>
      <label><span class="rotulo-cel">Valor da venda</span><input data-c="valor_venda" inputmode="decimal" value="${i.valor_venda ? numeroBR(i.valor_venda) : ''}" placeholder="Opcional"></label>
      <button class="btn-icone" data-remover type="button" title="Remover linha" aria-label="Remover linha ${n + 1}">${icone('lixeira')}</button>
    </div>`;

  const totais = () => {
    const t = totaisDia(itens, meta);
    $('#f-totais', el).innerHTML = `
      <div class="fech-totais">
        <div><span>Consultas</span><b>${t.consultas}</b></div>
        <div><span>Cortesias</span><b>${t.cortesias}</b></div>
        <div><span>Pagamento em dinheiro</span><b>${reais(t.dinheiro)}</b></div>
        <div><span>Pagamento em cartão / Pix máquina</span><b>${reais(t.cartao)}</b></div>
        <div class="forte"><span>Total das consultas</span><b>${reais(t.total)}</b></div>
        <div class="${t.meta ? (t.faltou_meta ? 'alerta' : 'bom') : ''}"><span>Faltou para a meta</span><b>${t.meta ? reais(t.faltou_meta) : '<small class="suave">sem meta</small>'}</b>${t.meta ? `<small>meta ${reais(t.meta)}</small>` : ''}</div>
        <div class="bom"><span>Venderam (com OS)</span><b>${t.vendas}</b><small>${t.conversao}% das consultas</small></div>
        <div class="alerta"><span>Não venderam</span><b>${t.nao_vendeu}</b></div>
        <div><span>Valor vendido</span><b>${reais(t.valor_vendas)}</b></div>
        <div><span>Faltaram ao exame</span><b>${r.faltaram}</b><small>pela agenda do dia</small></div>
        ${r.loja.chave_pix ? `<div><span>Chave Pix</span><b class="pix">${esc(r.loja.chave_pix)}</b></div>` : ''}
      </div>`;
  };
  const sugestao = () => {
    $('#f-sugestao', el).innerHTML = compareceram.length
      ? `<div class="cartao fech-sugestao"><div><b>${compareceram.length} cliente(s) marcados como "compareceu"</b> na agenda ainda não estão no fechamento.
          <div class="chips">${compareceram.map((a) => `<span class="pilula">${esc(a.hora)} · ${esc(a.nome)}</span>`).join('')}</div></div>
          <button class="btn sec" id="f-puxar" type="button">+ Adicionar todos</button></div>`
      : '';
    const b = $('#f-puxar', el);
    if (b)
      b.onclick = () => {
        itens.push(...compareceram.map((a) => ({ nome: a.nome, valor: 0, forma: '', os: '', agendamento_id: a.id })));
        compareceram = [];
        alterado = true;
        desenhar();
      };
  };
  const desenhar = () => {
    $('#f-linhas', el).innerHTML = itens.length ? itens.map(linha).join('') : '<p class="suave fech-vazio">Nenhuma consulta lançada ainda.</p>';
    sugestao();
    totais();
  };
  // Último valor cobrado, sugerido ao escolher uma forma paga
  const ultimoValor = () => [...itens].reverse().find((i) => i.forma !== 'cortesia' && i.valor)?.valor || 0;

  $('#f-linhas', el).addEventListener('input', (e) => {
    const c = e.target.dataset.c;
    const n = Number(e.target.closest('[data-i]')?.dataset.i);
    if (!c || Number.isNaN(n)) return;
    const it = itens[n];
    alterado = true;
    if (c === 'valor' || c === 'valor_venda') it[c] = lerReais(e.target.value);
    else if (c === 'forma') {
      it.forma = e.target.value;
      const v = $('[data-c=valor]', e.target.closest('[data-i]'));
      if (it.forma === 'cortesia') {
        it.valor = 0;
        v.value = '';
        v.disabled = true;
        v.placeholder = '—';
      } else {
        v.disabled = false;
        v.placeholder = '0,00';
        if (!it.valor && it.forma) {
          it.valor = ultimoValor();
          v.value = it.valor ? numeroBR(it.valor) : '';
        }
      }
    } else it[c] = e.target.value;
    totais();
  });
  $('#f-linhas', el).addEventListener('click', (e) => {
    const b = e.target.closest('[data-remover]');
    if (!b) return;
    const n = Number(b.closest('[data-i]').dataset.i);
    const [saiu] = itens.splice(n, 1);
    // Quem veio da agenda volta para a sugestão
    const a = r.compareceram.find((x) => x.id === saiu.agendamento_id);
    if (a && !compareceram.includes(a)) compareceram.push(a);
    alterado = true;
    desenhar();
  });
  $('#f-mais', el).onclick = () => {
    itens.push({ nome: '', valor: 0, forma: '', os: '' });
    alterado = true;
    desenhar();
    $$('.fech-linha [data-c=nome]', el).pop()?.focus();
  };
  $('#f-data', el).onchange = (e) => {
    if (alterado && !confirm('Há alterações não salvas neste dia. Trocar de data mesmo assim?')) {
      e.target.value = r.data;
      return;
    }
    estado.fechData = e.target.value;
    lancarFechamento(el);
  };
  $('#f-opto', el).oninput = $('#f-obs', el).oninput = () => (alterado = true);
  $('#f-salvar', el).onclick = async () => {
    const botao = $('#f-salvar', el);
    const erro = $('#f-erro', el);
    erro.textContent = '';
    botao.classList.add('carregando');
    try {
      const salvo = await api('PUT', '/api/fechamentos/dia', {
        loja_id: r.loja.id,
        data: r.data,
        opto: $('#f-opto', el).value,
        observacoes: $('#f-obs', el).value,
        itens: itens.filter((i) => i.nome || i.forma || i.valor || i.os).map(({ nome, valor, forma, os, valor_venda, agendamento_id }) => ({ nome, valor, forma, os, valor_venda, agendamento_id })),
      });
      alterado = false;
      avisar(`Fechamento de ${dataBR(r.data)} salvo: ${salvo.totais.consultas} consulta(s), ${reais(salvo.totais.total)}.`);
      lancarFechamento(el);
    } catch (e) {
      erro.textContent = e.message;
      erro.classList.remove('tremer');
      void erro.offsetWidth;
      erro.classList.add('tremer');
    } finally {
      botao.classList.remove('carregando');
    }
  };
  desenhar();
}

async function relatorioFechamento(el) {
  el.innerHTML = `
    <div class="cartao"><div class="linha">
      <label>De<input type="date" id="r-ini" value="${somarDias(hoje(), -30)}"></label>
      <label>Até<input type="date" id="r-fim" value="${hoje()}"></label>
    </div></div>
    <div id="r-res"></div>`;
  const csv = (nome, linhas) => {
    const texto = '﻿' + linhas.map((l) => l.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
    link.download = nome;
    link.click();
  };
  const carregar = async () => {
    const q = new URLSearchParams({ inicio: $('#r-ini').value, fim: $('#r-fim').value });
    if (unidadeAtual()) q.set('loja_id', unidadeAtual());
    const r = await api('GET', '/api/fechamentos/relatorio?' + q);
    const g = r.geral;
    const tabela = (titulo, linhas, nome) => `
      <div class="cartao tabela-rolagem"><h2>${titulo}</h2>${
        linhas.length
          ? `<table><thead><tr><th>${nome}</th><th>Dias</th><th>Consultas</th><th>Cortesias</th><th>Total consultas</th><th>Venderam</th><th>Não venderam</th><th>Conversão</th><th>Valor vendido</th></tr></thead><tbody>
            ${linhas
              .map(
                (l) => `<tr><td><b>${esc(l.chave)}</b></td><td>${l.dias}</td><td>${l.consultas}</td><td>${l.cortesias}</td><td>${reais(l.total)}</td>
                <td>${l.vendas}</td><td>${l.nao_vendeu}</td><td><b>${l.conversao}%</b></td><td>${reais(l.valor_vendas)}</td></tr>`
              )
              .join('')}</tbody></table>`
          : vazio('Nenhum fechamento no período.')
      }</div>`;
    $('#r-res').innerHTML = `
      <div class="kpis kpis-6">
        ${kpi('Total das consultas', reais(g.total), `${reais(g.dinheiro)} em dinheiro · ${reais(g.cartao)} na máquina`, 'fechamento', 'destaque')}
        ${kpi('Consultas', g.consultas, `${g.cortesias} cortesia(s) · ${g.dias} dia(s) fechados`, 'agendamentos')}
        ${kpi('Venderam', g.vendas, `${g.conversao}% das consultas viraram OS`, 'ok', 't-ok')}
        ${kpi('Não venderam', g.nao_vendeu, 'consultas sem OS', 'falta', 't-falta')}
        ${kpi('Valor vendido', reais(g.valor_vendas), 'soma das OS informadas', 'relatorios')}
        ${kpi('Faltou para a meta', g.meta ? reais(g.faltou_meta) : '—', g.meta ? `meta do período ${reais(g.meta)}` : 'defina a meta em Configurações › Unidades', 'inicio')}
      </div>
      <div class="cartao tabela-rolagem">
        <div class="cabeca-cartao"><h2>Dias fechados</h2>
          <div class="acoes-fech"><button class="btn sec peq" id="r-csv-dias">${icone('baixar')} Exportar resumo</button><button class="btn sec peq" id="r-csv-itens">${icone('baixar')} Exportar consultas</button></div></div>
        ${
          r.dias.length
            ? `<table class="cartoes"><thead><tr><th>Data</th>${unidadeAtual() ? '' : '<th>Unidade</th>'}<th>Optometrista</th><th>Consultas</th><th>Cortesias</th><th>Total</th><th>Venderam</th><th>Faltou p/ meta</th></tr></thead><tbody>
              ${r.dias
                .map(
                  (d) => `<tr class="clicavel" data-dia="${d.data}" data-loja="${d.loja_id}"><td class="c-hora" data-label="Data"><b>${dataBR(d.data)}</b></td>
                  ${unidadeAtual() ? '' : `<td class="c-nome" data-label="Unidade">${esc(d.loja_nome)}</td>`}
                  <td data-label="Optometrista">${esc(d.opto || '—')}</td><td data-label="Consultas">${d.consultas}</td><td data-label="Cortesias">${d.cortesias}</td>
                  <td data-label="Total"><b>${reais(d.total)}</b></td><td data-label="Venderam">${d.vendas} (${d.conversao}%)</td><td data-label="Faltou p/ meta">${d.meta ? reais(d.faltou_meta) : '—'}</td></tr>`
                )
                .join('')}</tbody></table>`
            : vazio('Nenhum fechamento no período.')
        }
      </div>
      ${unidadeAtual() ? '' : tabela('Por unidade', r.por_unidade, 'Unidade')}
      ${tabela('Por optometrista', r.por_opto, 'Optometrista')}
      <div class="cartao tabela-rolagem"><h2>Por forma de pagamento</h2>
        <table><thead><tr><th>Forma</th><th>Consultas</th><th>Valor</th></tr></thead><tbody>
        ${r.por_forma.map((f) => `<tr><td>${esc(f.rotulo)}</td><td>${f.consultas}</td><td>${reais(f.valor)}</td></tr>`).join('')}</tbody></table></div>`;
    $$('tr[data-dia]').forEach(
      (tr) =>
        (tr.onclick = () => {
          estado.fechData = tr.dataset.dia;
          if (variasUnidades()) {
            estado.unidade = Number(tr.dataset.loja);
            guardar('unidade', tr.dataset.loja);
          }
          location.hash = '#/fechamento';
        })
    );
    const periodo = `${r.inicio}-a-${r.fim}`;
    $('#r-csv-dias').onclick = () =>
      csv(`fechamentos-${periodo}.csv`, [
        ['Data', 'Unidade', 'Optometrista', 'Consultas', 'Cortesias', 'Dinheiro', 'Cartão/Pix máquina', 'Total', 'Venderam', 'Não venderam', 'Conversão %', 'Valor vendido', 'Meta', 'Faltou p/ meta'],
        ...r.dias.map((d) => [dataBR(d.data), d.loja_nome, d.opto, d.consultas, d.cortesias, numeroBR(d.dinheiro), numeroBR(d.cartao), numeroBR(d.total), d.vendas, d.nao_vendeu, d.conversao, numeroBR(d.valor_vendas), d.meta ? numeroBR(d.meta) : '', d.meta ? numeroBR(d.faltou_meta) : '']),
      ]);
    $('#r-csv-itens').onclick = () =>
      csv(`consultas-${periodo}.csv`, [
        ['Data', 'Unidade', 'Optometrista', 'Item', 'Nome', 'Valor', 'Forma de pagamento', 'Nº da OS', 'Valor da venda'],
        ...r.itens.map((i) => [dataBR(i.data), i.loja_nome, i.opto, i.ordem, i.nome, numeroBR(i.valor), i.forma_rotulo, i.os, i.valor_venda ? numeroBR(i.valor_venda) : '']),
      ]);
  };
  $$('#r-ini, #r-fim').forEach((x) => (x.onchange = carregar));
  carregar();
}

// ---------- Configurações ----------
const ABAS = [
  ['unidades', 'Unidades', () => pode('unidades')],
  ['usuarios', 'Usuários', () => pode('usuarios')],
  ['horarios', 'Horários', () => pode('horarios')],
  ['integracao', 'Integrações', () => pode('integracao')],
  ['logs', 'Logs', () => pode('logs')],
];
const CONFIG = {};

TELAS.configuracoes = (el, sub) => {
  const abas = ABAS.filter(([, , ok]) => ok());
  const atual = abas.some(([id]) => id === sub) ? sub : abas[0][0];
  el.innerHTML = `<div class="cabeca"><div><h1>Configurações</h1><p class="suave">Unidades, acessos, horários e integração</p></div></div>
    <nav class="abas">${abas.map(([id, nome]) => `<a href="#/configuracoes/${id}" class="${id === atual ? 'ativo' : ''}">${nome}</a>`).join('')}</nav>
    <div id="aba"></div>`;
  CONFIG[atual]($('#aba'));
};

// Unidades
CONFIG.unidades = async (el) => {
  const lojas = await api('GET', '/api/lojas?todas=1');
  el.innerHTML = `
    <div class="cartao tabela-rolagem">
      <div class="cabeca"><p class="suave" style="margin:0">Cada unidade tem o seu próprio acesso e só enxerga os próprios agendamentos.</p><button class="btn" id="nova">+ Nova unidade</button></div>
      ${
        lojas.length
          ? `<table><thead><tr><th>Unidade</th><th class="esconder-celular">Endereço</th><th>Atendimento</th><th>Situação</th></tr></thead>
        <tbody>${lojas
          .map(
            (l) => `<tr class="clicavel ${l.ativa ? '' : 'inativo'}" data-id="${l.id}"><td><b>${esc(l.nome)}</b><br><span class="suave">${esc(l.telefone || '')}</span></td>
            <td class="esconder-celular">${esc(l.endereco || '')}<br><span class="suave">${esc(l.cidade || '')}</span></td>
            <td>${l.duracao_consulta} min · ${l.vagas_por_horario} vaga(s) por horário</td><td>${l.ativa ? 'Ativa' : 'Inativa'}</td></tr>`
          )
          .join('')}</tbody></table>`
          : vazio('Nenhuma unidade cadastrada.')
      }
    </div>`;
  const recarregar = async () => {
    estado.lojas = await api('GET', '/api/lojas');
    renderizar();
  };
  $('#nova', el).onclick = () => formUnidade({}, recarregar);
  $$('tr[data-id]', el).forEach((tr) => (tr.onclick = () => formUnidade(lojas.find((l) => l.id === Number(tr.dataset.id)), recarregar)));
};

function formUnidade(l, aoSalvar) {
  const nova = !l.id;
  const m = abrirModal(`
    <h2>${nova ? 'Nova unidade' : 'Editar unidade'}</h2>
    <form id="fl">
      <label>Nome<input name="nome" required value="${esc(l.nome || '')}" placeholder="Ex.: Óticas Diniz Aventureiro"></label>
      <label>Endereço<input name="endereco" value="${esc(l.endereco || '')}"></label>
      <div class="linha"><label>Cidade<input name="cidade" value="${esc(l.cidade || '')}"></label><label>Telefone<input name="telefone" value="${esc(l.telefone || '')}"></label></div>
      <div class="linha">
        <label>Meta diária de consultas (R$)<input name="meta_diaria" inputmode="decimal" value="${l.meta_diaria ? numeroBR(l.meta_diaria) : ''}" placeholder="Ex.: 1.000,00"></label>
        <label>Chave Pix da unidade<input name="chave_pix" value="${esc(l.chave_pix || '')}"></label>
      </div>
      <div class="linha">
        <label>Abre às<input name="hora_abertura" type="time" required value="${l.hora_abertura || '09:00'}"></label>
        <label>Fecha às<input name="hora_fechamento" type="time" required value="${l.hora_fechamento || '18:00'}"></label>
        <label>Duração (min)<input name="duracao_consulta" type="number" min="5" max="240" step="5" required value="${l.duracao_consulta || 30}"></label>
        <label>Vagas por horário<input name="vagas_por_horario" type="number" min="1" max="50" required value="${l.vagas_por_horario || 1}"></label>
      </div>
      ${
        nova
          ? `<h3>Acesso da unidade</h3>
            <p class="suave">Obrigatório. É com este e-mail e senha que a unidade entra no sistema.</p>
            <div class="linha">
              <label>E-mail de acesso<input name="acesso_email" type="email" required autocomplete="off"></label>
              <label>Senha (mín. 8)<input name="acesso_senha" type="password" minlength="8" required autocomplete="new-password"></label>
            </div>
            <label class="check"><input type="checkbox" name="acesso_pode_agendar"> Liberar criação de agendamentos para este acesso</label>`
          : `<label class="check"><input type="checkbox" name="ativa" ${l.ativa === 0 ? '' : 'checked'}> Unidade ativa</label>
             <p class="suave">Os horários de cada dia da semana e os feriados ficam na aba Horários.</p>`
      }
      <p class="erro"></p>
      <button class="btn" type="submit">Salvar dados da unidade</button>
    </form>
    ${nova ? '' : `<section class="equipe-unidade"><div class="cabeca-cartao"><h3>Equipe da unidade</h3><button class="btn sec peq" id="eq-novo" type="button">+ Adicionar pessoa</button></div>
      <p class="suave">Gerente, recepção e o acesso da unidade. Toque em alguém para mudar nome, e-mail, senha, perfil ou passar para outra unidade.</p>
      <div id="eq-lista"><div class="esqueleto"></div></div></section>`}`);
  const f = $('#fl', m);
  if (!nova) equipeDaUnidade(l, $('#eq-lista', m), aoSalvar);
  f.onsubmit = (e) => {
    e.preventDefault();
    tentar(f, async () => {
      const d = dadosForm(f);
      d.duracao_consulta = Number(d.duracao_consulta);
      d.vagas_por_horario = Number(d.vagas_por_horario);
      if (nova) d.acesso_pode_agendar = !!$('[name=acesso_pode_agendar]', f).checked;
      else d.ativa = $('[name=ativa]', f).checked;
      await api(nova ? 'POST' : 'PUT', nova ? '/api/lojas' : `/api/lojas/${l.id}`, d);
      avisar('Unidade salva.');
      fecharModal();
      aoSalvar();
    });
  };
}

// Pessoas ligadas à unidade, editáveis sem sair da unidade
async function equipeDaUnidade(l, el, aoSalvar) {
  const voltar = async () => formUnidade((await api('GET', '/api/lojas?todas=1')).find((x) => x.id === l.id) || l, aoSalvar);
  $('#eq-novo').onclick = () => formUsuario({ perfil: 'atendente', loja_id: l.id, ativo: 1 }, voltar, voltar);
  let lista;
  try {
    lista = await api('GET', `/api/usuarios?loja_id=${l.id}`);
  } catch (e) {
    el.innerHTML = `<p class="erro">${esc(e.message)}</p>`;
    return;
  }
  el.innerHTML = lista.length
    ? `<ul class="lista-equipe">${lista
        .map(
          (u) => `<li class="${u.editavel ? 'clicavel' : ''} ${u.ativo ? '' : 'inativo'}" data-u="${u.id}">
            <span class="avatar">${esc(iniciais(u.nome))}</span>
            <div><b>${esc(u.nome)}</b><small>${esc(u.email)}</small><small class="perfil-cel">${esc(u.perfil_rotulo)}</small></div>
            <span class="selo">${esc(u.perfil_rotulo)}</span>
            <small class="suave">${u.ativo ? (u.pode_agendar ? 'Pode agendar' : 'Só acompanha') : 'Inativo'}</small>
            ${u.editavel ? `<span class="btn-icone" aria-hidden="true">${icone('proximo')}</span>` : ''}
          </li>`
        )
        .join('')}</ul>`
    : vazio('Ninguém ligado a esta unidade ainda.');
  $$('li.clicavel[data-u]', el).forEach((li) => (li.onclick = () => formUsuario(lista.find((u) => u.id === Number(li.dataset.u)), voltar, voltar)));
}

// Usuários
const ROTULOS = { admin: 'Administrador', supervisor: 'Supervisor', gerente: 'Gerente da unidade', atendente: 'Recepção' };
const perfisPermitidos = () =>
  estado.usuario.principal
    ? ['admin', 'supervisor', 'gerente', 'atendente']
    : ehAdmin()
      ? ['supervisor', 'gerente', 'atendente']
      : estado.usuario.perfil === 'supervisor'
        ? ['gerente', 'atendente']
        : ['atendente'];

CONFIG.usuarios = async (el) => {
  const q = unidadeAtual() && variasUnidades() ? `?loja_id=${unidadeAtual()}` : '';
  const lista = await api('GET', '/api/usuarios' + q);
  el.innerHTML = `
    <div class="cartao tabela-rolagem">
      <div class="cabeca"><p class="suave" style="margin:0">${ehAdmin() ? 'Defina quem é administrador, supervisor, gerente ou recepção, e quem pode criar agendamentos.' : variasUnidades() ? 'Gerentes e recepção das suas unidades.' : 'Responsáveis pela sua unidade.'}</p>
        <button class="btn" id="novo">+ Novo usuário</button></div>
      <table><thead><tr><th>Nome</th><th class="esconder-celular">E-mail</th><th>Perfil</th><th>Unidade</th><th>Pode agendar</th><th>Situação</th></tr></thead>
      <tbody>${lista
        .map(
          (u) => `<tr class="${u.editavel ? 'clicavel' : ''} ${u.ativo ? '' : 'inativo'}" data-id="${u.id}"><td><b>${esc(u.nome)}</b></td>
          <td class="esconder-celular">${esc(u.email)}</td><td>${esc(u.perfil_rotulo)}</td><td>${u.perfil === 'supervisor' ? esc((u.lojas || []).map(nomeLoja).join(', ')) : u.loja_id ? esc(nomeLoja(u.loja_id)) : 'Todas'}</td>
          <td>${ehAdmin() && u.editavel && u.perfil !== 'admin' ? `<label class="check" style="margin:0"><input type="checkbox" data-pode="${u.id}" ${u.pode_agendar ? 'checked' : ''}> ${u.pode_agendar ? 'Sim' : 'Não'}</label>` : u.pode_agendar ? 'Sim' : 'Não'}</td>
          <td>${u.ativo ? 'Ativo' : 'Inativo'}</td></tr>`
        )
        .join('')}</tbody></table>
    </div>`;
  const recarregar = () => CONFIG.usuarios(el);
  $('#novo', el).onclick = () => formUsuario({ perfil: 'atendente', loja_id: unidadeAtual() || null }, recarregar);
  $$('tr.clicavel', el).forEach((tr) => (tr.onclick = (e) => !e.target.closest('label') && formUsuario(lista.find((u) => u.id === Number(tr.dataset.id)), recarregar)));
  $$('[data-pode]', el).forEach(
    (c) =>
      (c.onchange = async () => {
        try {
          await api('PUT', `/api/usuarios/${c.dataset.pode}`, { pode_agendar: c.checked });
          avisar(c.checked ? 'Criação de agendamentos liberada.' : 'Criação de agendamentos bloqueada.');
          recarregar();
        } catch (e) {
          avisar(e.message, true);
        }
      })
  );
};

function formUsuario(u, aoSalvar, voltar) {
  const novo = !u.id;
  const perfis = perfisPermitidos();
  const m = abrirModal(`
    ${voltar ? `<button class="btn sec peq voltar" type="button" id="fu-voltar">${icone('anterior')} Voltar para a unidade</button>` : ''}
    <h2>${novo ? 'Novo usuário' : 'Editar ' + esc(u.nome)}</h2>
    <form id="fu">
      <label>Nome<input name="nome" required value="${esc(u.nome || '')}"></label>
      <div class="linha"><label>E-mail<input name="email" type="email" required value="${esc(u.email || '')}"></label>
      <label>Telefone<input name="telefone" value="${esc(u.telefone || '')}"></label></div>
      <div class="linha">
        <label>Perfil<select name="perfil">${perfis.map((p) => `<option value="${p}" ${p === u.perfil ? 'selected' : ''}>${ROTULOS[p]}</option>`).join('')}</select></label>
        ${variasUnidades() ? `<label id="campo-loja">Unidade<select name="loja_id"><option value="">—</option>${estado.lojas.map((l) => `<option value="${l.id}" ${l.id === u.loja_id ? 'selected' : ''}>${esc(l.nome)}</option>`).join('')}</select></label>` : ''}
      </div>
      ${ehAdmin() ? `<fieldset class="unidades-sup" id="campo-lojas"><legend>Unidades que o supervisor acompanha</legend>${estado.lojas
        .map((l) => `<label class="check"><input type="checkbox" data-sup="${l.id}" ${(u.lojas || []).includes(l.id) ? 'checked' : ''}> ${esc(l.nome)}</label>`)
        .join('')}</fieldset>` : ''}
      ${ehAdmin() ? `<label class="check" id="campo-pode"><input type="checkbox" name="pode_agendar" ${u.pode_agendar ? 'checked' : ''}> Pode criar, remarcar e cancelar agendamentos</label>` : ''}
      <label>${novo ? 'Senha inicial (mín. 8)' : 'Nova senha (em branco mantém a atual)'}<input name="senha" type="password" minlength="8" ${novo ? 'required' : ''} autocomplete="new-password"></label>
      ${!novo ? `<label class="check"><input type="checkbox" name="ativo" ${u.ativo ? 'checked' : ''}> Acesso ativo</label>` : ''}
      <p class="erro"></p>
      <button class="btn" type="submit">Salvar</button>
    </form>`);
  const f = $('#fu', m);
  if (voltar) $('#fu-voltar', m).onclick = voltar;
  const ajustar = () => {
    const perfil = $('[name=perfil]', f).value;
    if ($('#campo-loja', f)) $('#campo-loja', f).hidden = perfil === 'admin' || perfil === 'supervisor';
    if ($('#campo-lojas', f)) $('#campo-lojas', f).hidden = perfil !== 'supervisor';
    if ($('#campo-pode', f)) $('#campo-pode', f).hidden = perfil === 'admin';
  };
  $('[name=perfil]', f).onchange = ajustar;
  ajustar();
  f.onsubmit = (e) => {
    e.preventDefault();
    tentar(f, async () => {
      const d = dadosForm(f);
      if (ehAdmin()) d.pode_agendar = !!$('[name=pode_agendar]', f).checked;
      if (d.perfil === 'supervisor') d.lojas = $$('[data-sup]:checked', f).map((c) => Number(c.dataset.sup));
      if (!novo) d.ativo = !!$('[name=ativo]', f).checked;
      if (!d.senha) delete d.senha;
      await api(novo ? 'POST' : 'PUT', novo ? '/api/usuarios' : `/api/usuarios/${u.id}`, d);
      avisar('Usuário salvo.');
      fecharModal();
      aoSalvar();
    });
  };
}

// Horários da unidade e bloqueios
CONFIG.horarios = async (el) => {
  const lojaId = unidadeAtual() || estado.lojas[0]?.id;
  if (!lojaId) return (el.innerHTML = `<div class="cartao">${vazio('Cadastre uma unidade primeiro.')}</div>`);
  const [{ loja, horarios }, bloqueios] = await Promise.all([api('GET', `/api/lojas/${lojaId}/horarios`), api('GET', `/api/bloqueios?loja_id=${lojaId}`)]);
  const doDia = (d) => horarios.find((h) => h.dia_semana === d);
  el.innerHTML = `
    ${variasUnidades() && !unidadeAtual() ? `<p class="suave">Mostrando <b>${esc(loja.nome)}</b>. Escolha outra unidade no topo da página.</p>` : ''}
    <div class="cartao">
      <h2>Horário de atendimento · ${esc(loja.nome)}</h2>
      <form id="fh">
        <table class="semana"><tbody>
          ${DIAS.map((nome, d) => {
            const h = doDia(d);
            return `<tr><td><label class="check" style="margin:0"><input type="checkbox" data-aberto="${d}" ${h ? 'checked' : ''}> ${nome}</label></td>
              <td><input type="time" data-ini="${d}" value="${h?.hora_inicio || loja.hora_abertura}"></td>
              <td><input type="time" data-fim="${d}" value="${h?.hora_fim || loja.hora_fechamento}"></td></tr>`;
          }).join('')}
        </tbody></table>
        <div class="linha" style="margin-top:12px">
          <label>Duração de cada atendimento (min)<input name="duracao_consulta" type="number" min="5" max="240" step="5" value="${loja.duracao_consulta}"></label>
          <label>Vagas por horário<input name="vagas_por_horario" type="number" min="1" max="50" value="${loja.vagas_por_horario}"></label>
          <div class="fixo" style="margin-bottom:12px"><button class="btn" type="submit">Salvar horários</button></div>
        </div>
        <p class="erro"></p>
      </form>
    </div>
    <div class="cartao tabela-rolagem">
      <h2>Feriados e fechamentos</h2>
      ${
        bloqueios.length
          ? `<table><thead><tr><th>Data</th><th>Horário</th><th>Motivo</th><th></th></tr></thead><tbody>
        ${bloqueios.map((b) => `<tr><td>${dataBR(b.data)}</td><td>${b.hora_inicio === '00:00' && b.hora_fim === '23:59' ? 'Dia todo' : `${b.hora_inicio}–${b.hora_fim}`}</td><td>${esc(b.motivo || '')}</td>
          <td><button class="btn sec peq" data-del="${b.id}">Remover</button></td></tr>`).join('')}</tbody></table>`
          : '<p class="suave">Nenhum fechamento futuro.</p>'
      }
      <form id="fb" style="margin-top:12px"><div class="linha">
        <label>Data<input type="date" name="data" min="${hoje()}" required></label>
        <label>Início<input type="time" name="hora_inicio"></label>
        <label>Fim<input type="time" name="hora_fim"></label>
        <label>Motivo<input name="motivo" placeholder="Feriado, inventário…"></label>
        <div class="fixo" style="margin-bottom:12px"><button class="btn" type="submit">Fechar agenda</button></div>
      </div><p class="suave">Deixe início e fim em branco para fechar o dia inteiro.</p><p class="erro"></p></form>
    </div>`;
  const recarregar = () => CONFIG.horarios(el);
  const fh = $('#fh', el);
  fh.onsubmit = (e) => {
    e.preventDefault();
    tentar(fh, async () => {
      const lista = DIAS.map((_, d) => d)
        .filter((d) => $(`[data-aberto="${d}"]`, fh).checked)
        .map((d) => ({ dia_semana: d, hora_inicio: $(`[data-ini="${d}"]`, fh).value, hora_fim: $(`[data-fim="${d}"]`, fh).value }));
      const d = dadosForm(fh);
      await api('PUT', `/api/lojas/${lojaId}/horarios`, { horarios: lista, duracao_consulta: Number(d.duracao_consulta), vagas_por_horario: Number(d.vagas_por_horario) });
      avisar('Horários salvos.');
    });
  };
  const fb = $('#fb', el);
  fb.onsubmit = (e) => {
    e.preventDefault();
    tentar(fb, async () => {
      const d = dadosForm(fb);
      if (!d.hora_inicio) delete d.hora_inicio;
      if (!d.hora_fim) delete d.hora_fim;
      const r = await api('POST', '/api/bloqueios', { ...d, loja_id: lojaId });
      if (r.agendamentos_afetados.length)
        alert(`Atenção: ${r.agendamentos_afetados.length} agendamento(s) nesse período precisam ser remarcados:\n` + r.agendamentos_afetados.map((a) => `${a.hora} - ${a.cliente_nome}`).join('\n'));
      avisar('Agenda fechada nesse período.');
      recarregar();
    });
  };
  $$('[data-del]', el).forEach(
    (b) =>
      (b.onclick = async () => {
        try {
          await api('DELETE', `/api/bloqueios/${b.dataset.del}`, {});
          recarregar();
        } catch (e) {
          avisar(e.message, true);
        }
      })
  );
};

// Integrações (cartões, com detalhes em janela)
CONFIG.integracao = async (el) => {
  const c = await api('GET', '/api/integracao');
  const recebeu = c.eventos.find((e) => e.direcao === 'entrada' && e.sucesso);
  const enviou = c.eventos.find((e) => e.direcao === 'saida');
  const status = (ok, texto) => (ok ? `<span class="ativa">${icone('ok')} Ativa</span>` : `<span class="suave">${texto}</span>`);
  const cartao = (id, logo, nome, ativo, sub, botao) =>
    `<div class="integracao"><span class="logo-int">${logo}</span><div class="info"><b>${nome} ${ativo ? status(true) : ''}</b><small>${sub}</small></div>
      <button class="btn sec peq" data-int="${id}">${icone(botao === 'Conectar' ? 'link' : 'configuracoes')} ${botao}</button></div>`;
  const logoDc = '<span class="logo-dc">DC</span>';
  el.innerHTML = `
    <p class="suave" style="margin-top:0">Conecte o CRM que envia e recebe os agendamentos.</p>
    <h3 class="secao">CRM</h3>
    <div class="integracoes">
      ${cartao('entrada', logoDc, 'Datacrazy · receber agendamentos', !!recebeu, recebeu ? `Último recebido em ${esc(recebeu.criado_em)} (UTC)` : 'Aguardando o primeiro envio do CRM', recebeu ? 'Gerenciar' : 'Conectar')}
      ${cartao('saida', logoDc, 'Datacrazy · enviar presença', !!c.saida_url, c.saida_url ? (enviou ? (enviou.sucesso ? 'Último envio aceito pelo CRM' : 'Último envio falhou') : 'Configurado, nenhum envio ainda') : 'Nenhuma integração', c.saida_url ? 'Gerenciar' : 'Conectar')}
    </div>
    <h3 class="secao">Outras fontes</h3>
    <p class="suave" style="margin:-6px 0 12px;font-size:.85rem">Qualquer sistema que envie um webhook (formulário, site, outro CRM) pode criar agendamentos aqui.</p>
    <div class="integracoes">
      ${cartao('entrada', `<span class="logo-int-icone">${icone('webhook')}</span>`, 'Webhook', false, 'Usa o mesmo endereço de entrada', 'Gerenciar')}
    </div>
    <h3 class="secao">Últimos eventos</h3>
    <div class="cartao tabela-rolagem">
      ${
        c.eventos.length
          ? `<table><thead><tr><th>Quando (UTC)</th><th>Direção</th><th>Evento</th><th>Resultado</th><th class="esconder-celular">Detalhe</th></tr></thead><tbody>
        ${c.eventos.map((e) => `<tr><td>${esc(e.criado_em)}</td><td>${e.direcao === 'entrada' ? 'CRM → sistema' : 'sistema → CRM'}</td><td>${esc(e.evento)}</td>
          <td>${e.sucesso ? '<span class="selo st-compareceu">ok</span>' : '<span class="selo st-faltou">falhou</span>'}</td><td class="esconder-celular suave" style="max-width:380px;word-break:break-word">${esc(e.detalhe)}</td></tr>`).join('')}</tbody></table>`
          : vazio('Nenhum evento ainda.')
      }
    </div>`;
  const recarregar = () => CONFIG.integracao(el);
  const exemplo = JSON.stringify(
    { id: 'id-do-negocio-no-crm', lead: { id: 'id-do-lead', name: 'Nome do cliente', phone: '(47) 99999-0000' }, unidade: 'Aventureiro', data: '30/10/2026', hora: '14:30' },
    null,
    2
  );
  const abrirEntrada = () => {
    const m = abrirModal(`
      <h2>Receber agendamentos do CRM</h2>
      <p class="suave">No Datacrazy, crie uma automação que envie um <b>webhook (POST)</b> para o endereço abaixo quando um agendamento for feito. Se o mesmo negócio for enviado de novo, o agendamento é atualizado, não duplicado. Envie <code>"status": "cancelado"</code> para cancelar.</p>
      <label>Endereço do webhook (mantenha em sigilo)</label>
      <code class="bloco">${esc(c.url_entrada)}</code>
      <div class="acoes" style="margin:12px 0 16px"><button class="btn sec peq" id="copiar">Copiar endereço</button><button class="btn sec peq" id="novo-token">Gerar novo endereço</button></div>
      <details><summary>Exemplo do que enviar</summary><code class="bloco">${esc(exemplo)}</code>
        <p class="suave">A unidade pode ser o nome (ou parte dele) ou o código da unidade. A data aceita 30/10/2026 ou 2026-10-30, e a hora pode vir junto (2026-10-30T14:30). Datas com fuso (…Z) são convertidas para o horário de Brasília.</p></details>
      <details><summary>Respostas e erros</summary>
        <p class="suave">Deu certo: HTTP 201 (criado) ou 200 (atualizado) com <code>"ok": true</code>, o número do agendamento e, se houver, <code>"avisos"</code> (por exemplo, data que já passou).</p>
        <p class="suave">Deu errado: HTTP 4xx com <code>"ok": false</code>, <code>"codigo"</code>, <code>"erro"</code> (o que houve), <code>"campo"</code> e <code>"como_corrigir"</code>. Códigos: TOKEN_AUSENTE, TOKEN_INVALIDO, CORPO_VAZIO, JSON_INVALIDO, DATA_AUSENTE, DATA_INVALIDA, HORA_AUSENTE, HORA_INVALIDA, UNIDADE_AUSENTE, UNIDADE_NAO_ENCONTRADA, UNIDADE_AMBIGUA, CLIENTE_AUSENTE, AGENDAMENTO_NAO_ENCONTRADO.</p>
        <code class="bloco">${esc(JSON.stringify({ ok: false, codigo: 'UNIDADE_NAO_ENCONTRADA', erro: 'Unidade "Norte" não encontrada.', campo: 'unidade', recebido: 'Norte', unidades_disponiveis: estado.lojas.map((l) => l.nome).slice(0, 3), como_corrigir: 'Envie o nome (ou parte dele) ou o código de uma das unidades disponíveis.' }, null, 2))}</code>
        <p class="suave">Todas as chamadas, com o que foi recebido e a resposta, ficam em "Últimos eventos" nesta tela.</p></details>`);
    $('#copiar', m).onclick = async () => {
      try {
        await navigator.clipboard.writeText(c.url_entrada);
        avisar('Endereço copiado.');
      } catch {
        avisar('Selecione e copie o endereço manualmente.', true);
      }
    };
    $('#novo-token', m).onclick = async () => {
      if (!confirm('O endereço atual vai parar de funcionar. Continuar?')) return;
      await api('POST', '/api/integracao/novo-token', {});
      fecharModal();
      recarregar();
    };
  };
  const abrirSaida = () => {
    const m = abrirModal(`
      <h2>Enviar presença ao CRM</h2>
      <p class="suave">A cada agendamento criado, remarcado, cancelado ou com presença marcada aqui, o sistema envia um POST para este endereço (por exemplo, o webhook de entrada de uma automação do Datacrazy).</p>
      <form id="fs">
        <label>URL que recebe os eventos<input name="saida_url" placeholder="https://..." value="${esc(c.saida_url)}"></label>
        <label>Token enviado no cabeçalho X-Webhook-Token (opcional)<input name="saida_token" placeholder="${c.saida_token_definido ? '•••••• (definido; preencha para trocar)' : ''}" autocomplete="off"></label>
        <p class="erro"></p>
        <div class="acoes"><button class="btn" type="submit">Salvar</button><button class="btn sec" type="button" id="testar">Enviar teste</button></div>
      </form>`);
    const fs = $('#fs', m);
    fs.onsubmit = (e) => {
      e.preventDefault();
      tentar(fs, async () => {
        const d = dadosForm(fs);
        if (!d.saida_token) delete d.saida_token;
        await api('PUT', '/api/integracao', d);
        avisar('Integração salva.');
        fecharModal();
        recarregar();
      });
    };
    $('#testar', m).onclick = async () => {
      try {
        const r = await api('POST', '/api/integracao/testar', {});
        avisar(r.enviado ? 'Teste enviado com sucesso.' : `O CRM não aceitou o teste${r.status ? ` (HTTP ${r.status})` : ''}.`, !r.enviado);
        fecharModal();
        recarregar();
      } catch (e) {
        avisar(e.message, true);
      }
    };
  };
  $$('[data-int]', el).forEach((b) => (b.onclick = () => (b.dataset.int === 'saida' ? abrirSaida() : abrirEntrada())));
};

// Logs (somente administrador principal)
CONFIG.logs = async (el) => {
  const lista = await api('GET', '/api/auditoria');
  el.innerHTML = `<div class="cartao tabela-rolagem"><p class="suave">Últimas 500 ações registradas. Visível somente para o administrador principal.</p>
    <table><thead><tr><th>Quando (UTC)</th><th>Usuário</th><th>Ação</th><th>Registro</th><th class="esconder-celular">Detalhes</th></tr></thead><tbody>
    ${lista.map((x) => `<tr><td>${esc(x.criado_em)}</td><td>${esc(x.usuario_nome || (x.acao.endsWith('_crm') ? 'CRM' : '—'))}</td><td>${esc(x.acao)}</td><td>${esc(x.entidade || '')} ${x.entidade_id ?? ''}</td>
      <td class="esconder-celular suave" style="max-width:380px;word-break:break-word">${esc(x.detalhes || '')}</td></tr>`).join('')}
    </tbody></table></div>`;
};

// ---------- Meu perfil ----------
TELAS.perfil = (el) => {
  const u = estado.usuario;
  el.innerHTML = `
    <div class="cabeca"><div><h1>Meu perfil</h1></div></div>
    <div class="cartao" style="max-width:560px">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:20px"><span class="avatar" style="width:48px;height:48px;font-size:1rem">${esc(iniciais(u.nome))}</span><div><b>${esc(u.nome)}</b><p class="suave" style="margin:0">${esc(u.perfil_rotulo)}${estado.loja ? ' · ' + esc(estado.loja.nome) : ''} · ${esc(u.email)}</p></div></div>
      <form id="fp">
        <label>Nome<input name="nome" required value="${esc(u.nome)}"></label>
        <label>Telefone<input name="telefone" value="${esc(u.telefone || '')}"></label>
        <h3>Trocar senha</h3>
        <div class="linha"><label>Senha atual<input type="password" name="senha_atual" autocomplete="current-password"></label>
        <label>Nova senha<input type="password" name="nova_senha" minlength="8" autocomplete="new-password"></label></div>
        <p class="erro"></p>
        <div class="acoes"><button class="btn" type="submit">Salvar</button><button class="btn sec" type="button" data-sair>${icone('sair')} Sair</button></div>
      </form>
    </div>`;
  const f = $('#fp');
  f.onsubmit = (e) => {
    e.preventDefault();
    tentar(f, async () => {
      const r = await api('PUT', '/api/perfil', dadosForm(f));
      estado.usuario = r.usuario;
      avisar('Dados atualizados.');
      renderizar();
    });
  };
};

// ---------- WhatsApp (Evolution API) ----------
const ESTADO_WPP = {
  conectado: ['Conectado', 'st-compareceu'],
  aguardando: ['Aguardando leitura do QR', 'st-confirmado'],
  desconectado: ['Desconectado', 'st-cancelado'],
};
const seloWpp = (e) => `<span class="selo ${ESTADO_WPP[e]?.[1] || ''}">${ESTADO_WPP[e]?.[0] || esc(e)}</span>`;
const foneBR = (n) => {
  const d = String(n || '').replace(/^55/, '');
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : n || '';
};

TELAS.whatsapp = async (el) => {
  const c = await api('GET', '/api/whatsapp');
  const unidade = unidadeAtual();
  const lista = unidade ? c.unidades.filter((x) => x.loja_id === Number(unidade)) : c.unidades;
  el.innerHTML = `
    <div class="cabeca"><div><h1>WhatsApp</h1><p class="suave">Conecte o WhatsApp de cada unidade lendo o QR code e envie mensagens aos clientes pelo sistema.</p></div>
      <button class="btn sec" id="wpp-atualizar">Atualizar</button></div>
    ${
      !c.configurado
        ? `<div class="cartao aviso-cartao"><b>Evolution API ainda não configurada.</b><p class="suave" style="margin:6px 0 0">Defina as variáveis <code>EVOLUTION_API_URL</code> e <code>EVOLUTION_API_KEY</code> na hospedagem e faça um novo deploy.</p></div>`
        : c.erro
          ? `<div class="cartao aviso-cartao ruim"><b>Não foi possível consultar a Evolution API.</b><p class="suave" style="margin:6px 0 0">${esc(c.erro)}</p></div>`
          : ''
    }
    <div class="integracoes wpp-lista">
      ${
        lista
          .map(
            (u) => `<div class="integracao wpp-cartao" data-loja="${u.loja_id}">
          <span class="logo-int">${u.foto ? `<img class="wpp-foto" src="${esc(u.foto)}" alt="" referrerpolicy="no-referrer">` : `<span class="logo-int-icone wpp-icone ${u.estado}">${icone('whatsapp')}</span>`}</span>
          <div class="info"><b>${esc(u.loja_nome)} ${seloWpp(u.estado)}</b>
            <small>${u.estado === 'conectado' ? esc([u.nome_perfil, foneBR(u.numero)].filter(Boolean).join(' · ')) : 'Nenhum WhatsApp conectado'}</small>
            <div class="acoes wpp-acoes">
              ${
                u.estado === 'conectado'
                  ? `<button class="btn peq" data-wpp="enviar">${icone('enviar')} Enviar mensagem</button><button class="btn sec peq" data-wpp="historico">Histórico</button><button class="btn sec peq" data-wpp="desconectar">Desconectar</button>`
                  : `<button class="btn peq" data-wpp="conectar" ${c.configurado ? '' : 'disabled'}>${icone('link')} Conectar com QR code</button>${u.criada ? `<button class="btn sec peq" data-wpp="desconectar">Apagar instância</button>` : ''}<button class="btn sec peq" data-wpp="historico">Histórico</button>`
              }
            </div>
          </div></div>`
          )
          .join('') || vazio('Nenhuma unidade ativa.')
      }
    </div>`;
  const recarregar = () => estado.usuario && location.hash.startsWith('#/whatsapp') && TELAS.whatsapp(el);
  $('#wpp-atualizar', el).onclick = recarregar;
  $$('[data-wpp]', el).forEach(
    (b) =>
      (b.onclick = async () => {
        const u = lista.find((x) => x.loja_id === Number(b.closest('[data-loja]').dataset.loja));
        const acao = b.dataset.wpp;
        if (acao === 'conectar') return conectarWhatsapp(u, recarregar);
        if (acao === 'enviar') return mensagemWhatsapp(null, u);
        if (acao === 'historico') return historicoWhatsapp(u);
        if (acao === 'desconectar') {
          if (!confirm(`Desconectar o WhatsApp da unidade ${u.loja_nome}? Para voltar a enviar será preciso ler o QR code de novo.`)) return;
          b.classList.add('carregando');
          try {
            await api('POST', `/api/whatsapp/${u.loja_id}/desconectar`, {});
            avisar('WhatsApp desconectado.');
            recarregar();
          } catch (e) {
            avisar(e.message, true);
            b.classList.remove('carregando');
          }
        }
      })
  );
};

// Janela com o QR code: renova o código e acompanha a conexão até o celular ler
function conectarWhatsapp(u, aoConectar) {
  const m = abrirModal(`
    <h2>Conectar WhatsApp · ${esc(u.loja_nome)}</h2>
    <ol class="wpp-passos suave">
      <li>Abra o WhatsApp no celular da unidade.</li>
      <li>Toque em <b>Mais opções ⋮</b> ou <b>Configurações</b> e depois em <b>Aparelhos conectados</b>.</li>
      <li>Toque em <b>Conectar um aparelho</b> e aponte a câmera para o código abaixo.</li>
    </ol>
    <div class="wpp-qr" id="wpp-qr"><div class="esqueleto" style="width:240px;height:240px"></div></div>
    <p class="suave wpp-status" id="wpp-status">Gerando o QR code…</p>
    <details><summary>Prefiro conectar com um código (sem câmera)</summary>
      <form id="wpp-par" class="linha" style="align-items:end;margin-top:8px">
        <label>Número do WhatsApp da unidade<input name="numero" placeholder="(47) 99999-0000" required></label>
        <button class="btn sec" type="submit">Gerar código</button>
      </form>
      <p class="erro"></p>
      <p class="suave">No celular, em <b>Conectar um aparelho</b>, toque em <b>Conectar com número de telefone</b> e digite o código.</p>
    </details>`);
  let vivo = true;
  let ultimoQr = 0;
  const parar = () => (vivo = false);
  const aberto = () => vivo && m.isConnected && !$('#modal').hidden && $('#wpp-qr', m);
  const status = (t) => $('#wpp-status', m) && ($('#wpp-status', m).textContent = t);
  const mostrar = (r) => {
    if (r.estado === 'conectado') return concluido();
    if (r.qr) $('#wpp-qr', m).innerHTML = `<img src="${r.qr}" alt="QR code para conectar o WhatsApp" width="260" height="260">`;
    if (r.codigo_pareamento) $('#wpp-qr', m).insertAdjacentHTML('beforeend', `<div class="wpp-codigo">${esc(r.codigo_pareamento.replace(/(.{4})(?=.)/, '$1-'))}</div>`);
    status(r.qr || r.codigo_pareamento ? 'Aguardando a leitura no celular… o código é renovado sozinho.' : 'A Evolution não devolveu o QR code. Tente "Atualizar" em alguns segundos.');
    ultimoQr = Date.now();
  };
  const concluido = () => {
    parar();
    $('#wpp-qr', m).innerHTML = `<div class="wpp-ok">${icone('ok')}</div>`;
    status('WhatsApp conectado! Já dá para enviar mensagens por esta unidade.');
    avisar('WhatsApp conectado.');
    aoConectar && aoConectar();
    setTimeout(() => !$('#modal').hidden && $('#wpp-qr', m) && fecharModal(), 2500);
  };
  const gerar = async (numero) => {
    const r = await api('POST', `/api/whatsapp/${u.loja_id}/conectar`, numero ? { numero } : {});
    if (aberto()) mostrar(r);
  };
  gerar().catch((e) => {
    status(e.message);
    $('#wpp-qr', m).innerHTML = '';
    parar();
  });
  (async function acompanhar() {
    while (true) {
      await new Promise((r) => setTimeout(r, 3000));
      if (!aberto()) return parar();
      try {
        const { estado: e } = await api('GET', `/api/whatsapp/${u.loja_id}/estado`);
        if (!aberto()) return parar();
        if (e === 'conectado') return concluido();
        if (Date.now() - ultimoQr > 35000) await gerar(); // o QR do WhatsApp vale por cerca de 40 s
      } catch {}
    }
  })();
  const fp = $('#wpp-par', m);
  fp.onsubmit = (ev) => {
    ev.preventDefault();
    tentar(fp.parentElement, () => gerar(dadosForm(fp).numero));
  };
}

// Enviar mensagem: avulsa pela unidade, ou lembrete de um agendamento
function mensagemWhatsapp(a, u) {
  const nome = a ? String(a.cliente_nome || '').trim().split(/\s+/)[0] : '';
  const texto = a
    ? `Olá, ${nome}! Aqui é da ${a.loja_nome}. Passando para lembrar do seu exame de vista ${a.data === hoje() ? 'hoje' : `${diaSemana(a.data).toLowerCase()}, ${dataBR(a.data)},`} às ${a.hora}. Podemos confirmar a sua presença?`
    : '';
  const m = abrirModal(`
    <h2>${a ? `WhatsApp para ${esc(a.cliente_nome)}` : `Enviar mensagem · ${esc(u.loja_nome)}`}</h2>
    <p class="suave">Vai pelo WhatsApp conectado da unidade${a ? ` ${esc(a.loja_nome)}` : ''}.</p>
    <form id="fw">
      <label>Número<input name="numero" required value="${esc(a?.cliente_telefone || '')}" placeholder="(47) 99999-0000"></label>
      <label>Mensagem<textarea name="texto" rows="6" required maxlength="4000">${esc(texto)}</textarea></label>
      <p class="erro"></p>
      <div class="acoes"><button class="btn" type="submit">${icone('enviar')} Enviar</button><button class="btn sec" type="button" data-fechar>Cancelar</button></div>
    </form>`);
  const f = $('#fw', m);
  f.onsubmit = (e) => {
    e.preventDefault();
    tentar(f, async () => {
      const d = dadosForm(f);
      const r = a ? await api('POST', `/api/agendamentos/${a.id}/whatsapp`, d) : await api('POST', `/api/whatsapp/${u.loja_id}/enviar`, d);
      avisar(`Mensagem enviada para ${foneBR(r.numero)}.`);
      fecharModal();
    });
  };
}

async function historicoWhatsapp(u) {
  const lista = await api('GET', `/api/whatsapp/${u.loja_id}/mensagens`);
  abrirModal(`
    <h2>Mensagens enviadas · ${esc(u.loja_nome)}</h2>
    ${
      lista.length
        ? `<div class="tabela-rolagem"><table><thead><tr><th>Quando (UTC)</th><th>Para</th><th>Mensagem</th><th>Resultado</th></tr></thead><tbody>
      ${lista.map((x) => `<tr><td>${esc(x.criado_em)}<br><span class="suave">${esc(x.usuario_nome || '')}</span></td><td>${esc(foneBR(x.numero))}</td><td style="max-width:320px;white-space:pre-wrap;word-break:break-word">${esc(x.texto)}</td>
        <td>${x.sucesso ? '<span class="selo st-compareceu">enviada</span>' : `<span class="selo st-faltou" title="${esc(x.detalhe)}">falhou</span>`}</td></tr>`).join('')}</tbody></table></div>`
        : vazio('Nenhuma mensagem enviada por esta unidade ainda.')
    }`);
}

iniciar();
