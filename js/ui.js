// Componentes visuais reutilizáveis (HTML gerado) e utilidades de DOM.
const ESCAPE = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (valor) => String(valor ?? '').replace(/[&<>"']/g, (c) => ESCAPE[c]);

const ICONES = {
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  voltar: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  restaurante: '<path d="M6 3v7a2 2 0 0 0 2 2v9M4 3v5M8 3v5M18 21V3c-2.5 1-4 4-4 8h4"/>',
  viagem: '<path d="M21 3 3 10.5l7 2.5 2.5 7L21 3z"/><path d="m10 13 4-4"/>',
  coracao: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  comparar: '<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/>',
  escrever: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m13 7 4 4"/>',
  faisca: '<path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7z"/>',
  alvo: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>',
  construcao: '<path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-6h6v6"/>',
  alerta: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17.5v.01"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
};

export const icone = (nome) => `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome] || ''}</svg>`;

export function cabecalhoPagina({ rotulo, iconeRotulo, titulo, descricao }) {
  return `<header class="cabecalho-pagina">
    ${rotulo ? `<span class="rotulo">${iconeRotulo ? icone(iconeRotulo) : ''}${esc(rotulo)}</span>` : ''}
    <h1>${esc(titulo)}</h1>
    ${descricao ? `<p>${esc(descricao)}</p>` : ''}
  </header>`;
}

export function botao({ href, rotulo, variante = '', iconeFinal }) {
  const classe = ['btn', variante && `btn--${variante}`].filter(Boolean).join(' ');
  return `<a class="${classe}" href="${esc(href)}">${esc(rotulo)}${iconeFinal ? icone(iconeFinal) : ''}</a>`;
}

export function estado({ iconeNome = 'construcao', titulo, texto, acoes = [], erro = false }) {
  return `<div class="estado${erro ? ' estado--erro' : ''}" ${erro ? 'role="alert"' : ''}>
    <span class="estado__icone">${icone(iconeNome)}</span>
    <h2>${esc(titulo)}</h2>
    ${texto ? `<p>${esc(texto)}</p>` : ''}
    ${acoes.length ? `<div class="estado__acoes">${acoes.map(botao).join('')}</div>` : ''}
  </div>`;
}

export const carregando = (texto = 'Carregando…') =>
  `<div class="estado" role="status" aria-live="polite"><div class="spinner" aria-hidden="true"></div><p>${esc(texto)}</p></div>`;

export const pagina = (classe, html) => `<div class="pagina ${classe}"><div class="container">${html}</div></div>`;

export const seloFicticio = (texto = 'Dados fictícios') => `<span class="selo selo--ficticio">${esc(texto)}</span>`;
