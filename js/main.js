import * as router from './core/router.js';
import * as store from './core/store.js';
import { on, qs, qsa } from './core/dom.js';
import { CONFIG } from './config.js';
import { toast } from './components/ui.js';
import inicio from './pages/inicio.js';
import restaurantes from './pages/restaurantes.js';
import viagens from './pages/viagens.js';
import resultados from './pages/resultados.js';
import comparar from './pages/comparar.js';
import preferencias from './pages/preferencias.js';
import naoEncontrada from './pages/nao-encontrada.js';
import { restauranteDetalhe, destinoDetalhe } from './pages/detalhes.js';

const raizHtml = document.documentElement;
const temaSistema = () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro');

function aplicarEstado(s) {
  raizHtml.dataset.tema = s.prefs.tema || temaSistema();
  const total = store.totalComparacao();
  qsa('[data-contador-comparar]').forEach((el) => { el.textContent = total; el.hidden = total === 0; });
}

function atualizarBotoes(tipo, id) {
  qsa(`[data-tipo="${tipo}"][data-id="${CSS.escape(id)}"]`).forEach((b) => {
    if (b.dataset.acao === 'favoritar') {
      const v = store.ehFavorito(tipo, id);
      b.setAttribute('aria-pressed', v);
      b.querySelector('span').textContent = v ? 'Favorito' : 'Favoritar';
    } else if (b.dataset.acao === 'comparar') {
      const v = store.naComparacao(tipo, id);
      b.setAttribute('aria-pressed', v);
      b.querySelector('span').textContent = v ? 'Comparando' : 'Comparar';
    }
  });
}

function iniciarCabecalho() {
  const menu = qs('.topo__menu');
  const nav = qs('#nav-principal');
  const fechar = () => { nav.classList.remove('aberto'); menu.setAttribute('aria-expanded', 'false'); };
  menu.addEventListener('click', () => {
    const aberto = nav.classList.toggle('aberto');
    menu.setAttribute('aria-expanded', String(aberto));
  });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) fechar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });

  qs('[data-alternar-tema]').addEventListener('click', () => {
    store.setPref('tema', raizHtml.dataset.tema === 'escuro' ? 'claro' : 'escuro');
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => aplicarEstado(store.get()));
}

function iniciarAcoes() {
  on(document.body, 'click', '[data-acao]', (e, b) => {
    e.preventDefault();
    const { acao, tipo, id } = b.dataset;
    if (acao === 'favoritar') {
      toast(store.alternarFavorito(tipo, id) ? 'Adicionado aos favoritos.' : 'Removido dos favoritos.');
    } else if (acao === 'comparar') {
      const r = store.alternarComparacao(tipo, id);
      if (r === 'cheio') toast(`Limite de ${CONFIG.comparacaoMax} itens. Remova um em Comparar.`);
      else toast(r === 'adicionado' ? 'Adicionado à comparação.' : 'Removido da comparação.');
    }
    atualizarBotoes(tipo, id);
  });
}

function marcarNav(rota) {
  const ativa = rota === 'destinos' ? 'viagens' : rota;
  qsa('.nav a').forEach((a) => {
    if (a.dataset.rota === ativa) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

store.assinar(aplicarEstado);
aplicarEstado(store.get());
iniciarCabecalho();
iniciarAcoes();

router.registrar('', inicio);
router.registrar('restaurantes', restaurantes);
router.registrar('restaurantes/:id', restauranteDetalhe);
router.registrar('viagens', viagens);
router.registrar('viagens/:id', destinoDetalhe);
router.registrar('resultados', resultados);
router.registrar('comparar', comparar);
router.registrar('preferencias', preferencias);
router.naoEncontrada(naoEncontrada);
router.iniciar(qs('#conteudo'), { onMudar: marcarNav });
