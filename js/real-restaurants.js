// Página de restaurantes reais (OpenStreetMap) e cartão compartilhado com a página de Resultados.
import { atualizarConsulta } from './router.js';
import { abertoAgora, GOSTOS } from './places.js';
import { cabecalhoPagina, carregando, debounce, esc, estado, icone, pagina } from './ui.js';
import { campoBusca, campoSelect, lerOpcao, opcoes } from './listing.js';
import { carregarCidade, carregarIndice, CATEGORIAS_REAIS, filtrarReais, rotuloCozinha, rotuloGosto } from './real.js';

const POR_PAGINA = 24;

export function cartaoReal(r, cidade, extra = '') {
  const aberto = abertoAgora(r.horario);
  const horario = !r.horario ? 'Horário não informado' : aberto === null ? r.horario : `${aberto ? 'Aberto agora' : 'Fechado agora'} · ${r.horario}`;
  const local = [r.endereco, r.bairro && `${r.bairro}${r.bairroAproximado ? ' (região aproximada)' : ''}`, cidade].filter(Boolean).join(', ');
  return `<article class="cartao cartao--real">
    <div class="cartao__corpo">
      <div class="cartao__topo">
        <span class="cartao__categoria">${esc(r.cozinhas.length ? r.cozinhas.slice(0, 3).map(rotuloCozinha).join(' · ') : r.tipo === 'lanchonete' ? 'Lanchonete' : 'Restaurante')}</span>
        <span class="selo selo--real">Real · OpenStreetMap</span>
      </div>
      <h3 class="cartao__titulo">${esc(r.nome)}</h3>
      <p class="cartao__info">${icone('local')}<span>${esc(local)}</span></p>
      <p class="cartao__info${aberto === true ? ' cartao__info--aberto' : ''}">${icone('relogio')}<span>${esc(horario)}</span></p>
      ${r.caracteristicas.length ? `<ul class="etiquetas">${r.caracteristicas.map((c) => `<li>${esc(rotuloGosto(c))}</li>`).join('')}</ul>` : ''}
      ${extra}
      <p class="cartao__links">
        <a href="https://www.openstreetmap.org/${esc(r.osm)}" target="_blank" rel="noopener">Ver no OpenStreetMap</a>
        <a href="https://www.openstreetmap.org/directions?to=${r.lat}%2C${r.lng}" target="_blank" rel="noopener">Como chegar</a>
        ${r.site ? `<a href="${esc(r.site)}" target="_blank" rel="noopener nofollow">Site</a>` : ''}
      </p>
    </div>
  </article>`;
}

export const avisoReais = (meta) => `<p class="aviso-real"><span class="selo selo--real">Dados reais</span> Restaurantes do OpenStreetMap, mapa colaborativo (© colaboradores do OpenStreetMap, licença ODbL)${meta?.atualizadoEm ? `, atualizados em ${esc(new Date(`${meta.atualizadoEm}T12:00:00`).toLocaleDateString('pt-BR'))}` : ''}. Não há notas nem preços, e horários e características só aparecem quando alguém os informou. Confirme antes de ir.</p>`;

