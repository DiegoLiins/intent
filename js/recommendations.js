// Resultados: interpreta a intenção (modo local) e exibe as recomendações com pontuação e justificativas.
import { CONFIG } from './config.js';
import { descreverFiltros, pesquisar, ROTULOS_INTENCAO } from './search.js';
import { consultaMapaDoTexto, COZINHAS_INTENT, GOSTOS } from './places.js';
import { cabecalhoPagina, carregando, esc, estado, icone, pagina } from './ui.js';
import { botaoAcao, cartaoDestino, cartaoRestaurante } from './cards.js';
import { registrarPesquisa } from './personalization.js';
import { recarregar } from './router.js';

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
      corpo = secao('Restaurantes', res.restaurantes, cartaoRestaurante, 'restaurantes', 'restaurantes') + secao('Viagens', res.destinos, cartaoDestino, 'viagens', 'destinos');
    }
    raiz.innerHTML = pagina('area--resultados', `${topo}${formulario(texto)}${chamadaMapa}${res.intent === 'clarification_required' ? '' : interpretacao + avisoPersonal}${corpo}
      <p class="nota-rodape">Recomendações calculadas apenas com os dados demonstrativos do INTENT. A pontuação considera somente os critérios identificados no seu texto.</p>`);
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
