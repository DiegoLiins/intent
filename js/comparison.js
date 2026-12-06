// Comparação lado a lado de até CONFIG.comparacaoMax restaurantes.
import { CONFIG } from './config.js';
import { carregarRestaurantes } from './data.js';
import { rotulo } from './labels.js';
import { comparacao } from './selections.js';
import { cabecalhoPagina, carregando, esc, estado, icone, pagina } from './ui.js';
import { avaliacao, preco, textoMetro } from './cards.js';

const LINHAS = [
  { titulo: 'Categoria', valor: (r) => esc(rotulo(r.categoria, 'restaurantes', 'categoria')) },
  { titulo: 'Preço', valor: (r) => preco(r.preco), melhor: (lista) => Math.min(...lista.map((r) => r.preco)), chave: (r) => r.preco },
  { titulo: 'Avaliação', valor: (r) => avaliacao(r.avaliacao, r.totalAvaliacoes), melhor: (lista) => Math.max(...lista.map((r) => r.avaliacao)), chave: (r) => r.avaliacao },
  { titulo: 'Localização', valor: (r) => `${esc(r.bairro)}, ${esc(r.cidade)}<br /><span class="texto-suave">${esc(r.endereco)}</span>` },
  { titulo: 'Características', valor: (r) => `<ul class="etiquetas">${r.caracteristicas.map((c) => `<li>${esc(rotulo(c, 'restaurantes', 'caracteristicas'))}</li>`).join('')}</ul>` },
  {
    titulo: 'Proximidade ao metrô',
    valor: (r) => `${esc(textoMetro(r.metro))}${r.metro.proximidade === 'sem-estacao' ? '' : `<br /><span class="texto-suave">${esc(rotulo(r.metro.proximidade, 'restaurantes', 'proximidade'))}</span>`}`,
    melhor: (lista) => Math.min(...lista.map((r) => r.metro.distanciaMetros ?? Infinity)),
    chave: (r) => r.metro.distanciaMetros ?? Infinity,
  },
];

function tabela(itens) {
  const destacar = itens.length > 1;
  return `<div class="comparacao-rolagem" tabindex="0" role="region" aria-label="Tabela de comparação">
    <table class="comparacao">
      <caption class="visualmente-oculto">Comparação de restaurantes fictícios</caption>
      <thead><tr><td></td>${itens.map((r) => `<th scope="col">
        <img src="${esc(r.imagem)}" alt="" width="800" height="500" />
        <a href="#/restaurantes/${encodeURIComponent(r.id)}">${esc(r.nome)}</a>
        <button type="button" class="btn btn--texto btn--pequeno" data-comparar="restaurantes:${esc(r.id)}" data-nome="${esc(r.nome)}" aria-label="Remover ${esc(r.nome)} da comparação">${icone('fechar')}Remover</button>
      </th>`).join('')}</tr></thead>
      <tbody>${LINHAS.map((l) => {
        const alvo = destacar && l.melhor ? l.melhor(itens) : null;
        return `<tr><th scope="row">${l.titulo}</th>${itens.map((r) => {
          const melhor = alvo !== null && alvo !== Infinity && l.chave(r) === alvo;
          return `<td${melhor ? ' class="melhor"' : ''}>${l.valor(r)}${melhor ? '<span class="melhor__selo">Melhor</span>' : ''}</td>`;
        }).join('')}</tr>`;
      }).join('')}</tbody>
    </table>
  </div>`;
}

export const paginaComparar = {
  titulo: 'Comparar',
  async renderizar(raiz) {
    const max = CONFIG.comparacaoMax;
    const topo = cabecalhoPagina({ rotulo: 'Decidir melhor', iconeRotulo: 'comparar', titulo: 'Comparar', descricao: `Coloque até ${max} restaurantes lado a lado.` });
    if (!raiz.querySelector('.area--comparar')) raiz.innerHTML = pagina('area--comparar', topo + carregando());
    let itens;
    try {
      const todos = await carregarRestaurantes();
      itens = comparacao('restaurantes').map((id) => todos.find((r) => r.id === id)).filter(Boolean);
    } catch (erro) {
      raiz.innerHTML = pagina('area--comparar', topo + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar a comparação', texto: erro.message }));
      return;
    }
    if (!itens.length) {
      raiz.innerHTML = pagina('area--comparar', topo + estado({ iconeNome: 'comparar', titulo: 'Nada para comparar ainda', texto: `Use o botão "Comparar" nos restaurantes para escolher até ${max} opções.`, acoes: [{ href: '#/restaurantes', rotulo: 'Escolher restaurantes' }] }));
      return;
    }
    raiz.innerHTML = pagina('area--comparar', `${topo}
      <div class="barra-resultados">
        <p class="barra-resultados__total">${itens.length} de ${max} restaurantes${itens.length < 2 ? ' · adicione mais um para comparar' : ''}</p>
        <div class="barra-resultados__acoes">
          ${itens.length < max ? `<a class="btn btn--secundario" href="#/restaurantes">Adicionar restaurante</a>` : ''}
          <button type="button" class="btn btn--texto" data-limpar-comparacao="restaurantes">Limpar comparação</button>
        </div>
      </div>
      ${tabela(itens)}
      <p class="nota-rodape">Dados fictícios para demonstração. "Melhor" indica o menor preço, a maior nota e a estação de metrô mais próxima entre os escolhidos.</p>`);
  },
};
