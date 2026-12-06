const MAPA_ESCAPE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => MAPA_ESCAPE[c]);
}

export const qs = (seletor, raiz = document) => raiz.querySelector(seletor);
export const qsa = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];

// Delegação de eventos; retorna função para remover o ouvinte.
export function on(raiz, evento, seletor, handler) {
  const ouvinte = (e) => {
    const alvo = e.target.closest(seletor);
    if (alvo && raiz.contains(alvo)) handler(e, alvo);
  };
  raiz.addEventListener(evento, ouvinte);
  return () => raiz.removeEventListener(evento, ouvinte);
}

export function normalizar(texto) {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function debounce(fn, ms = 200) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}
