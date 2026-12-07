// Resultados: interpreta a intenção (modo local) e exibe as recomendações com pontuação e justificativas.
import { CONFIG } from './config.js';
import { descreverFiltros, pesquisar, ROTULOS_INTENCAO } from './search.js';
import { consultaMapaDoTexto, COZINHAS_INTENT, GOSTOS } from './places.js';
import { cabecalhoPagina, carregando, esc, estado, icone, normalizar, pagina } from './ui.js';
import { APELIDOS_ORIGEM } from './booking.js';
import { botaoAcao, cartaoDestino, cartaoRestaurante } from './cards.js';
import { registrarPesquisa } from './personalization.js';
import { recarregar } from './router.js';
import { carregarCidade, carregarIndice, CATEGORIAS_REAIS, detectarLocal, filtrarReais, GOSTO_DA_PREFERENCIA } from './real.js';
import { avisoReais, cartaoReal } from './real-restaurants.js';

const MAX_REAIS = 6;
// Seção de restaurantes reais (OpenStreetMap), separada das recomendações demonstrativas e sem pontuação.
async function preencherReais(caixa, texto, res) {
  const r = res.solicitacao.filters?.restaurant || {};
  const categoria = (r.category || []).find((c) => CATEGORIAS_REAIS[c]) || '';
  const gostos = [...new Set((r.additional_preferences || []).map((p) => GOSTO_DA_PREFERENCIA[p]).filter(Boolean))];
  try {
    const indice = await carregarIndice();
    const local = detectarLocal(texto, indice, res.localAgente);
    if (!caixa.isConnected) return;
    if (!local) {
      caixa.innerHTML = `<div class="mapa-cta">${icone('local')}<div><strong>Restaurantes reais</strong><p>Cite ${esc(indice.map((c) => c.nome).join(', ').replace(/, ([^,]*)$/, ' ou $1'))}, ou um bairro delas, para ver restaurantes de verdade do OpenStreetMap.</p></div><a class="btn btn--secundario" href="#/restaurantes-reais${categoria ? `?categoria=${categoria}` : ''}">Ver restaurantes reais</a></div>`;
      return;
    }
    const { cidade, bairro } = local;
    const dados = await carregarCidade(cidade.id);
    if (!caixa.isConnected) return;
    const lista = filtrarReais(dados.itens, { categoria, bairro, gostos });
    const params = new URLSearchParams(Object.entries({ cidade: cidade.id, categoria, bairro, gosto: gostos[0] || '' }).filter(([, v]) => v)).toString();
    const onde = bairro ? `${bairro}, ${cidade.nome}` : cidade.nome;
    caixa.innerHTML = `<h2 class="subtitulo" id="res-reais">Restaurantes reais em ${esc(onde)} <span class="texto-suave">(${lista.length.toLocaleString('pt-BR')} ${lista.length === 1 ? 'encontrado' : 'encontrados'})</span></h2>
      ${avisoReais(dados.meta)}
      ${lista.length ? `<div class="grade-cartoes">${lista.slice(0, MAX_REAIS).map((x) => cartaoReal(x, cidade.nome)).join('')}</div>` : '<p class="texto-suave">Nenhum restaurante real com esses critérios no OpenStreetMap. Muitos lugares não informam cozinha ou características.</p>'}
      <p class="texto-suave resultados__mais">${lista.length > MAX_REAIS ? `Mostrando ${MAX_REAIS} de ${lista.length.toLocaleString('pt-BR')}. ` : ''}<a href="#/restaurantes-reais?${esc(params)}">Ver e filtrar restaurantes reais em ${esc(cidade.nome)}</a></p>`;
  } catch (erro) {
    if (caixa.isConnected) caixa.innerHTML = `<p class="resultados__aviso">${icone('alerta')}Não foi possível carregar os restaurantes reais (${esc(erro.message)}).</p>`;
  }
}