export const paginaRestaurantesReais = {
  titulo: 'Restaurantes reais',
  async renderizar(raiz, { consulta }) {
    const topo = cabecalhoPagina({ rotulo: 'Comer bem', iconeRotulo: 'restaurante', titulo: 'Restaurantes reais', descricao: 'Restaurantes de verdade em São Paulo, Rio de Janeiro, Recife e Belo Horizonte, vindos do OpenStreetMap.' });
    const abas = `<nav class="abas" aria-label="Fonte dos restaurantes"><a href="#/restaurantes">Demonstrativos</a><a href="#/restaurantes-reais" aria-current="page">Reais · OpenStreetMap</a></nav>`;
    raiz.innerHTML = pagina('area--restaurantes', topo + abas + carregando('Carregando restaurantes reais…'));
    let indice; let dados; let cidade;
    try {
      indice = await carregarIndice();
      cidade = indice.find((c) => c.id === consulta.get('cidade')) || indice[0];
      dados = await carregarCidade(cidade.id);
    } catch (erro) {
      raiz.innerHTML = pagina('area--restaurantes', topo + abas + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar os restaurantes reais', texto: erro.message, acoes: [{ href: '#/restaurantes-reais', rotulo: 'Tentar novamente' }] }));
      return;
    }
    const f = {
      cidade: cidade.id,
      q: (consulta.get('q') || '').slice(0, 80),
      categoria: lerOpcao(consulta.get('categoria'), Object.keys(CATEGORIAS_REAIS)),
      bairro: lerOpcao(consulta.get('bairro'), cidade.bairros),
      gosto: lerOpcao(consulta.get('gosto'), Object.keys(GOSTOS)),
      aberto: consulta.get('aberto') === '1' ? '1' : '',
    };
    raiz.innerHTML = pagina('area--restaurantes', `${topo}${abas}${avisoReais(dados.meta)}
      <form class="filtros" role="search" aria-label="Filtrar restaurantes reais">
        ${campoSelect('cidade', 'Cidade', opcoes(indice.map((c) => [c.id, `${c.nome} (${c.total.toLocaleString('pt-BR')})`]), f.cidade))}
        ${campoBusca('Pesquisar por nome', f.q, 'Ex.: Pizzaria')}
        ${campoSelect('categoria', 'Cozinha', opcoes(Object.entries(CATEGORIAS_REAIS), f.categoria, 'Todas'))}
        ${campoSelect('bairro', 'Bairro', opcoes(cidade.bairros.map((b) => [b, b]), f.bairro, 'Todos'))}
        ${campoSelect('gosto', 'Característica', opcoes(Object.entries(GOSTOS).map(([k, v]) => [k, v.rotulo]), f.gosto, 'Qualquer'))}
        ${campoSelect('aberto', 'Horário', opcoes([['1', 'Aberto agora']], f.aberto, 'Qualquer horário'))}
      </form>
      <div class="barra-resultados"><p class="barra-resultados__total" aria-live="polite"></p><button type="button" class="btn btn--texto" data-limpar-filtros>Limpar filtros</button></div>
      <div data-lista></div>`);

    const form = raiz.querySelector('.filtros');
    const lista = raiz.querySelector('[data-lista]');
    const total = raiz.querySelector('.barra-resultados__total');
    const limpar = raiz.querySelector('[data-limpar-filtros]');
    const FILTROS = ['q', 'categoria', 'bairro', 'gosto', 'aberto'];
    let mostrando = POR_PAGINA;
    let res = [];
    const desenharMais = () => {
      const fatia = res.slice(0, mostrando);
      lista.innerHTML = res.length
        ? `<div class="grade-cartoes">${fatia.map((r) => cartaoReal(r, cidade.nome)).join('')}</div>${res.length > mostrando ? `<p class="listagem__mais"><button type="button" class="btn btn--secundario" data-mais>Mostrar mais (${(res.length - mostrando).toLocaleString('pt-BR')} restantes)</button></p>` : ''}`
        : `<div class="estado"><span class="estado__icone">${icone('busca')}</span><h2>Nenhum restaurante encontrado</h2><p>Poucos lugares informam características e horário no OpenStreetMap. Tente remover algum filtro.</p><div class="estado__acoes"><button type="button" class="btn" data-limpar-filtros>Limpar filtros</button></div></div>`;
    };
    const desenhar = () => {
      res = filtrarReais(dados.itens, { ...f, gostos: f.gosto ? [f.gosto] : [], aberto: f.aberto === '1' });
      mostrando = POR_PAGINA;
      const ativos = FILTROS.filter((k) => f[k]).length;
      total.textContent = `${res.length.toLocaleString('pt-BR')} ${res.length === 1 ? 'restaurante' : 'restaurantes'} em ${cidade.nome}${ativos ? ` · ${ativos} ${ativos === 1 ? 'filtro ativo' : 'filtros ativos'}` : ''}`;
      limpar.hidden = !ativos;
      desenharMais();
      atualizarConsulta({ ...f, cidade: f.cidade === indice[0].id ? '' : f.cidade });
    };
    form.addEventListener('change', (e) => {
      if (e.target.name === 'cidade') { location.hash = `#/restaurantes-reais?cidade=${encodeURIComponent(e.target.value)}`; return; }
      new FormData(form).forEach((v, k) => { if (k !== 'cidade') f[k] = String(v).trim(); });
      desenhar();
    });
    form.addEventListener('input', debounce((e) => { if (e.target.name === 'q') { f.q = e.target.value.trim(); desenhar(); } }));
    form.addEventListener('submit', (e) => e.preventDefault());
    raiz.addEventListener('click', (e) => {
      if (e.target.closest('[data-mais]')) { mostrando += POR_PAGINA; desenharMais(); return; }
      if (!e.target.closest('[data-limpar-filtros]')) return;
      FILTROS.forEach((k) => { f[k] = ''; if (form.elements[k]) form.elements[k].value = ''; });
      desenhar();
    });
    desenhar();
  },
};
