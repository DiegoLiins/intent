// Área de restaurantes: listagem com pesquisa, filtros combináveis e ordenação; página de detalhes.
import { carregarRestaurantes, metadados } from './data.js';
import { rotulo, valores, VOCABULARIO } from './labels.js';
import { cabecalhoPagina, carregando, esc, estado, icone, normalizar, pagina, seloFicticio } from './ui.js';
import { avaliacao, botaoAcao, cartaoRestaurante, formatarNota, preco, textoMetro } from './cards.js';
import { areaResultados, campoBusca, campoSelect, controlarListagem, lerOpcao, opcoes } from './listing.js';

const ORDENS = {
  avaliacao: ['Melhor nota', (a, b) => b.avaliacao - a.avaliacao || b.totalAvaliacoes - a.totalAvaliacoes],
  avaliacoes: ['Mais avaliados', (a, b) => b.totalAvaliacoes - a.totalAvaliacoes],
  'preco-asc': ['Menor preço', (a, b) => a.preco - b.preco || b.avaliacao - a.avaliacao],
  'preco-desc': ['Maior preço', (a, b) => b.preco - a.preco || b.avaliacao - a.avaliacao],
  nome: ['Nome (A–Z)', (a, b) => a.nome.localeCompare(b.nome, 'pt-BR')],
};
const METRO = {
  'muito-perto': ['Até 300 m', (m) => m.distanciaMetros !== null && m.distanciaMetros <= 300],
  perto: ['Até 800 m', (m) => m.distanciaMetros !== null && m.distanciaMetros <= 800],
  'com-estacao': ['Com estação próxima', (m) => m.proximidade !== 'sem-estacao'],
};
const FILTROS = ['q', 'categoria', 'preco', 'bairro', 'metro'];

export function filtrar(itens, f) {
  const termo = normalizar(f.q);
  return itens
    .filter((r) => (!termo || normalizar(r.nome).includes(termo))
      && (!f.categoria || r.categoria === f.categoria)
      && (!f.preco || r.preco === Number(f.preco))
      && (!f.bairro || r.bairro === f.bairro)
      && (!f.metro || METRO[f.metro][1](r.metro)))
    .sort((ORDENS[f.ordem] || ORDENS.avaliacao)[1]);
}

function lerFiltros(consulta, bairros) {
  return {
    q: (consulta.get('q') || '').slice(0, 80),
    categoria: lerOpcao(consulta.get('categoria'), valores('restaurantes', 'categoria')),
    preco: lerOpcao(consulta.get('preco'), [1, 2, 3, 4]),
    bairro: lerOpcao(consulta.get('bairro'), bairros),
    metro: lerOpcao(consulta.get('metro'), Object.keys(METRO)),
    ordem: lerOpcao(consulta.get('ordem'), Object.keys(ORDENS)) || 'avaliacao',
  };
}

