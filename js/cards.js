// Elementos de exibição de itens: avaliação, preço, botões de favorito/comparação e cartões.
import { esc, icone, seloFicticio } from './ui.js';
import { rotulo } from './labels.js';
import { ehFavorito, naComparacao, naIdeias } from './selections.js';
import { avaliacao as avaliacaoUsuario, personalizacaoAtiva } from './personalization.js';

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

// Botões de ação: favoritar, comparar e salvar nas ideias de viagem.
const ACOES = {
  favorito: { classe: 'btn-favorito', icone: 'coracao', ativo: ehFavorito, sim: 'Favorito', nao: 'Favoritar', tirar: 'Remover dos favoritos', por: 'Adicionar aos favoritos' },
  comparar: { classe: 'btn-comparar', icone: 'comparar', ativo: naComparacao, sim: 'Comparando', nao: 'Comparar', tirar: 'Remover da comparação', por: 'Adicionar à comparação' },
  gostei: { classe: 'btn-gostei', icone: 'gostei', ativo: (t, id) => avaliacaoUsuario(t, id) === 1, sim: 'Mais assim', nao: 'Mais assim', tirar: 'Remover a marcação “Mais assim”', por: 'Mais opções como', personal: true },
  'nao-gostei': { classe: 'btn-nao-gostei', icone: 'naogostei', ativo: (t, id) => avaliacaoUsuario(t, id) === -1, sim: 'Não me interessa', nao: 'Não me interessa', tirar: 'Remover a marcação “Não me interessa”', por: 'Não me interessa', personal: true },
  ideia: { classe: 'btn-ideia', icone: 'escrever', ativo: (_, id) => naIdeias(id), sim: 'Nas ideias', nao: 'Salvar nas ideias', tirar: 'Remover das ideias de viagem', por: 'Salvar nas ideias de viagem' },
};

export function estadoBotao(botao) {
  const acao = ACOES[botao.dataset.acao];
  if (!acao) return;
  const [tipo, id] = botao.dataset.item.split(':');
  const ativo = acao.ativo(tipo, id);
  botao.setAttribute('aria-pressed', String(ativo));
  botao.setAttribute('aria-label', `${ativo ? acao.tirar : acao.por}: ${botao.dataset.nome}`);
  botao.querySelector('.btn-acao__texto').textContent = ativo ? acao.sim : acao.nao;
}

export function botaoAcao(nomeAcao, tipo, item) {
  const acao = ACOES[nomeAcao];
  if (acao.personal && !personalizacaoAtiva()) return '';
  const modelo = document.createElement('template');
  modelo.innerHTML = `<button type="button" class="btn-acao ${acao.classe}" data-acao="${nomeAcao}" data-item="${esc(tipo)}:${esc(item.id)}" data-nome="${esc(item.nome)}">${icone(acao.icone)}<span class="btn-acao__texto"></span></button>`;
  estadoBotao(modelo.content.firstElementChild);
  return modelo.innerHTML;
}

const MOEDA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const formatarBRL = (v) => MOEDA.format(v);
export const textoOrcamento = (o) => `${formatarBRL(o.minimo)} a ${formatarBRL(o.maximo)}`;
export const textoDuracao = (d) => (d.minDias === d.maxDias ? `${d.minDias} dias` : `${d.minDias} a ${d.maxDias} dias`);

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const NOMES_MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const faixaMeses = (epoca) => `<span class="meses" role="img" aria-label="Melhor época: ${esc(epoca.texto)}">${MESES.map((m, i) => `<span class="${epoca.meses.includes(i + 1) ? 'ativo' : ''}" aria-hidden="true">${m}</span>`).join('')}</span>`;

export const etiquetas = (vals, dominio, campo) => `<ul class="etiquetas">${vals.map((v) => `<li>${esc(rotulo(v, dominio, campo))}</li>`).join('')}</ul>`;

export function cartaoRestaurante(r, extra = '') {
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
      ${extra}
      <p class="cartao__links"><a href="#/restaurantes/${encodeURIComponent(r.id)}/reservar">Reservar mesa (simulado)</a></p>
      <div class="cartao__acoes">${botaoAcao('favorito', 'restaurantes', r)}${botaoAcao('comparar', 'restaurantes', r)}</div>
    </div>
  </article>`;
}

export function cartaoDestino(d, extra = '') {
  const o = d.orcamento;
  return `<article class="cartao cartao--destino">
    <img class="cartao__imagem" src="${esc(d.imagem)}" alt="${esc(d.imagemDescricao)}" width="800" height="500" loading="lazy" />
    <div class="cartao__corpo">
      <div class="cartao__topo">
        <span class="cartao__categoria">${esc(rotulo(d.categoria, 'destinos', 'categoria'))}</span>
        ${seloFicticio('Demonstrativo')}
      </div>
      <h3 class="cartao__titulo"><a href="#/viagens/${encodeURIComponent(d.id)}">${esc(d.nome)}</a></h3>
      <p class="cartao__info">${icone('local')}<span>${esc(d.pais)} · ${esc(rotulo(d.regiao, 'destinos', 'regiao'))}</span></p>
      <p class="cartao__descricao">${esc(d.descricao)}</p>
      <p class="orcamento"><span class="orcamento__nivel">${esc(rotulo(o.nivel, 'destinos', 'orcamento'))}</span><strong>${textoOrcamento(o)}</strong><span class="texto-suave">estimativa por pessoa</span></p>
      ${extra}
      <p class="cartao__links"><a href="#/viagens/${encodeURIComponent(d.id)}/reservar" data-reservar-viagem>Passagens e hotéis (simulado)</a></p>
      <div class="cartao__acoes">${botaoAcao('favorito', 'destinos', d)}${botaoAcao('comparar', 'destinos', d)}</div>
    </div>
  </article>`;
}

export const grade = (itens, cartao) => `<div class="grade-cartoes">${itens.map((i) => cartao(i)).join('')}</div>`;
