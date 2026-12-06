// Comparação lado a lado de até CONFIG.comparacaoMax restaurantes e CONFIG.comparacaoMax destinos.
import { CONFIG } from './config.js';
import { carregarDestinos, carregarRestaurantes } from './data.js';
import { rotulo } from './labels.js';
import { comparacao } from './selections.js';
import { cabecalhoPagina, carregando, esc, estado, icone, pagina } from './ui.js';
import { avaliacao, etiquetas, faixaMeses, preco, textoDuracao, textoMetro, textoOrcamento } from './cards.js';

const metroTexto = (m) => `${esc(textoMetro(m))}${m.proximidade === 'sem-estacao' ? '' : `<br /><span class="texto-suave">${esc(rotulo(m.proximidade, 'restaurantes', 'proximidade'))}</span>`}`;

const TIPOS = {
  restaurantes: {
    carregar: carregarRestaurantes, singular: 'restaurante', plural: 'restaurantes', rota: 'restaurantes',
    legenda: '"Melhor" indica o menor preço, a maior nota e a estação de metrô mais próxima entre os escolhidos. Dados fictícios.',
    linhas: [
      { titulo: 'Categoria', valor: (r) => esc(rotulo(r.categoria, 'restaurantes', 'categoria')) },
      { titulo: 'Preço', valor: (r) => preco(r.preco), chave: (r) => r.preco, melhor: Math.min },
      { titulo: 'Avaliação', valor: (r) => avaliacao(r.avaliacao, r.totalAvaliacoes), chave: (r) => r.avaliacao, melhor: Math.max },
      { titulo: 'Localização', valor: (r) => `${esc(r.bairro)}, ${esc(r.cidade)}<br /><span class="texto-suave">${esc(r.endereco)}</span>` },
      { titulo: 'Características', valor: (r) => etiquetas(r.caracteristicas, 'restaurantes', 'caracteristicas') },
      { titulo: 'Proximidade ao metrô', valor: (r) => metroTexto(r.metro), chave: (r) => r.metro.distanciaMetros ?? Infinity, melhor: Math.min },
    ],
  },
  destinos: {
    carregar: carregarDestinos, singular: 'destino', plural: 'destinos', rota: 'viagens',
    legenda: '"Melhor" indica o menor orçamento estimado entre os escolhidos. Orçamento, duração e época são estimativas demonstrativas.',
    linhas: [
      { titulo: 'Orçamento', valor: (d) => `${textoOrcamento(d.orcamento)}<br /><span class="texto-suave">${esc(rotulo(d.orcamento.nivel, 'destinos', 'orcamento'))} · por pessoa</span>`, chave: (d) => d.orcamento.minimo, melhor: Math.min },
      { titulo: 'Categoria', valor: (d) => esc(rotulo(d.categoria, 'destinos', 'categoria')) },
      { titulo: 'Duração', valor: (d) => textoDuracao(d.duracao) },
      { titulo: 'Características', valor: (d) => etiquetas(d.caracteristicas, 'destinos', 'caracteristicas') },
      { titulo: 'Melhor época', valor: (d) => `${esc(d.melhorEpoca.texto)}${faixaMeses(d.melhorEpoca)}` },
    ],
  },
};

function tabela(tipo, cfg, itens) {
  const destacar = itens.length > 1;
  return `<div class="comparacao-rolagem" tabindex="0" role="region" aria-label="Tabela de comparação de ${cfg.plural}">
    <table class="comparacao">
      <caption class="visualmente-oculto">Comparação de ${cfg.plural}</caption>
      <thead><tr><td></td>${itens.map((x) => `<th scope="col">
        <img src="${esc(x.imagem)}" alt="" width="800" height="500" />
        <a href="#/${cfg.rota}/${encodeURIComponent(x.id)}">${esc(x.nome)}</a>
        ${x.pais ? `<span class="texto-suave">${esc(x.pais)}</span>` : ''}
        <button type="button" class="btn btn--texto btn--pequeno" data-acao="remover-comparacao" data-item="${tipo}:${esc(x.id)}" data-nome="${esc(x.nome)}" aria-label="Remover ${esc(x.nome)} da comparação">${icone('fechar')}Remover</button>
      </th>`).join('')}</tr></thead>
      <tbody>${cfg.linhas.map((l) => {
        const alvo = destacar && l.melhor ? l.melhor(...itens.map(l.chave)) : null;
        return `<tr><th scope="row">${l.titulo}</th>${itens.map((x) => {
          const melhor = alvo !== null && Number.isFinite(alvo) && l.chave(x) === alvo;
          return `<td${melhor ? ' class="melhor"' : ''}>${l.valor(x)}${melhor ? '<span class="melhor__selo">Melhor</span>' : ''}</td>`;
        }).join('')}</tr>`;
      }).join('')}</tbody>
    </table>
  </div>`;
}

function secao(tipo, cfg, itens, max) {
  return `<section class="comparacao-secao" aria-labelledby="cmp-${tipo}">
    <div class="barra-resultados">
      <h2 class="subtitulo" id="cmp-${tipo}">${cfg.plural[0].toUpperCase() + cfg.plural.slice(1)} <span class="texto-suave">(${itens.length} de ${max})</span></h2>
      <div class="barra-resultados__acoes">
        ${itens.length < max ? `<a class="btn btn--secundario" href="#/${cfg.rota}">Adicionar ${cfg.singular}</a>` : ''}
        <button type="button" class="btn btn--texto" data-limpar-comparacao="${tipo}">Limpar</button>
      </div>
    </div>
    ${itens.length < 2 ? `<p class="texto-suave comparacao-dica">Adicione mais um ${cfg.singular} para comparar.</p>` : ''}
    ${tabela(tipo, cfg, itens)}
    <p class="nota-rodape">${cfg.legenda}</p>
  </section>`;
}

export const paginaComparar = {
  titulo: 'Comparar',
  async renderizar(raiz) {
    const max = CONFIG.comparacaoMax;
    const topo = cabecalhoPagina({ rotulo: 'Decidir melhor', iconeRotulo: 'comparar', titulo: 'Comparar', descricao: `Coloque até ${max} restaurantes e ${max} destinos lado a lado.` });
    if (!raiz.querySelector('.area--comparar')) raiz.innerHTML = pagina('area--comparar', topo + carregando());
    let grupos;
    try {
      grupos = await Promise.all(Object.entries(TIPOS).map(async ([tipo, cfg]) => {
        const todos = await cfg.carregar();
        return [tipo, cfg, comparacao(tipo).map((id) => todos.find((x) => x.id === id)).filter(Boolean)];
      }));
    } catch (erro) {
      raiz.innerHTML = pagina('area--comparar', topo + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar a comparação', texto: erro.message }));
      return;
    }
    const comItens = grupos.filter(([, , itens]) => itens.length);
    raiz.innerHTML = pagina('area--comparar', topo + (comItens.length
      ? comItens.map(([tipo, cfg, itens]) => secao(tipo, cfg, itens, max)).join('')
      : estado({ iconeNome: 'comparar', titulo: 'Nada para comparar ainda', texto: `Use o botão "Comparar" em restaurantes ou destinos para escolher até ${max} opções de cada.`, acoes: [{ href: '#/restaurantes', rotulo: 'Escolher restaurantes' }, { href: '#/viagens', rotulo: 'Escolher destinos', variante: 'secundario' }] })));
  },
};