export const paginaRestaurantes = {
  titulo: 'Restaurantes',
  async renderizar(raiz, { consulta }) {
    const topo = cabecalhoPagina({ rotulo: 'Comer bem', iconeRotulo: 'restaurante', titulo: 'Restaurantes', descricao: 'Encontre restaurantes por cozinha, faixa de preço, bairro e distância do metrô.' });
    raiz.innerHTML = pagina('area--restaurantes', topo + carregando('Carregando restaurantes…'));
    let itens; let meta;
    try {
      [itens, meta] = await Promise.all([carregarRestaurantes(), metadados('restaurantes')]);
    } catch (erro) {
      raiz.innerHTML = pagina('area--restaurantes', topo + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar os restaurantes', texto: erro.message, acoes: [{ href: '#/restaurantes', rotulo: 'Tentar novamente' }] }));
      return;
    }
    const porCidade = {};
    itens.forEach((r) => { (porCidade[r.cidade] ||= new Set()).add(r.bairro); });
    const bairros = Object.values(porCidade).flatMap((s) => [...s]);
    const f = lerFiltros(consulta, bairros);
    const faixas = meta.faixasPreco || {};

    raiz.innerHTML = pagina('area--restaurantes', `${topo}
      <nav class="abas" aria-label="Fonte dos restaurantes"><a href="#/restaurantes" aria-current="page">Demonstrativos</a><a href="#/restaurantes-reais">Reais · OpenStreetMap</a></nav>
      <p class="aviso-ficticio">${seloFicticio()} Restaurantes, endereços, estações e avaliações são inventados para teste. A reserva de mesa é simulada. <a href="#/restaurantes-reais">Ver restaurantes reais de SP, Rio, Recife e BH</a></p>
      <form class="filtros" role="search" aria-label="Filtrar restaurantes">
        ${campoBusca('Pesquisar por nome', f.q, 'Ex.: Sakura')}
        ${campoSelect('categoria', 'Categoria', opcoes(Object.entries(VOCABULARIO.restaurantes.categoria), f.categoria, 'Todas'))}
        ${campoSelect('preco', 'Faixa de preço', opcoes([1, 2, 3, 4].map((n) => [n, `${'$'.repeat(n)} · ${faixas[n] || ''}`]), f.preco, 'Todas'))}
        <div class="campo"><label for="f-bairro">Bairro</label><select id="f-bairro" name="bairro"><option value="">Todos</option>${Object.entries(porCidade).map(([cidade, set]) => `<optgroup label="${esc(cidade)}">${[...set].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((b) => `<option value="${esc(b)}"${b === f.bairro ? ' selected' : ''}>${esc(b)}</option>`).join('')}</optgroup>`).join('')}</select></div>
        ${campoSelect('metro', 'Metrô', opcoes(Object.entries(METRO).map(([v, [t]]) => [v, t]), f.metro, 'Qualquer distância'))}
        ${campoSelect('ordem', 'Ordenar por', opcoes(Object.entries(ORDENS).map(([v, [t]]) => [v, t]), f.ordem))}
      </form>
      ${areaResultados()}`);

    controlarListagem(raiz, {
      f, filtros: FILTROS, ordemPadrao: 'avaliacao', itens, filtrar, cartao: cartaoRestaurante,
      singular: 'restaurante', plural: 'restaurantes', textoVazio: 'Nenhum restaurante combina com esses filtros. Tente remover algum deles.',
    });
  },
};

const lista = (vals, campo) => `<ul class="etiquetas">${vals.map((v) => `<li>${esc(rotulo(v, 'restaurantes', campo))}</li>`).join('')}</ul>`;

export const paginaRestauranteDetalhe = {
  titulo: 'Restaurante',
  async renderizar(raiz, { params }) {
    const voltar = `<a class="voltar" href="#/restaurantes">${icone('voltar')}Restaurantes</a>`;
    raiz.innerHTML = pagina('area--restaurantes', voltar + carregando());
    let r; let meta;
    try {
      const [itens, m] = await Promise.all([carregarRestaurantes(), metadados('restaurantes')]);
      r = itens.find((i) => i.id === params.id);
      meta = m;
    } catch (erro) {
      raiz.innerHTML = pagina('area--restaurantes', voltar + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar o restaurante', texto: erro.message }));
      return;
    }
    if (!r) {
      raiz.innerHTML = pagina('area--restaurantes', voltar + estado({ iconeNome: 'busca', titulo: 'Restaurante não encontrado', texto: 'Este endereço não corresponde a nenhum restaurante dos dados de demonstração.', acoes: [{ href: '#/restaurantes', rotulo: 'Ver restaurantes' }] }));
      return;
    }
    document.title = `${r.nome} · INTENT`;
    const m = r.metro;
    const faixa = meta.faixasPreco?.[r.preco];
    raiz.innerHTML = pagina('area--restaurantes', `${voltar}
      <img class="detalhe__capa" src="${esc(r.imagem)}" alt="${esc(r.imagemDescricao)}" width="800" height="500" />
      <div class="detalhe">
        <header class="detalhe__cabecalho">
          <div class="detalhe__selos">${seloFicticio('Dados fictícios')}<span class="selo">${esc(rotulo(r.categoria, 'restaurantes', 'categoria'))}</span></div>
          <h1>${esc(r.nome)}</h1>
          <div class="cartao__meta">${avaliacao(r.avaliacao, r.totalAvaliacoes, { completo: true })}<span class="separador" aria-hidden="true">·</span>${preco(r.preco)}</div>
          <p class="detalhe__descricao">${esc(r.descricao)}</p>
          <div class="detalhe__acoes">${botaoAcao('favorito', 'restaurantes', r)}${botaoAcao('comparar', 'restaurantes', r)}</div>
          <a class="btn" href="#/restaurantes/${encodeURIComponent(r.id)}/reservar">${icone('relogio')}Reservar mesa</a>
          <div class="detalhe__acoes detalhe__acoes--feedback">${botaoAcao('gostei', 'restaurantes', r)}${botaoAcao('nao-gostei', 'restaurantes', r)}</div>
        </header>
        <dl class="ficha">
          <div><dt>Categoria</dt><dd>${esc(rotulo(r.categoria, 'restaurantes', 'categoria'))}</dd></div>
          <div><dt>Faixa de preço</dt><dd>${'$'.repeat(r.preco)}${faixa ? ` · ${esc(faixa)}` : ''}</dd></div>
          <div><dt>Avaliação demonstrativa</dt><dd>${formatarNota(r.avaliacao)} de 5 · ${r.totalAvaliacoes.toLocaleString('pt-BR')} avaliações</dd></div>
          <div><dt>Endereço</dt><dd>${esc(r.endereco)}<br />${esc(r.bairro)}, ${esc(r.cidade)}</dd></div>
          <div><dt>Metrô</dt><dd>${esc(textoMetro(m))}${m.proximidade === 'sem-estacao' ? '' : `<br /><span class="texto-suave">${esc(rotulo(m.proximidade, 'restaurantes', 'proximidade'))}</span>`}</dd></div>
          <div><dt>Horários</dt><dd><ul class="horarios">${r.horarios.map((h) => `<li><span>${esc(h.dias)}</span><span>${esc(h.abre)}–${esc(h.fecha)}</span></li>`).join('')}</ul></dd></div>
          <div><dt>Refeições</dt><dd>${lista(r.refeicoes, 'refeicoes')}</dd></div>
          <div><dt>Características</dt><dd>${lista(r.caracteristicas, 'caracteristicas')}</dd></div>
        </dl>
      </div>
      <p class="nota-rodape">Todas as informações deste restaurante são fictícias, criadas para demonstração. A reserva de mesa é uma simulação: o restaurante não existe e ninguém é avisado.</p>`);
  },
};
