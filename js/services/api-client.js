export class ErroApi extends Error {
  // tipo: 'rede' | 'timeout' | 'http' | 'formato' | 'cancelado' | 'configuracao'
  constructor(tipo, mensagem, status) {
    super(mensagem);
    this.name = 'ErroApi';
    this.tipo = tipo;
    this.status = status;
  }
}

export function urlValida(url) {
  if (!url) return false;
  try {
    const u = new URL(url);
    const local = ['localhost', '127.0.0.1'].includes(u.hostname);
    if (u.protocol === 'https:') return true;
    return u.protocol === 'http:' && local && location.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function postar(url, corpo, { timeoutMs = 15000, signal } = {}) {
  if (!urlValida(url)) throw new ErroApi('configuracao', 'URL da API ausente ou inválida (é preciso HTTPS).');

  const controlador = new AbortController();
  let estourou = false;
  const timer = setTimeout(() => { estourou = true; controlador.abort(); }, timeoutMs);
  const repassar = () => controlador.abort();
  if (signal) {
    if (signal.aborted) controlador.abort();
    signal.addEventListener('abort', repassar, { once: true });
  }

  try {
    let resposta;
    try {
      resposta = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(corpo),
        signal: controlador.signal,
        credentials: 'omit',
      });
    } catch (erro) {
      if (estourou) throw new ErroApi('timeout', `A IA não respondeu em ${Math.round(timeoutMs / 1000)} s.`);
      if (erro.name === 'AbortError') throw new ErroApi('cancelado', 'Busca cancelada.');
      throw new ErroApi('rede', 'Não foi possível conectar à IA (rede ou CORS).');
    }
    if (!resposta.ok) throw new ErroApi('http', `A IA respondeu com erro HTTP ${resposta.status}.`, resposta.status);
    try {
      return await resposta.json();
    } catch (erro) {
      if (estourou) throw new ErroApi('timeout', `A IA não respondeu em ${Math.round(timeoutMs / 1000)} s.`);
      if (erro.name === 'AbortError') throw new ErroApi('cancelado', 'Busca cancelada.');
      throw new ErroApi('formato', 'A resposta da IA não é um JSON válido.');
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', repassar);
  }
}
