// Resultados: interpreta a intenção (modo local) e exibe as recomendações com pontuação e justificativas.
import { CONFIG } from './config.js';
import { descreverFiltros, pesquisar, ROTULOS_INTENCAO } from './search.js';
import { cabecalhoPagina, carregando, esc, estado, icone, pagina } from './ui.js';
import { cartaoDestino, cartaoRestaurante } from './cards.js';

function blocoCompatibilidade(res) {
  const nivel = res.pontuacao === null ? 'neutra' : res.pontuacao >= 85 ? 'alta' : res.pontuacao >= CONFIG.recomendacao.pontuacaoMinima ? 'media' : 'baixa';
  const selo = res.pontuacao === null ? 'Sem critérios específicos' : `${res.pontuacao}% compatível`;
  return `<div class="compat compat--${nivel}">
    <p class="compat__pontuacao">${selo}</p>
    <p class="visualmente-oculto">${esc(res.justificativa)}</p>
    ${res.atendidos.length || res.naoAtendidos.length ? `<ul class="compat__lista">
      ${res.atendidos.map((a) => `<li class="compat__ok">${icone('check')}<span>${esc(a.texto)}</span></li>`).join('')}
      ${res.naoAtendidos.map((n) => `<li class="compat__nao">${icone(n.parcial ? 'alerta' : 'fechar')}<span>${esc(n.texto)}${n.parcial ? ' (parcial)' : ''}</span></li>`).join('')}
    </ul>` : ''}
  </div>`;
}

function secao(titulo, dominio, cartao, rota) {
  if (!dominio) return '';
  const aviso = dominio.apenasProximos
    ? `<p class="resultados__aviso">${icone('alerta')}Nenhuma opção atende bem a todos os critérios. ${dominio.itens.length ? 'Estas são as mais próximas:' : ''}</p>`
    : '';
  const corpo = dominio.itens.length
    ? `<div class="grade-cartoes">${dominio.itens.map((res) => cartao(res.item, blocoCompatibilidade(res))).join('')}</div>`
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
    const filtros = descreverFiltros(res.solicitacao.filters);
    const interpretacao = `<div class="interpretacao" aria-label="Como o INTENT entendeu">
      <p class="interpretacao__tipo"><span class="selo">${esc(ROTULOS_INTENCAO[res.intent])}</span><span class="texto-suave">${res.origem === 'ia' ? 'Interpretado pelo agente de IA do INTENT' : 'Interpretação local por palavras-chave (modo demonstrativo)'}</span></p>
      ${res.reserva ? `<p class="resultados__aviso" role="status">${icone('alerta')}O agente de IA não pôde ser usado (${esc(res.reserva.mensagem.replace(/\.$/, ''))}). Mostrando a interpretação local.</p>` : ''}
      ${res.origem === 'ia' && res.mensagemAgente ? `<p class="interpretacao__mensagem">${esc(res.mensagemAgente)}</p>` : ''}
      ${filtros.length ? `<dl class="interpretacao__filtros">${filtros.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '<p class="texto-suave">Nenhum critério específico identificado.</p>'}
    </div>`;
    let corpo;
    if (res.intent === 'clarification_required') {
      const e = res.esclarecimento;
      corpo = `<div class="estado"><span class="estado__icone">${icone('escrever')}</span><h2>${esc(e.question)}</h2>
        <p>Experimente uma destas frases:</p>
        <ul class="chips">${e.suggestions.map((s) => `<li><a class="chip" href="#/resultados?q=${encodeURIComponent(s)}">${esc(s)}</a></li>`).join('')}</ul></div>`;
    } else {
      corpo = secao('Restaurantes', res.restaurantes, cartaoRestaurante, 'restaurantes') + secao('Viagens', res.destinos, cartaoDestino, 'viagens');
    }
    raiz.innerHTML = pagina('area--resultados', `${topo}${formulario(texto)}${res.intent === 'clarification_required' ? '' : interpretacao}${corpo}
      <p class="nota-rodape">Recomendações calculadas apenas com os dados demonstrativos do INTENT. A pontuação considera somente os critérios identificados no seu texto.</p>`);
    raiz.querySelector('[data-refinar]').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = e.target.elements.q.value.trim();
      if (q) location.hash = `#/resultados?q=${encodeURIComponent(q)}`;
    });
  },
};
