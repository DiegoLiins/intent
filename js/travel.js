// Área de viagens: listagem com pesquisa, filtros combináveis e ordenação; página de detalhes.
import { carregarDestinos, metadados } from './data.js';
import { rotulo, valores, VOCABULARIO } from './labels.js';
import { cabecalhoPagina, carregando, esc, estado, icone, normalizar, pagina, seloFicticio } from './ui.js';
import { botaoAcao, cartaoDestino, etiquetas, faixaMeses, NOMES_MESES, textoDuracao, textoOrcamento } from './cards.js';
import { areaResultados, campoBusca, campoSelect, controlarListagem, lerOpcao, opcoes } from './listing.js';
import { ideias } from './selections.js';

const ORDENS = {
  nome: ['Nome (A–Z)', (a, b) => a.nome.localeCompare(b.nome, 'pt-BR')],
  'orcamento-asc': ['Menor orçamento', (a, b) => a.orcamento.minimo - b.orcamento.minimo],
  'orcamento-desc': ['Maior orçamento', (a, b) => b.orcamento.maximo - a.orcamento.maximo],
  duracao: ['Viagem mais curta', (a, b) => a.duracao.minDias - b.duracao.minDias || a.duracao.maxDias - b.duracao.maxDias],
};
const FILTROS = ['q', 'categoria', 'orcamento', 'regiao', 'mes'];

export function filtrar(itens, f) {
  const termo = normalizar(f.q);
  return itens
    .filter((d) => (!termo || normalizar(d.nome).includes(termo) || normalizar(d.pais).includes(termo))
      && (!f.categoria || d.categoria === f.categoria)
      && (!f.orcamento || d.orcamento.nivel === Number(f.orcamento))
      && (!f.regiao || d.regiao === f.regiao)
      && (!f.mes || d.melhorEpoca.meses.includes(Number(f.mes))))
    .sort((ORDENS[f.ordem] || ORDENS.nome)[1]);
}

const lerFiltros = (consulta) => ({
  q: (consulta.get('q') || '').slice(0, 80),
  categoria: lerOpcao(consulta.get('categoria'), valores('destinos', 'categoria')),
  orcamento: lerOpcao(consulta.get('orcamento'), [1, 2, 3, 4]),
  regiao: lerOpcao(consulta.get('regiao'), valores('destinos', 'regiao')),
  mes: lerOpcao(consulta.get('mes'), NOMES_MESES.map((_, i) => i + 1)),
  ordem: lerOpcao(consulta.get('ordem'), Object.keys(ORDENS)) || 'nome',
});

