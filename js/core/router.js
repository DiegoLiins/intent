const rotas = [];
let raiz;
let limpezaAtual = null;
let aoMudar = () => {};

// padrao: 'restaurantes/:id'
export function registrar(padrao, pagina) {
  const partes = padrao.split('/').filter(Boolean);
  rotas.push({ partes, pagina });
}

function analisar(hash) {
  const semHash = hash.replace(/^#\/?/, '');
  const [caminho, busca = ''] = semHash.split('?');
  const segmentos = caminho.split('/').filter(Boolean).map((s) => {
    try { return decodeURIComponent(s); } catch { return s; }
  });
  return { segmentos, query: new URLSearchParams(busca) };
}

function encontrar(segmentos) {
  for (const rota of rotas) {
    if (rota.partes.length !== segmentos.length) continue;
    const params = {};
    const ok = rota.partes.every((p, i) => {
      if (p.startsWith(':')) { params[p.slice(1)] = segmentos[i]; return true; }
      return p === segmentos[i];
    });
    if (ok) return { pagina: rota.pagina, params };
  }
  return null;
}

let paginaNaoEncontrada;

export function naoEncontrada(pagina) { paginaNaoEncontrada = pagina; }

async function resolver() {
  const { segmentos, query } = analisar(location.hash);
  const achado = encontrar(segmentos) || { pagina: paginaNaoEncontrada, params: {} };
  if (typeof limpezaAtual === 'function') limpezaAtual();
  limpezaAtual = null;
  const { pagina, params } = achado;
  document.title = pagina.titulo ? `${pagina.titulo} · INTENT` : 'INTENT — Transformar intenção em ação';
  aoMudar(segmentos[0] || '');
  raiz.innerHTML = '';
  const contexto = { params, query, raiz };
  const token = Symbol('render');
  resolver.token = token;
  const limpeza = await pagina.montar(raiz, contexto);
  if (resolver.token !== token) {
    if (typeof limpeza === 'function') limpeza();
    return;
  }
  limpezaAtual = limpeza;
  window.scrollTo(0, 0);
  if (!contexto.semFoco) raiz.focus({ preventScroll: true });
}

export function navegar(caminho) {
  const destino = `#/${caminho.replace(/^#?\/?/, '')}`;
  if (location.hash === destino) resolver();
  else location.hash = destino;
}

export function iniciar(elementoRaiz, { onMudar } = {}) {
  raiz = elementoRaiz;
  if (onMudar) aoMudar = onMudar;
  window.addEventListener('hashchange', resolver);
  resolver();
}
