import { esc } from '../core/dom.js';
import * as store from '../core/store.js';
import { rotulo } from '../services/vocabulario.js';
import { estrelas, preco, seloFicticio } from './ui.js';

const ICONES = {
  restaurante: '<path d="M16 6v14a4 4 0 0 0 4 4v18M24 6v14a4 4 0 0 1-4 4M20 6v14M34 6c-4 2-5 8-5 14h5v22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
  praia: '<circle cx="34" cy="14" r="6" fill="currentColor"/><path d="M4 32c5-4 9-4 14 0s9 4 14 0 9-4 12 0M4 40c5-4 9-4 14 0s9 4 14 0 9-4 12 0" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
  cultura: '<path d="M6 16 24 6l18 10M9 16h30M11 20v16M19 20v16M29 20v16M37 20v16M6 40h36" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
  natureza: '<path d="M4 40 17 18l8 12 6-8 13 18z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><circle cx="36" cy="12" r="4" fill="currentColor"/>',
  gastronomia: '<path d="M8 26h32a16 16 0 0 1-32 0zM24 10v8M17 12v6M31 12v6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
  aventura: '<circle cx="24" cy="24" r="17" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="m30 18-4 8-8 4 4-8z" fill="currentColor"/>',
};

export function capa(cor, icone, classe = '') {
  return `<div class="capa ${classe}" style="--cor:${esc(cor)}" aria-hidden="true">
    <svg viewBox="0 0 48 48" width="56" height="56">${ICONES[icone] || ICONES.aventura}</svg>
  </div>`;
}

export function botoesAcao(tipo, id, nome) {
  const fav = store.ehFavorito(tipo, id);
  const cmp = store.naComparacao(tipo, id);
  return `<div class="acoes">
    <button class="btn-acao" type="button" data-acao="favoritar" data-tipo="${tipo}" data-id="${esc(id)}" aria-pressed="${fav}" aria-label="Favoritar ${esc(nome)}">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
      <span>${fav ? 'Favorito' : 'Favoritar'}</span>
    </button>
    <button class="btn-acao" type="button" data-acao="comparar" data-tipo="${tipo}" data-id="${esc(id)}" aria-pressed="${cmp}" aria-label="Comparar ${esc(nome)}">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M8 4v16M16 4v16M4 8h8M12 16h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      <span>${cmp ? 'Comparando' : 'Comparar'}</span>
    </button>
  </div>`;
}

function compat(resultado) {
  if (!resultado || resultado.compatibilidade === null) return '';
  const motivos = resultado.motivoIA ? [resultado.motivoIA] : resultado.motivos;
  return `<div class="compat">
    <span class="compat__pct${resultado.compatibilidade === 100 ? ' compat__pct--total' : ''}">${resultado.compatibilidade}% compatível</span>
    ${resultado.recomendadoPorIA ? '<span class="selo selo--ia">Sugerido pela IA</span>' : ''}
    ${motivos.length ? `<p class="compat__motivos">${motivos.map(esc).join(' · ')}</p>` : ''}
  </div>`;
}

export function cardRestaurante(r, resultado) {
  return `<article class="card">
    <a class="card__link" href="#/restaurantes/${encodeURIComponent(r.id)}">
      ${capa(r.cor, 'restaurante')}
      <div class="card__corpo">
        <div class="card__topo">
          <span class="card__categoria">${esc(rotulo('restaurantes', 'categoria', r.categoria))}</span>
          ${seloFicticio()}
        </div>
        <h3 class="card__titulo">${esc(r.nome)}</h3>
        <p class="card__meta">${estrelas(r.nota)} <span>${r.nota.toFixed(1)} (${r.avaliacoes})</span> ${preco(r.preco)}</p>
        <p class="card__desc">${esc(r.bairro)} · ${esc(r.cidade)}</p>
        ${compat(resultado)}
      </div>
    </a>
    ${botoesAcao('restaurantes', r.id, r.nome)}
  </article>`;
}

export function cardDestino(d, resultado) {
  return `<article class="card">
    <a class="card__link" href="#/viagens/${encodeURIComponent(d.id)}">
      ${capa(d.cor, d.tipos[0])}
      <div class="card__corpo">
        <div class="card__topo">
          <span class="card__categoria">${esc(d.pais)}</span>
          ${seloFicticio('Dados indicativos')}
        </div>
        <h3 class="card__titulo">${esc(d.nome)}</h3>
        <p class="card__meta">${d.tipos.map((t) => `<span class="chip chip--mini">${esc(rotulo('viagens', 'tipo', t))}</span>`).join('')}</p>
        <p class="card__desc">${preco(d.custo, 'Custo')} · ${d.duracaoDias} dias · ${esc(d.melhorEpoca)}</p>
        ${compat(resultado)}
      </div>
    </a>
    ${botoesAcao('destinos', d.id, d.nome)}
  </article>`;
}
