import { esc, on, qs } from '../core/dom.js';
import { navegar } from '../core/router.js';
import * as dados from '../services/data-service.js';
import { buscar } from '../services/intent-service.js';
import { combinar, contarCriterios } from '../services/matcher.js';
import { descrever } from '../services/local-interpreter.js';
import { rotulo, precoTexto } from '../services/vocabulario.js';
import * as ui from '../components/ui.js';
import { cardRestaurante, cardDestino } from '../components/cards.js';
import { formIntencao, ligarFormIntencao, EXEMPLOS } from './inicio.js';

function chips(dominio, c) {
  const lista = [];
  const add = (campo, valor, texto) => lista.push(`<button class="chip chip--criterio" type="button" data-remover="${esc(campo)}" data-valor="${esc(valor)}" aria-label="Remover critério ${esc(texto)}">${esc(texto)} <span aria-hidden="true">×</span></button>`);
  for (const [campo, v] of Object.entries(c)) {
    if (Array.isArray(v)) v.forEach((x) => add(campo, x, rotulo(dominio, campo, x)));
    else if (v) {
      const textos = { precoMax: `Até ${precoTexto(v)}`, precoMin: `A partir de ${precoTexto(v)}`, custoMax: `Custo até ${precoTexto(v)}`, custoMin: `Custo a partir de ${precoTexto(v)}`, diasMax: `Até ${v} dias` };
      add(campo, '', textos[campo] || `${campo}: ${v}`);
    }
  }
  return lista.join('');
}

export default {
  titulo: 'Resultados',
  async montar(raiz, ctx) {
    const texto = (ctx.query.get('q') || '').trim();
    let controlador = null;
    let atual = null;

    raiz.innerHTML = `<section class="container">
      <header class="cabecalho-pagina"><h1>Resultados</h1></header>
      ${formIntencao(texto, { grande: false })}
      <div data-saida></div>
    </section>`;
    const saida = qs('[data-saida]', raiz);

    const desenharResultados = async () => {
      const { dominio, criterios } = atual;
      if (dominio === 'indefinido') {
        saida.innerHTML = ui.vazio('Não entendi se é restaurante ou viagem', 'Tente incluir palavras como "restaurante", "jantar", "viagem" ou "destino".',
          `<div class="exemplos">${EXEMPLOS.slice(0, 3).map((t) => `<button class="chip" type="button" data-exemplo="${esc(t)}">${esc(t)}</button>`).join('')}</div>`);
        return;
      }
      const catalogo = await dados.catalogo();
      const itens = dominio === 'restaurantes' ? catalogo.restaurantes : catalogo.destinos;
      const res = combinar(dominio, criterios, itens, atual.recomendacoes);
      const card = dominio === 'restaurantes' ? cardRestaurante : cardDestino;
      const exatos = res.filter((r) => r.compatibilidade === 100).length;
      const origem = atual.origem === 'ia'
        ? `<span class="selo selo--ia">Interpretado pela IA${atual.confianca != null ? ` · confiança ${Math.round(atual.confianca * 100)}%` : ''}</span>`
        : '<span class="selo selo--demo">Interpretação demonstrativa</span>';

      saida.innerHTML = `
        ${atual.aviso ? `<p class="alerta" role="status">${esc(atual.aviso)}</p>` : ''}
        <div class="interpretacao">
          <div class="interpretacao__topo">${origem}<span class="interpretacao__dominio">${dominio === 'restaurantes' ? 'Restaurantes' : 'Viagens'}</span></div>
          <p class="interpretacao__resumo">${esc(atual.resumo)}</p>
          ${contarCriterios(criterios) ? `<div class="chips" aria-label="Critérios identificados">${chips(dominio, criterios)}</div><p class="dica">Clique em um critério para removê-lo.</p>` : '<p class="dica">Nenhum critério específico identificado: mostrando todas as opções.</p>'}
        </div>
        <p class="contagem">${res.length} ${res.length === 1 ? 'opção' : 'opções'}${contarCriterios(criterios) ? ` · ${exatos} com 100% de compatibilidade` : ''}</p>
        <div class="grade">${res.length ? res.map((r) => card(r.item, r)).join('') : ui.vazio('Nenhuma opção compatível', 'Remova algum critério ou reformule a busca.')}</div>`;
    };

    const executar = async () => {
      controlador?.abort();
      controlador = new AbortController();
      const meu = controlador;
      saida.innerHTML = ui.carregando('Interpretando sua intenção…', { cancelar: true });
      try {
        atual = await buscar(texto, { signal: meu.signal });
        if (meu !== controlador) return;
        await desenharResultados();
      } catch (e) {
        if (meu !== controlador) return;
        if (e.tipo === 'cancelado') {
          saida.innerHTML = ui.vazio('Busca cancelada', 'Você pode tentar novamente ou mudar o texto.', '<button class="btn" type="button" data-tentar>Tentar novamente</button>');
        } else {
          saida.innerHTML = ui.erro(e.message);
        }
      }
    };

    const offs = [
      ligarFormIntencao(raiz),
      on(raiz, 'click', '[data-cancelar]', () => controlador?.abort()),
      on(raiz, 'click', '[data-tentar]', executar),
      on(raiz, 'click', '[data-remover]', (e, btn) => {
        const { remover: campo, valor } = btn.dataset;
        const c = { ...atual.criterios };
        if (Array.isArray(c[campo])) c[campo] = c[campo].filter((v) => v !== valor);
        else delete c[campo];
        atual = { ...atual, criterios: c, recomendacoes: [], resumo: descrever(atual.dominio, c) };
        desenharResultados();
      }),
    ];

    if (!texto) {
      ctx.semFoco = true;
      qs('textarea', raiz).focus();
      saida.innerHTML = ui.vazio('Escreva o que você procura', 'Descreva um restaurante ou uma viagem e clique em Encontrar.');
    } else {
      executar();
    }
    return () => { controlador?.abort(); controlador = null; offs.forEach((f) => f()); };
  },
};
