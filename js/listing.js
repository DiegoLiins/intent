// Peças compartilhadas das listagens: campos de filtro e controle de pesquisa, filtros e resultados.
import { atualizarConsulta } from './router.js';
import { debounce, esc, icone } from './ui.js';
import { grade } from './cards.js';

export const opcoes = (pares, atual, todos) =>
  `${todos ? `<option value="">${esc(todos)}</option>` : ''}${pares.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(atual) ? ' selected' : ''}>${esc(t)}</option>`).join('')}`;

export const campoSelect = (nome, rotulo, html) =>
  `<div class="campo"><label for="f-${nome}">${esc(rotulo)}</label><select id="f-${nome}" name="${nome}">${html}</select></div>`;

export const campoBusca = (rotulo, valor, exemplo) => `<div class="campo campo--busca">
    <label for="f-q">${esc(rotulo)}</label>
    <div class="campo__icone">${icone('busca')}<input id="f-q" name="q" type="search" value="${esc(valor)}" placeholder="${esc(exemplo)}" autocomplete="off" maxlength="80" /></div>
  </div>`;

export const areaResultados = () => `<div class="barra-resultados">
    <p class="barra-resultados__total" aria-live="polite"></p>
    <button type="button" class="btn btn--texto" data-limpar-filtros>Limpar filtros</button>
  </div>
  <div data-lista></div>`;

export const lerOpcao = (valor, aceitos) => (aceitos.map(String).includes(valor) ? valor : '');

// f: estado atual (chaves de filtro + ordem). filtros: chaves que contam como filtro ativo.
export function controlarListagem(raiz, { f, filtros, ordemPadrao, itens, filtrar, cartao, singular, plural, textoVazio }) {
  const form = raiz.querySelector('.filtros');
  const lista = raiz.querySelector('[data-lista]');
  const total = raiz.querySelector('.barra-resultados__total');
  const botaoLimpar = raiz.querySelector('[data-limpar-filtros]');

  const desenhar = () => {
    const res = filtrar(itens, f);
    const ativos = filtros.filter((k) => f[k]).length;
    total.textContent = `${res.length} ${res.length === 1 ? singular : plural}${ativos ? ` · ${ativos} ${ativos === 1 ? 'filtro ativo' : 'filtros ativos'}` : ''}`;
    botaoLimpar.hidden = !ativos;
    lista.innerHTML = res.length ? grade(res, cartao) : `<div class="estado"><span class="estado__icone">${icone('busca')}</span><h2>Nenhum ${esc(singular)} encontrado</h2><p>${esc(textoVazio)}</p><div class="estado__acoes"><button type="button" class="btn" data-limpar-filtros>Limpar filtros</button></div></div>`;
    atualizarConsulta({ ...f, ordem: f.ordem === ordemPadrao ? '' : f.ordem });
  };
  const aplicar = () => { new FormData(form).forEach((v, k) => { f[k] = String(v).trim(); }); desenhar(); };
  form.addEventListener('change', aplicar);
  form.addEventListener('input', debounce((e) => { if (e.target.name === 'q') aplicar(); }));
  form.addEventListener('submit', (e) => { e.preventDefault(); aplicar(); });
  form.parentElement.addEventListener('click', (e) => {
    if (!e.target.closest('[data-limpar-filtros]')) return;
    filtros.forEach((k) => { f[k] = ''; const campo = form.elements[k]; if (campo) campo.value = ''; });
    desenhar();
    form.elements.q.focus();
  });
  desenhar();
}
