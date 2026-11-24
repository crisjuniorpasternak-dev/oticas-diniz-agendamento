// Mensageria WhatsApp pela Evolution API (v2).
// Cada unidade tem a sua instância na Evolution ("<prefixo>-unidade-<id>"); a unidade
// conecta o próprio WhatsApp lendo o QR code dentro do sistema.
// A URL e a chave ficam só em variáveis de ambiente:
//   EVOLUTION_API_URL  (ex.: https://evolution-api-production.up.railway.app)
//   EVOLUTION_API_KEY  (a AUTHENTICATION_API_KEY da Evolution)
//   EVOLUTION_PREFIXO  (opcional, padrão "visaomais")

class ErroEvolution extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

const configuracaoEvolution = (env = process.env) => ({
  url: String(env.EVOLUTION_API_URL || '').trim().replace(/\/+$/, ''),
  chave: String(env.EVOLUTION_API_KEY || '').trim(),
  prefixo: String(env.EVOLUTION_PREFIXO || 'visaomais').trim().toLowerCase().replace(/[^a-z0-9-]/g, '') || 'visaomais',
});

const nomeInstancia = (prefixo, lojaId) => `${prefixo}-unidade-${Number(lojaId)}`;

// Número para envio: só dígitos, com 55 quando vier sem o código do país
function numeroWhatsapp(texto) {
  let d = String(texto || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = d.replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return d.length >= 12 && d.length <= 13 ? d : null;
}

// Normaliza o estado da conexão: "open" (conectado), "connecting" (aguardando QR), "close"
const normalizarEstado = (s) => {
  const v = String(s || '').toLowerCase();
  if (v === 'open' || v === 'connected') return 'conectado';
  if (v === 'connecting' || v === 'qrcode') return 'aguardando';
  return 'desconectado';
};

// Lê uma instância vinda do fetchInstances (formato v2 e v1)
function lerInstancia(x) {
  const i = x?.instance && typeof x.instance === 'object' ? x.instance : x || {};
  const jid = i.ownerJid || i.owner || '';
  return {
    nome: i.name || i.instanceName,
    estado: normalizarEstado(i.connectionStatus || i.status || i.state),
    numero: String(jid).split('@')[0].split(':')[0] || null,
    nome_perfil: i.profileName || null,
    foto: i.profilePicUrl || i.profilePictureUrl || null,
  };
}

function criarClienteEvolution({ url, chave, fetchImpl = fetch } = {}) {
  const configurado = !!(url && chave);

  async function chamar(metodo, caminho, corpo) {
    if (!configurado) throw new ErroEvolution(503, 'A Evolution API não está configurada (EVOLUTION_API_URL e EVOLUTION_API_KEY).');
    let r;
    try {
      r = await fetchImpl(url + caminho, {
        method: metodo,
        headers: { apikey: chave, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
        body: corpo ? JSON.stringify(corpo) : undefined,
        signal: AbortSignal.timeout(20000),
      });
    } catch (e) {
      throw new ErroEvolution(502, `Não foi possível falar com a Evolution API (${e.name === 'TimeoutError' ? 'tempo esgotado' : e.message}).`);
    }
    const texto = await r.text().catch(() => '');
    let dados;
    try {
      dados = texto ? JSON.parse(texto) : {};
    } catch {
      dados = { texto };
    }
    if (!r.ok) {
      const msg = dados?.response?.message ?? dados?.message ?? dados?.error ?? texto;
      const detalhe = Array.isArray(msg) ? msg.flat().map((m) => (typeof m === 'string' ? m : JSON.stringify(m))).join('; ') : String(msg || '');
      const e = new ErroEvolution(r.status === 401 || r.status === 403 ? 502 : r.status >= 500 ? 502 : 400, `Evolution API respondeu HTTP ${r.status}${detalhe ? `: ${detalhe.slice(0, 300)}` : ''}`);
      e.statusEvolution = r.status;
      throw e;
    }
    return dados;
  }

  return {
    configurado,
    async listar() {
      const dados = await chamar('GET', '/instance/fetchInstances');
      return (Array.isArray(dados) ? dados : []).map(lerInstancia).filter((i) => i.nome);
    },
    async estado(nome) {
      try {
        const d = await chamar('GET', `/instance/connectionState/${encodeURIComponent(nome)}`);
        return normalizarEstado(d?.instance?.state ?? d?.state);
      } catch (e) {
        if (e.statusEvolution === 404) return 'inexistente';
        throw e;
      }
    },
    criar: (nome) => chamar('POST', '/instance/create', { instanceName: nome, integration: 'WHATSAPP-BAILEYS', qrcode: true }),
    // QR code (imagem base64) e, se pedido com o número, o código de pareamento
    async conectar(nome, numero) {
      const d = await chamar('GET', `/instance/connect/${encodeURIComponent(nome)}${numero ? `?number=${numero}` : ''}`);
      const q = d?.qrcode || d || {};
      const base64 = q.base64 || null;
      return {
        qr: base64 && !base64.startsWith('data:') ? `data:image/png;base64,${base64}` : base64,
        codigo_pareamento: q.pairingCode || null,
        estado: normalizarEstado(d?.instance?.state),
      };
    },
    sair: (nome) => chamar('DELETE', `/instance/logout/${encodeURIComponent(nome)}`),
    excluir: (nome) => chamar('DELETE', `/instance/delete/${encodeURIComponent(nome)}`),
    enviarTexto: (nome, numero, texto) => chamar('POST', `/message/sendText/${encodeURIComponent(nome)}`, { number: numero, text: texto }),
  };
}

module.exports = { ErroEvolution, configuracaoEvolution, criarClienteEvolution, nomeInstancia, numeroWhatsapp, normalizarEstado, lerInstancia };
