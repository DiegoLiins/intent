// Estrutura compartilhada pelas áreas de Restaurantes e Viagens (página da área e página de detalhe).
import { carregando, cabecalhoPagina, esc, estado, icone, pagina, seloFicticio } from './ui.js';

export function criarArea({ classe, titulo, rotuloArea, iconeArea, descricao, carregar, textoPronto }) {
  return {
    titulo,
    async renderizar(raiz) {
      const topo = cabecalhoPagina({ rotulo: rotuloArea, iconeRotulo: iconeArea, titulo, descricao });
      raiz.innerHTML = pagina(classe, topo + carregando('Carregando dados de demonstração…'));
      try {
        const itens = await carregar();
        raiz.innerHTML = pagina(classe, topo + estado({
          titulo: 'Listagem em construção',
          texto: textoPronto(itens.length),
          acoes: [{ href: '#/', rotulo: 'Voltar ao início', variante: 'secundario' }],
        }));
      } catch (erro) {
        raiz.innerHTML = pagina(classe, topo + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar os dados', texto: erro.message }));
      }
    },
  };
}

export function criarDetalhe({ classe, capa, iconeArea, voltar, carregar, meta }) {
  return {
    titulo: 'Detalhes',
    async renderizar(raiz, { params }) {
      const linkVoltar = `<a class="voltar" href="${esc(voltar.href)}">${icone('voltar')}${esc(voltar.rotulo)}</a>`;
      raiz.innerHTML = pagina(classe, linkVoltar + carregando());
      try {
        const item = (await carregar()).find((i) => i.id === params.id);
        if (!item) {
          raiz.innerHTML = pagina(classe, linkVoltar + estado({ iconeNome: 'busca', titulo: 'Item não encontrado', texto: 'Este endereço não corresponde a nenhum item dos dados de demonstração.' }));
          return;
        }
        document.title = `${item.nome} · INTENT`;
        raiz.innerHTML = pagina(classe, `${linkVoltar}
          <img class="detalhe__capa ${capa}" src="${esc(item.imagem)}" alt="${esc(item.imagemDescricao)}" width="800" height="500" />
          <header class="cabecalho-pagina">
            <div class="detalhe__selos">${seloFicticio(item.ficticio ? 'Dados fictícios' : 'Destino real · dados indicativos')}</div>
            <h1>${esc(item.nome)}</h1>
            <p class="detalhe__meta">${esc(meta(item))}</p>
            <p>${esc(item.descricao)}</p>
          </header>
          ${estado({ titulo: 'Detalhes completos em construção', texto: 'Avaliações, localização e informações completas serão adicionadas nas próximas etapas.' })}`);
      } catch (erro) {
        raiz.innerHTML = pagina(classe, linkVoltar + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar os dados', texto: erro.message }));
      }
    },
  };
}