function blocoCompatibilidade(res, tipo) {
  const nivel = res.pontuacao === null ? 'neutra' : res.pontuacao >= 85 ? 'alta' : res.pontuacao >= CONFIG.recomendacao.pontuacaoMinima ? 'media' : 'baixa';
  const selo = res.pontuacao === null ? 'Sem critérios específicos' : `${res.pontuacao}% compatível`;
  return `<div class="compat compat--${nivel}">
    <p class="compat__pontuacao">${selo}</p>
    <p class="visualmente-oculto">${esc(res.justificativa)}</p>
    ${res.atendidos.length || res.naoAtendidos.length ? `<ul class="compat__lista">
      ${res.atendidos.map((a) => `<li class="compat__ok">${icone('check')}<span>${esc(a.texto)}</span></li>`).join('')}
      ${res.naoAtendidos.map((n) => `<li class="compat__nao">${icone(n.parcial ? 'alerta' : 'fechar')}<span>${esc(n.texto)}${n.parcial ? ' (parcial)' : ''}</span></li>`).join('')}
    </ul>` : ''}
    ${res.personalizacao?.motivos.length ? `<p class="compat__personal">${icone('ajustes')}<span>${esc(res.personalizacao.motivos.join(' · '))}</span></p>` : ''}
    ${botaoAcao('gostei', tipo, res.item) ? `<div class="compat__feedback">${botaoAcao('gostei', tipo, res.item)}${botaoAcao('nao-gostei', tipo, res.item)}</div>` : ''}
  </div>`;
}

const PEDE_PRECO = /passage|\bvoos?\b|aere|hote(l|is)|hosped|reserv|mais barat|menor preco/;
// Origem ("saindo de Recife") e mês citados no pedido, para abrir Passagens e hotéis já preenchido.
export function paramsViagem(texto, filters = {}) {
  const t = normalizar(texto);
  const p = new URLSearchParams();
  const origem = Object.entries(APELIDOS_ORIGEM).find(([, a]) => new RegExp(`\\b(saindo|partindo|voando|indo)? ?(de|do|da) (${a})\\b`).test(t) && !new RegExp(`\\b(para|pra|em) (${a})\\b`).test(t));
  if (origem) p.set('origem', origem[0]);
  const mes = (filters.travel?.additional_preferences || []).map((x) => /^mes-(\d{1,2})$/.exec(x)?.[1]).find(Boolean);
  if (mes) p.set('mes', mes);
  return p.toString();
}

function secao(titulo, dominio, cartao, rota, tipo) {
  if (!dominio) return '';
  const aviso = dominio.apenasProximos
    ? `<p class="resultados__aviso">${icone('alerta')}Nenhuma opção atende bem a todos os critérios. ${dominio.itens.length ? 'Estas são as mais próximas:' : ''}</p>`
    : '';
  const corpo = dominio.itens.length
    ? `<div class="grade-cartoes">${dominio.itens.map((res) => cartao(res.item, blocoCompatibilidade(res, tipo))).join('')}</div>`
    : `<p class="texto-suave">Nenhum registro compatível nos dados de demonstração.</p>`;
  const mais = dominio.total > dominio.itens.length ? `<p class="texto-suave resultados__mais">Mostrando ${dominio.itens.length} de ${dominio.total} compatíveis. <a href="#/${rota}">Ver todos em ${titulo}</a></p>` : '';
  return `<section class="resultados__secao" aria-labelledby="res-${rota}">
    <h2 class="subtitulo" id="res-${rota}">${titulo} <span class="texto-suave">(${dominio.apenasProximos ? 0 : dominio.total} ${(dominio.apenasProximos ? 0 : dominio.total) === 1 ? 'compatível' : 'compatíveis'})</span></h2>
    ${aviso}${corpo}${mais}
  </section>`;
}

