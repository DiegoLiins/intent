// Roteamento por hash (#/rota), compatível com GitHub Pages.
const rotas = new Map();
let raiz;
let paginaPadrao;

export function registrar(caminho, pagina) {
  rotas.set(caminho, pagina);
}

function caminhoAtual() {
  return location.hash.replace(/^#\/?/, '').split('?')[0];
}

async function renderizar() {
  const caminho = caminhoAtual();
  const pagina = rotas.get(caminho) || paginaPadrao;
  document.title = pagina.titulo ? `${pagina.titulo} · INTENT` : 'INTENT';
  document.querySelectorAll('[data-rota]').forEach((link) => {
    if (link.dataset.rota === caminho) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  await pagina.renderizar(raiz);
  raiz.focus({ preventScroll: true });
}

export function iniciar(elemento, naoEncontrada) {
  raiz = elemento;
  paginaPadrao = naoEncontrada;
  window.addEventListener('hashchange', renderizar);
  renderizar();
}