export const paginaViagens = {
  titulo: 'Viagens',
  async renderizar(raiz, { consulta }) {
    const topo = cabecalhoPagina({ rotulo: 'Explorar o mundo', iconeRotulo: 'viagem', titulo: 'Viagens', descricao: 'Descubra destinos pelo tipo de viagem, orçamento, região e época do ano.' });
    raiz.innerHTML = pagina('area--viagens', topo + carregando('Carregando destinos…'));
    let itens;
    try {
      itens = await carregarDestinos();
    } catch (erro) {
      raiz.innerHTML = pagina('area--viagens', topo + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar os destinos', texto: erro.message, acoes: [{ href: '#/viagens', rotulo: 'Tentar novamente' }] }));
      return;
    }
    const f = lerFiltros(consulta);
    const total = ideias().length;
    raiz.innerHTML = pagina('area--viagens', `${topo}
      <div class="aviso-ficticio">
        <p>${seloFicticio('Dados demonstrativos')} Destinos reais. Orçamento, época e duração são estimativas para teste. Passagens, hotéis e pagamentos são simulados.</p>
        <a class="btn btn--secundario" href="#/ideias">${icone('escrever')}Minhas ideias de viagem${total ? ` (${total})` : ''}</a>
      </div>
      <form class="filtros" role="search" aria-label="Filtrar destinos">
        ${campoBusca('Pesquisar por nome ou país', f.q, 'Ex.: Japão')}
        ${campoSelect('categoria', 'Categoria', opcoes(Object.entries(VOCABULARIO.destinos.categoria), f.categoria, 'Todas'))}
        ${campoSelect('orcamento', 'Orçamento', opcoes(Object.entries(VOCABULARIO.destinos.orcamento), f.orcamento, 'Todos'))}
        ${campoSelect('regiao', 'Região', opcoes(Object.entries(VOCABULARIO.destinos.regiao), f.regiao, 'Todas'))}
        ${campoSelect('mes', 'Quando viajar', opcoes(NOMES_MESES.map((m, i) => [i + 1, m]), f.mes, 'Qualquer mês'))}
        ${campoSelect('ordem', 'Ordenar por', opcoes(Object.entries(ORDENS).map(([v, [t]]) => [v, t]), f.ordem))}
      </form>
      ${areaResultados()}`);

    controlarListagem(raiz, {
      f, filtros: FILTROS, ordemPadrao: 'nome', itens, filtrar, cartao: cartaoDestino,
      singular: 'destino', plural: 'destinos', textoVazio: 'Nenhum destino combina com esses filtros. Tente remover algum deles.',
    });
  },
};

export const paginaDestinoDetalhe = {
  titulo: 'Destino',
  async renderizar(raiz, { params }) {
    const voltar = `<a class="voltar" href="#/viagens">${icone('voltar')}Viagens</a>`;
    raiz.innerHTML = pagina('area--viagens', voltar + carregando());
    let d; let meta;
    try {
      const [itens, m] = await Promise.all([carregarDestinos(), metadados('destinos')]);
      d = itens.find((i) => i.id === params.id);
      meta = m;
    } catch (erro) {
      raiz.innerHTML = pagina('area--viagens', voltar + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar o destino', texto: erro.message }));
      return;
    }
    if (!d) {
      raiz.innerHTML = pagina('area--viagens', voltar + estado({ iconeNome: 'busca', titulo: 'Destino não encontrado', texto: 'Este endereço não corresponde a nenhum destino dos dados de demonstração.', acoes: [{ href: '#/viagens', rotulo: 'Ver destinos' }] }));
      return;
    }
    document.title = `${d.nome} · INTENT`;
    const o = d.orcamento;
    raiz.innerHTML = pagina('area--viagens', `${voltar}
      <img class="detalhe__capa" src="${esc(d.imagem)}" alt="${esc(d.imagemDescricao)}" width="800" height="500" />
      <div class="detalhe">
        <header class="detalhe__cabecalho">
          <div class="detalhe__selos">${seloFicticio('Destino real · dados demonstrativos')}<span class="selo">${esc(rotulo(d.categoria, 'destinos', 'categoria'))}</span></div>
          <h1>${esc(d.nome)}</h1>
          <p class="cartao__info">${icone('local')}<span>${esc(d.pais)} · ${esc(rotulo(d.regiao, 'destinos', 'regiao'))} · Clima ${esc(rotulo(d.clima, 'destinos', 'clima').toLowerCase())}</span></p>
          <p class="detalhe__descricao">${esc(d.descricao)}</p>
          ${d.atracoes.length ? `<div><h2 class="detalhe__subtitulo">Para conhecer</h2><ul class="lista-simples">${d.atracoes.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
          <div class="detalhe__acoes">${botaoAcao('favorito', 'destinos', d)}${botaoAcao('comparar', 'destinos', d)}${botaoAcao('ideia', 'destinos', d)}</div>
          <div class="detalhe__acoes detalhe__acoes--feedback">${botaoAcao('gostei', 'destinos', d)}${botaoAcao('nao-gostei', 'destinos', d)}</div>
          <a class="btn" href="#/viagens/${encodeURIComponent(d.id)}/reservar">${icone('viagem')}Passagens e hotéis</a>
          ${d.coordenadas ? `<a class="btn btn--secundario" href="#/mapa?destino=${encodeURIComponent(d.id)}">${icone('local')}Lugares reais por perto</a>` : ''}
        </header>
        <dl class="ficha">
          <div><dt>Orçamento demonstrativo</dt><dd><strong>${textoOrcamento(o)}</strong> · ${esc(rotulo(o.nivel, 'destinos', 'orcamento'))}<br /><span class="texto-suave">${esc(meta.orcamento?.referencia || 'por pessoa')}</span></dd></div>
          <div><dt>Melhor época</dt><dd>${esc(d.melhorEpoca.texto)}${faixaMeses(d.melhorEpoca)}</dd></div>
          <div><dt>Duração sugerida</dt><dd>${textoDuracao(d.duracao)}</dd></div>
          <div><dt>Categoria</dt><dd>${esc(rotulo(d.categoria, 'destinos', 'categoria'))}</dd></div>
          <div><dt>Clima</dt><dd>${esc(rotulo(d.clima, 'destinos', 'clima'))}</dd></div>
          <div><dt>Características</dt><dd>${etiquetas(d.caracteristicas, 'destinos', 'caracteristicas')}</dd></div>
        </dl>
      </div>
      <p class="nota-rodape">O destino é real, mas orçamento, melhor época e duração são estimativas demonstrativas e não servem para planejar uma viagem de verdade. Passagens, hotéis e pagamentos do INTENT são simulações.</p>`);
  },
};
