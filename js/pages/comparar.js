import { esc, on, qs } from '../core/dom.js';
import * as store from '../core/store.js';
import * as dados from '../services/data-service.js';
import { rotulo } from '../services/vocabulario.js';
import { CONFIG } from '../config.js';
import * as ui from '../components/ui.js';

const LINHAS = {
  restaurantes: [
    ['Categoria', (r) => esc(rotulo('restaurantes', 'categoria', r.categoria))],
    ['Nota', (r) => `${ui.estrelas(r.nota)} ${r.nota.toFixed(1)}`, (r) => r.nota, 'max'],
    ['Avaliações', (r) => String(r.avaliacoes), (r) => r.avaliacoes, 'max'],
    ['Preço', (r) => ui.preco(r.preco), (r) => r.preco, 'min'],
    ['Refeições', (r) => r.refeicoes.map((v) => esc(rotulo('restaurantes', 'refeicao', v))).join(', ')],
    ['Destaques', (r) => r.tags.map((v) => esc(rotulo('restaurantes', 'tags', v))).join(', ') || '—'],
    ['Bairro (fictício)', (r) => esc(r.bairro)],
    ['Horário', (r) => esc(r.horario)],
  ],
  destinos: [
    ['País', (d) => esc(d.pais)],
    ['Tipo', (d) => d.tipos.map((t) => esc(rotulo('viagens', 'tipo', t))).join(', ')],
    ['Clima', (d) => esc(rotulo('viagens', 'clima', d.clima))],
    ['Custo estimado', (d) => ui.preco(d.custo, 'Custo'), (d) => d.custo, 'min'],
    ['Duração sugerida', (d) => `${d.duracaoDias} dias`, (d) => d.duracaoDias, 'min'],
    ['Melhor época', (d) => esc(d.melhorEpoca)],
    ['Atrações', (d) => d.atracoes.map(esc).join(', ')],
  ],
};

function tabela(tipo, itens) {
  const base = tipo === 'restaurantes' ? 'restaurantes' : 'viagens';
  return `<div class="tabela-rolagem"><table class="comparacao">
    <thead><tr><th scope="col"><span class="visualmente-oculto">Critério</span></th>
      ${itens.map((i) => `<th scope="col"><a href="#/${base}/${encodeURIComponent(i.id)}">${esc(i.nome)}</a>
        <button class="btn btn--texto btn--mini" type="button" data-remover-cmp data-tipo="${tipo}" data-id="${esc(i.id)}">Remover</button></th>`).join('')}
    </tr></thead>
    <tbody>
      ${LINHAS[tipo].map(([titulo, valor, num, melhor]) => {
        let alvo = null;
        if (num && itens.length > 1) {
          const nums = itens.map(num);
          alvo = melhor === 'max' ? Math.max(...nums) : Math.min(...nums);
          if (nums.every((n) => n === alvo)) alvo = null;
        }
        return `<tr><th scope="row">${esc(titulo)}</th>${itens.map((i) => `<td${alvo !== null && num(i) === alvo ? ' class="melhor"' : ''}>${valor(i)}</td>`).join('')}</tr>`;
      }).join('')}
    </tbody>
  </table></div>`;
}

export default {
  titulo: 'Comparar',
  async montar(raiz) {
    const desenhar = async () => {
      let cat;
      try {
        cat = await dados.catalogo();
      } catch (e) {
        raiz.innerHTML = `<section class="container">${ui.erro(e.message)}</section>`;
        return;
      }
      const s = store.get().comparar;
      const pegar = (tipo, lista) => s[tipo].map((id) => lista.find((i) => i.id === id)).filter(Boolean);
      const r = pegar('restaurantes', cat.restaurantes);
      const d = pegar('destinos', cat.destinos);
      const secao = (tipo, titulo, itens, link) => `<section class="bloco">
        <div class="bloco__topo"><h2>${titulo} <small>(${itens.length}/${CONFIG.comparacaoMax})</small></h2>
          ${itens.length ? `<button class="btn btn--secundario btn--mini" type="button" data-limpar-cmp="${tipo}">Limpar</button>` : ''}</div>
        ${itens.length ? tabela(tipo, itens) + (itens.length === 1 ? '<p class="dica">Adicione mais uma opção para comparar lado a lado.</p>' : '<p class="dica">Em dourado: o melhor valor em cada critério numérico.</p>')
          : ui.vazio('Nada para comparar ainda', `Use o botão "Comparar" nos cards de ${titulo.toLowerCase()}.`, `<a class="btn" href="${link}">Ver ${titulo.toLowerCase()}</a>`)}
      </section>`;
      raiz.innerHTML = `<section class="container">
        <header class="cabecalho-pagina"><h1>Comparar</h1><p>Até ${CONFIG.comparacaoMax} opções de cada tipo, lado a lado.</p></header>
        ${secao('restaurantes', 'Restaurantes', r, '#/restaurantes')}
        ${secao('destinos', 'Destinos', d, '#/viagens')}
      </section>`;
    };
    const offs = [
      on(raiz, 'click', '[data-remover-cmp]', (e, b) => store.alternarComparacao(b.dataset.tipo, b.dataset.id)),
      on(raiz, 'click', '[data-limpar-cmp]', (e, b) => store.limparComparacao(b.dataset.limparCmp)),
      on(raiz, 'click', '[data-tentar]', desenhar),
      store.assinar(desenhar),
    ];
    await desenhar();
    return () => offs.forEach((f) => f());
  },
};
