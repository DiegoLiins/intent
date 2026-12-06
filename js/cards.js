// Elementos de exibição de itens: avaliação, preço, botões de favorito/comparação e cartões.
import { esc, icone, seloFicticio } from './ui.js';
import { rotulo } from './labels.js';
import { ehFavorito, naComparacao } from './selections.js';

export const formatarNota = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function avaliacao(nota, total, { completo = false } = {}) {
  const qtd = total.toLocaleString('pt-BR');
  return `<span class="avaliacao">
    <span class="estrelas" style="--nota:${Number(nota)}" aria-hidden="true">★★★★★</span>
    <strong>${formatarNota(nota)}</strong>
    <span class="avaliacao__total">(${qtd}${completo ? ' avaliações demonstrativas' : ''})</span>
    <span class="visualmente-oculto">Avaliação demonstrativa: ${formatarNota(nota)} de 5, ${qtd} avaliações.</span>
  </span>`;
}

export function preco(nivel) {
  return `<span class="preco"><span aria-hidden="true"><b>${'$'.repeat(nivel)}</b>${'$'.repeat(4 - nivel)}</span><span class="visualmente-oculto">Preço: nível ${nivel} de 4</span></span>`;
}

export function textoMetro(m, { curto = false } = {}) {
  if (m.proximidade === 'sem-estacao') return 'Sem estação de metrô próxima';
  return curto ? `${m.estacao} · ${m.distanciaMetros} m` : `${m.estacao} · ${m.distanciaMetros} m (${m.minutosAPe} min a pé)`;
}

export function estadoBotao(botao) {
  const [tipo, id] = (botao.dataset.favorito || botao.dataset.comparar).split(':');
  const nome = botao.dataset.nome;
  if (botao.dataset.favorito) {
    const ativo = ehFavorito(tipo, id);
    botao.setAttribute('aria-pressed', String(ativo));
    botao.setAttribute('aria-label', `${ativo ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}: ${nome}`);
    botao.querySelector('.btn-acao__texto').textContent = ativo ? 'Favorito' : 'Favoritar';
  } else {
    const ativo = naComparacao(tipo, id);
    botao.setAttribute('aria-pressed', String(ativo));
    botao.setAttribute('aria-label', `${ativo ? 'Remover da comparação' : 'Adicionar à comparação'}: ${nome}`);
    botao.querySelector('.btn-acao__texto').textContent = ativo ? 'Comparando' : 'Comparar';
  }
}

const botaoAcao = (atributo, classe, nomeIcone, tipo, item) => {
  const html = `<button type="button" class="btn-acao ${classe}" ${atributo}="${esc(tipo)}:${esc(item.id)}" data-nome="${esc(item.nome)}">${icone(nomeIcone)}<span class="btn-acao__texto"></span></button>`;
  const modelo = document.createElement('template');
  modelo.innerHTML = html;
  estadoBotao(modelo.content.firstElementChild);
  return modelo.innerHTML;
};
export const botaoFavorito = (tipo, item) => botaoAcao('data-favorito', 'btn-favorito', 'coracao', tipo, item);
export const botaoComparar = (tipo, item) => botaoAcao('data-comparar', 'btn-comparar', 'comparar', tipo, item);

export function cartaoRestaurante(r) {
  return `<article class="cartao">
    <img class="cartao__imagem" src="${esc(r.imagem)}" alt="${esc(r.imagemDescricao)}" width="800" height="500" loading="lazy" />
    <div class="cartao__corpo">
      <div class="cartao__topo">
        <span class="cartao__categoria">${esc(rotulo(r.categoria, 'restaurantes', 'categoria'))}</span>
        ${seloFicticio('Fictício')}
      </div>
      <h3 class="cartao__titulo"><a href="#/restaurantes/${encodeURIComponent(r.id)}">${esc(r.nome)}</a></h3>
      <div class="cartao__meta">${avaliacao(r.avaliacao, r.totalAvaliacoes)}<span class="separador" aria-hidden="true">·</span>${preco(r.preco)}</div>
      <p class="cartao__info">${icone('local')}<span>${esc(r.bairro)}, ${esc(r.cidade)}</span></p>
      <p class="cartao__info">${icone('metro')}<span>${esc(textoMetro(r.metro, { curto: true }))}</span></p>
      <p class="cartao__descricao">${esc(r.descricao)}</p>
      <div class="cartao__acoes">${botaoFavorito('restaurantes', r)}${botaoComparar('restaurantes', r)}</div>
    </div>
  </article>`;
}

export const grade = (itens, cartao) => `<div class="grade-cartoes">${itens.map(cartao).join('')}</div>`;