const formulario = (texto) => `<form class="painel resultados__form" data-refinar>
    <label for="refinar" class="rotulo">Sua intenção</label>
    <div class="resultados__campo">
      <input id="refinar" name="q" type="search" value="${esc(texto)}" maxlength="${CONFIG.ia.maxCaracteres}" autocomplete="off" />
      <button type="submit" class="btn">${icone('busca')}Encontrar</button>
    </div>
  </form>`;

export const paginaResultados = {
  titulo: 'Resultados',
  async renderizar(raiz, { consulta }) {
    const texto = (consulta.get('q') || '').trim().slice(0, CONFIG.ia.maxCaracteres);
    const topo = cabecalhoPagina({ rotulo: 'Resultados', iconeRotulo: 'faisca', titulo: 'Resultados' });
    if (!texto) {
      raiz.innerHTML = pagina('area--resultados', topo + estado({ iconeNome: 'escrever', titulo: 'Nenhuma intenção informada', texto: 'Escreva o que você procura na página inicial para ver os resultados.', acoes: [{ href: '#/', rotulo: 'Escrever intenção' }] }));
      return;
    }
    raiz.innerHTML = pagina('area--resultados', topo + formulario(texto) + carregando('Interpretando sua intenção…'));
    const hash = location.hash;
    const controle = new AbortController();
    const sair = () => { if (location.hash !== hash) controle.abort(); };
    window.addEventListener('hashchange', sair, { once: true });
    let res;
    try {
      res = await pesquisar(texto, {
        signal: controle.signal,
        aoConsultarIA: () => {
          const espera = raiz.querySelector('.carregando');
          if (!espera) return;
          espera.querySelector('p').textContent = 'Consultando o agente de IA do INTENT…';
          espera.insertAdjacentHTML('beforeend', '<button type="button" class="btn btn--secundario btn--pequeno" data-cancelar-ia>Cancelar e usar a interpretação local</button>');
          espera.querySelector('[data-cancelar-ia]').addEventListener('click', () => controle.abort(), { once: true });
        },
      });
    } catch (erro) {
      if (location.hash !== hash) return;
      raiz.innerHTML = pagina('area--resultados', topo + formulario(texto) + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível buscar recomendações', texto: erro.message }));
      return;
    } finally {
      window.removeEventListener('hashchange', sair);
    }
    if (location.hash !== hash) return;
    registrarPesquisa(texto, res.solicitacao);
    const ajustada = [res.restaurantes, res.destinos].some((d) => d?.itens.some((x) => x.personalizacao?.bonus));
    const avisoPersonal = res.personalizado
      ? `<p class="personal-aviso">${icone('ajustes')}<span>${ajustada ? 'Ordem ajustada pelas suas preferências locais' : 'Personalização ativa, sem sinais suficientes para mudar a ordem'} (estimativa demonstrativa). <a href="#/preferencias">Gerenciar preferências</a></span></p>`
      : '';
    const filtros = descreverFiltros(res.solicitacao.filters);
    const paramsMapa = consultaMapaDoTexto(texto, res.solicitacao);
    let chamadaMapa = '';
    if (paramsMapa) {
      const pm = new URLSearchParams(paramsMapa);
      const criterios = [COZINHAS_INTENT[pm.get('cozinha')]?.rotulo, ...(pm.get('gostos') || '').split(',').filter(Boolean).map((g) => GOSTOS[g].rotulo), pm.get('aberto') ? 'aberto agora' : ''].filter(Boolean);
      chamadaMapa = `<div class="mapa-cta">${icone('local')}<div><strong>Lugares reais perto de você</strong><p>${criterios.length ? `Com ${esc(criterios.join(', ').toLowerCase())}. ` : ''}Veja no mapa lugares reais do OpenStreetMap ao seu redor. Os resultados abaixo são demonstrativos.</p></div><a class="btn" href="#/mapa?${esc(paramsMapa)}">Ver no mapa</a></div>`;
    }
    const interpretacao = `<div class="interpretacao" aria-label="Como o INTENT entendeu">
      <p class="interpretacao__tipo"><span class="selo">${esc(ROTULOS_INTENCAO[res.intent])}</span><span class="texto-suave">${res.origem === 'ia' ? 'Interpretado pelo agente de IA do INTENT' : 'Interpretação local por palavras-chave (modo demonstrativo)'}</span></p>
      ${res.reserva ? `<p class="resultados__aviso" role="status">${icone('alerta')}O agente de IA não pôde ser usado (${esc(res.reserva.mensagem.replace(/\.$/, ''))}). Mostrando a interpretação local.</p>` : ''}
      ${res.origem === 'ia' && res.mensagemAgente ? `<p class="interpretacao__mensagem">${esc(res.mensagemAgente)}</p>` : ''}
      ${res.perfilEnviado ? '<p class="texto-suave">O agente recebeu um resumo das suas preferências locais para completar o que você não especificou. <a href="#/preferencias">Gerenciar</a></p>' : ''}
      ${filtros.length ? `<dl class="interpretacao__filtros">${filtros.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '<p class="texto-suave">Nenhum critério específico identificado.</p>'}
    </div>`;
    let corpo;
    if (res.intent === 'clarification_required') {
      const e = res.esclarecimento;
      corpo = `<div class="estado"><span class="estado__icone">${icone('escrever')}</span><h2>${esc(e.question)}</h2>
        <p>Experimente uma destas frases:</p>
        <ul class="chips">${e.suggestions.map((s) => `<li><a class="chip" href="#/resultados?q=${encodeURIComponent(s)}">${esc(s)}</a></li>`).join('')}</ul></div>`;
    } else {
      const reais = res.intent === 'travel_search' ? '' : '<section class="resultados__secao" aria-labelledby="res-reais" data-reais><p class="texto-suave">Procurando restaurantes reais…</p></section>';
      corpo = reais + secao('Restaurantes demonstrativos', res.restaurantes, cartaoRestaurante, 'restaurantes', 'restaurantes') + secao('Viagens', res.destinos, cartaoDestino, 'viagens', 'destinos');
    }
    raiz.innerHTML = pagina('area--resultados', `${topo}${formulario(texto)}${chamadaMapa}${res.intent === 'clarification_required' ? '' : interpretacao + avisoPersonal}${corpo}
      <p class="nota-rodape">A pontuação de compatibilidade vale só para os dados demonstrativos e considera somente os critérios identificados no seu texto. Os restaurantes reais vêm do OpenStreetMap e não têm pontuação, nota nem preço.</p>`);
    const viagem = paramsViagem(texto, res.solicitacao.filters);
    raiz.querySelectorAll('[data-reservar-viagem]').forEach((a) => { if (viagem) a.href += `?${viagem}`; });
    const primeiro = raiz.querySelector('[data-reservar-viagem]');
    if (primeiro && PEDE_PRECO.test(normalizar(texto))) {
      const nome = primeiro.closest('.cartao').querySelector('.cartao__titulo').textContent.trim();
      raiz.querySelector('.interpretacao')?.insertAdjacentHTML('afterend', `<div class="mapa-cta">${icone('viagem')}<div><strong>Passagens e hotéis para ${esc(nome)}</strong><p>Veja voos e hospedagens do mais barato ao mais caro e os dias mais baratos para ir. Preços e pagamento são simulados.</p></div><a class="btn" href="${esc(primeiro.getAttribute('href'))}">Ver preços</a></div>`);
    }
    const caixaReais = raiz.querySelector('[data-reais]');
    if (caixaReais) preencherReais(caixaReais, texto, res);
    raiz.querySelector('[data-refinar]').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = e.target.elements.q.value.trim();
      if (!q) return;
      const destino = `#/resultados?q=${encodeURIComponent(q)}`;
      if (location.hash === destino) recarregar();
      else location.hash = destino;
    });
  },
};
