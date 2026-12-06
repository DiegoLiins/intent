// Área de restaurantes: listagem com pesquisa, filtros combináveis e ordenação; página de detalhes.
import { carregarRestaurantes, metadados } from './data.js';
import { rotulo, valores, VOCABULARIO } from './labels.js';
import { atualizarConsulta } from './router.js';
import { cabecalhoPagina, carregando, debounce, esc, estado, icone, normalizar, pagina, seloFicticio } from './ui.js';
import { avaliacao, botaoComparar, botaoFavorito, cartaoRestaurante, formatarNota, grade, preco, textoMetro } from './cards.js';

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
  const so = (v, aceitos) => (aceitos.includes(v) ? v : '');
  return {
    q: (consulta.get('q') || '').slice(0, 80),
    categoria: so(consulta.get('categoria'), valores('restaurantes', 'categoria')),
    preco: so(consulta.get('preco'), ['1', '2', '3', '4']),
    bairro: so(consulta.get('bairro'), bairros),
    metro: so(consulta.get('metro'), Object.keys(METRO)),
    ordem: so(consulta.get('ordem'), Object.keys(ORDENS)) || 'avaliacao',
  };
}

const opcoes = (pares, atual, todos) =>
  `<option value="">${esc(todos)}</option>${pares.map(([v, t]) => `<option value="${esc(v)}"${String(v) === atual ? ' selected' : ''}>${esc(t)}</option>`).join('')}`;

const campoSelect = (nome, rotuloCampo, html) =>
  `<div class="campo"><label for="f-${nome}">${esc(rotuloCampo)}</label><select id="f-${nome}" name="${nome}">${html}</select></div>`;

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
      <p class="aviso-ficticio">${seloFicticio()} Restaurantes, endereços, estações e avaliações são inventados para teste. O INTENT não faz reservas.</p>
      <form class="filtros" role="search" aria-label="Filtrar restaurantes">
        <div class="campo campo--busca">
          <label for="f-q">Pesquisar por nome</label>
          <div class="campo__icone">${icone('busca')}<input id="f-q" name="q" type="search" value="${esc(f.q)}" placeholder="Ex.: Sakura" autocomplete="off" /></div>
        </div>
        ${campoSelect('categoria', 'Categoria', opcoes(Object.entries(VOCABULARIO.restaurantes.categoria), f.categoria, 'Todas'))}
        ${campoSelect('preco', 'Faixa de preço', opcoes([1, 2, 3, 4].map((n) => [n, `${'$'.repeat(n)} · ${faixas[n] || ''}`]), f.preco, 'Todas'))}
        <div class="campo"><label for="f-bairro">Bairro</label><select id="f-bairro" name="bairro"><option value="">Todos</option>${Object.entries(porCidade).map(([cidade, set]) => `<optgroup label="${esc(cidade)}">${[...set].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((b) => `<option value="${esc(b)}"${b === f.bairro ? ' selected' : ''}>${esc(b)}</option>`).join('')}</optgroup>`).join('')}</select></div>
        ${campoSelect('metro', 'Metrô', opcoes(Object.entries(METRO).map(([v, [t]]) => [v, t]), f.metro, 'Qualquer distância'))}
        <div class="campo"><label for="f-ordem">Ordenar por</label><select id="f-ordem" name="ordem">${Object.entries(ORDENS).map(([v, [t]]) => `<option value="${v}"${v === f.ordem ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      </form>
      <div class="barra-resultados">
        <p class="barra-resultados__total" aria-live="polite"></p>
        <button type="button" class="btn btn--texto" data-limpar-filtros>Limpar filtros</button>
      </div>
      <div data-lista></div>`);

    const form = raiz.querySelector('.filtros');
    const lista = raiz.querySelector('[data-lista]');
    const total = raiz.querySelector('.barra-resultados__total');
    const botaoLimpar = raiz.querySelector('[data-limpar-filtros]');

    const desenhar = () => {
      const res = filtrar(itens, f);
      const ativos = FILTROS.filter((k) => f[k]).length;
      total.textContent = `${res.length} ${res.length === 1 ? 'restaurante' : 'restaurantes'}${ativos ? ` · ${ativos} ${ativos === 1 ? 'filtro ativo' : 'filtros ativos'}` : ''}`;
      botaoLimpar.hidden = !ativos;
      lista.innerHTML = res.length ? grade(res, cartaoRestaurante) : `<div class="estado"><span class="estado__icone">${icone('busca')}</span><h2>Nenhum restaurante encontrado</h2><p>Nenhum restaurante combina com esses filtros. Tente remover algum deles.</p><div class="estado__acoes"><button type="button" class="btn" data-limpar-filtros>Limpar filtros</button></div></div>`;
      atualizarConsulta({ ...f, ordem: f.ordem === 'avaliacao' ? '' : f.ordem });
    };
    const aplicar = () => { new FormData(form).forEach((v, k) => { f[k] = String(v).trim(); }); desenhar(); };
    form.addEventListener('change', aplicar);
    form.addEventListener('input', debounce((e) => { if (e.target.name === 'q') aplicar(); }));
    form.addEventListener('submit', (e) => { e.preventDefault(); aplicar(); });
    raiz.addEventListener('click', (e) => {
      if (!e.target.closest('[data-limpar-filtros]')) return;
      form.reset();
      form.querySelectorAll('select').forEach((s) => { s.value = s.name === 'ordem' ? f.ordem : ''; });
      form.querySelector('#f-q').value = '';
      FILTROS.forEach((k) => { f[k] = ''; });
      desenhar();
      form.querySelector('#f-q').focus();
    });
    desenhar();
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
          <div class="detalhe__acoes">${botaoFavorito('restaurantes', r)}${botaoComparar('restaurantes', r)}</div>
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
      <p class="nota-rodape">Todas as informações deste restaurante são fictícias, criadas para demonstração. Não há reservas, pedidos nem pagamentos.</p>`);
  },
};
