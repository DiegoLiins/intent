import { esc, qs } from '../core/dom.js';
import { precoTexto } from '../services/vocabulario.js';

export function estrelas(nota) {
  const n = Math.max(0, Math.min(5, Number(nota) || 0));
  const pct = (n / 5) * 100;
  return `<span class="estrelas" role="img" aria-label="Nota ${n.toFixed(1)} de 5">
    <span class="estrelas__base" aria-hidden="true">★★★★★</span>
    <span class="estrelas__cheia" style="width:${pct}%" aria-hidden="true">★★★★★</span>
  </span>`;
}

export function preco(n, rotulo = 'Preço') {
  const v = Math.max(1, Math.min(4, Number(n) || 1));
  return `<span class="preco" aria-label="${esc(rotulo)} ${v} de 4"><b>${precoTexto(v)}</b><span aria-hidden="true">${'$'.repeat(4 - v)}</span></span>`;
}

export const seloFicticio = (texto = 'Fictício') => `<span class="selo selo--ficticio" title="Dado de demonstração, não é informação real">${esc(texto)}</span>`;

export function carregando(mensagem = 'Carregando…', { cancelar = false } = {}) {
  return `<div class="estado estado--carregando" role="status">
    <span class="spinner" aria-hidden="true"></span>
    <p>${esc(mensagem)}</p>
    ${cancelar ? '<button class="btn btn--secundario" type="button" data-cancelar>Cancelar</button>' : ''}
  </div>`;
}

export function vazio(titulo, texto = '', acaoHtml = '') {
  return `<div class="estado estado--vazio">
    <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><circle cx="21" cy="21" r="13" fill="none" stroke="currentColor" stroke-width="3"/><path d="M31 31l9 9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>
    <h3>${esc(titulo)}</h3>
    ${texto ? `<p>${esc(texto)}</p>` : ''}
    ${acaoHtml}
  </div>`;
}

export function erro(mensagem, { tentar = true } = {}) {
  return `<div class="estado estado--erro" role="alert">
    <h3>Algo deu errado</h3>
    <p>${esc(mensagem)}</p>
    ${tentar ? '<button class="btn" type="button" data-tentar>Tentar novamente</button>' : ''}
  </div>`;
}

export function select(nome, rotulo, opcoes, valor) {
  return `<label class="campo">
    <span class="campo__rotulo">${esc(rotulo)}</span>
    <select name="${esc(nome)}">
      ${opcoes.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(valor) ? ' selected' : ''}>${esc(l)}</option>`).join('')}
    </select>
  </label>`;
}

export function toast(mensagem) {
  const area = qs('.toasts');
  if (!area) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = mensagem;
  area.append(el);
  setTimeout(() => el.classList.add('saindo'), 2600);
  setTimeout(() => el.remove(), 3000);
}
