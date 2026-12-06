// Roteamento por hash (#/rota/:param?consulta), compatível com GitHub Pages.
const rotas = [];
let raiz;
let paginaPadrao;
let aoMudar = () => {};

export function registrar(padrao, pagina) {
  rotas.push({ partes: padrao.split('/').filter(Boolean), pagina });
}

export function navegar(caminho) {
  location.hash = caminho.startsWith('#') ? caminho : `#/${caminho.replace(/^\//, '')}`;
}

function resolver() {
  const [caminho, consulta = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const partes = caminho.split('/').filter(Boolean).map((p) => {
    try { return decodeURIComponent(p); } catch { return p; }
  });
  for (const rota of rotas) {
    if (rota.partes.length !== partes.length) continue;
    const params = {};
    const confere = rota.partes.every((p, i) => (p.startsWith(':') ? ((params[p.slice(1)] = partes[i]), true) : p === partes[i]));
    if (confere) return { pagina: rota.pagina, params, consulta: new URLSearchParams(consulta), secao: partes[0] || '' };
  }
  return { pagina: paginaPadrao, params: {}, consulta: new URLSearchParams(consulta), secao: null };
}

async function renderizar() {
  const contexto = resolver();
  const { pagina } = contexto;
  document.title = pagina.titulo ? `${pagina.titulo} · INTENT` : 'INTENT · Transformar intenção em ação';
  aoMudar(contexto);
  raiz.classList.remove('entrada');
  await pagina.renderizar(raiz, contexto);
  void raiz.offsetWidth;
  raiz.classList.add('entrada');
  window.scrollTo(0, 0);
  if (document.activeElement && document.activeElement !== document.body) raiz.focus({ preventScroll: true });
}

export function iniciar(elemento, { naoEncontrada, onMudar } = {}) {
  raiz = elemento;
  paginaPadrao = naoEncontrada;
  if (onMudar) aoMudar = onMudar;
  window.addEventListener('hashchange', renderizar);
  renderizar();
}
