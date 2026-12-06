import { esc, on, qs } from '../core/dom.js';
import { navegar } from '../core/router.js';
import { CONFIG } from '../config.js';
import { modoAtual } from '../services/intent-service.js';

export const EXEMPLOS = [
  'Quero encontrar um restaurante italiano com preço acessível para jantar.',
  'Um lugar romântico para jantar a dois',
  'Viagem de praia com calor e barata',
  'Destino na Europa com cultura e gastronomia',
  'Café da manhã vegetariano',
];

export function formIntencao(valor = '', { grande = true } = {}) {
  return `<form class="intencao${grande ? ' intencao--grande' : ''}" data-form-intencao>
    <label class="visualmente-oculto" for="campo-intencao">Descreva o que você procura</label>
    <textarea id="campo-intencao" name="texto" rows="${grande ? 3 : 2}" maxlength="${CONFIG.api.maxCaracteres}"
      placeholder="Ex.: quero um restaurante italiano barato para jantar" required>${esc(valor)}</textarea>
    <div class="intencao__rodape">
      <span class="intencao__modo">${modoAtual() === 'conectado' ? 'Conectado à IA' : 'Modo demonstrativo'} · <a href="#/preferencias">alterar</a></span>
      <button class="btn btn--grande" type="submit">Encontrar</button>
    </div>
    <p class="intencao__erro" role="alert" hidden>Escreva o que você procura.</p>
  </form>`;
}

export function ligarFormIntencao(raiz) {
  const enviar = (texto) => navegar(`resultados?q=${encodeURIComponent(texto.trim())}`);
  const offs = [
    on(raiz, 'submit', '[data-form-intencao]', (e, form) => {
      e.preventDefault();
      const texto = form.texto.value.trim();
      qs('.intencao__erro', form).hidden = Boolean(texto);
      if (texto) enviar(texto);
      else form.texto.focus();
    }),
    on(raiz, 'keydown', '[data-form-intencao] textarea', (e, campo) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); campo.form.requestSubmit(); }
    }),
    on(raiz, 'click', '[data-exemplo]', (e, btn) => enviar(btn.dataset.exemplo)),
  ];
  return () => offs.forEach((f) => f());
}

export default {
  titulo: '',
  montar(raiz) {
    raiz.innerHTML = `<section class="hero">
      <div class="container hero__inner">
        <h1>O que você tem em <span class="realce">mente?</span></h1>
        <p class="hero__sub">Transformar intenção em ação. Escreva do seu jeito e o INTENT organiza as opções.</p>
        ${formIntencao()}
        <div class="exemplos" aria-label="Exemplos de busca">
          ${EXEMPLOS.map((t) => `<button class="chip" type="button" data-exemplo="${esc(t)}">${esc(t)}</button>`).join('')}
        </div>
      </div>
    </section>
    <section class="container acessos">
      <a class="acesso acesso--restaurantes" href="#/restaurantes">
        <h2>Restaurantes</h2><p>Busque por cozinha, preço e refeição.</p><span>Explorar →</span>
      </a>
      <a class="acesso acesso--viagens" href="#/viagens">
        <h2>Viagens</h2><p>Descubra destinos por tipo, clima e região.</p><span>Explorar →</span>
      </a>
    </section>`;
    return ligarFormIntencao(raiz);
  },
};
