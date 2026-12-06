// Página inicial e captura da intenção do usuário.
// A interpretação (modo demonstrativo e conectado) será implementada em etapa própria.
import { CONFIG } from './config.js';
import { esc, icone } from './ui.js';
import { navegar } from './router.js';

const SUGESTOES = [
  'Restaurante italiano com preço acessível para jantar',
  'Um lugar romântico para jantar a dois',
  'Viagem de praia com calor e barata',
  'Destino na Europa com cultura e gastronomia',
  'Café da manhã vegetariano',
];

const PASSOS = [
  { icone: 'escrever', titulo: 'Escreva do seu jeito', texto: 'Conte o que você procura com as suas palavras, sem filtros nem formulários.' },
  { icone: 'faisca', titulo: 'O INTENT interpreta', texto: 'Seu texto vira critérios claros: tipo de lugar, preço, ocasião, clima ou região.' },
  { icone: 'alvo', titulo: 'Você decide', texto: 'Veja opções compatíveis, compare lado a lado e guarde as que mais gostou.' },
];

export const paginaInicio = {
  titulo: '',
  renderizar(raiz, { consulta }) {
    const max = CONFIG.api.maxCaracteres;
    const inicial = (consulta.get('q') || '').slice(0, max);
    raiz.innerHTML = `
      <section class="hero" aria-labelledby="titulo-inicio">
        <div class="container hero__inner">
          <h1 id="titulo-inicio">O que você tem em <span class="realce">mente?</span></h1>
          <p class="hero__sub">Sua intenção, transformada em ação.</p>

          <form class="intencao" novalidate>
            <label class="visualmente-oculto" for="campo-intencao">Descreva o que você deseja</label>
            <textarea id="campo-intencao" class="intencao__campo" name="q" maxlength="${max}" rows="3"
              placeholder="Ex.: quero um restaurante italiano com preço acessível para jantar"
              aria-describedby="intencao-contador intencao-erro">${esc(inicial)}</textarea>
            <div class="intencao__rodape">
              <div class="intencao__info">
                <span id="intencao-contador" aria-live="off">0/${max}</span>
                <span id="intencao-erro" class="intencao__erro" aria-live="polite"></span>
              </div>
              <button class="btn btn--grande" type="submit">${icone('busca')}Encontrar</button>
            </div>
          </form>

          <div class="sugestoes">
            <span class="sugestoes__titulo" id="titulo-sugestoes">Experimente</span>
            <ul class="chips" aria-labelledby="titulo-sugestoes">
              ${SUGESTOES.map((s) => `<li><button class="chip" type="button" aria-pressed="false" data-sugestao="${esc(s)}">${esc(s)}</button></li>`).join('')}
            </ul>
          </div>
        </div>
      </section>

      <section class="secao" aria-labelledby="titulo-acessos">
        <div class="container">
          <div class="secao__titulo">
            <h2 id="titulo-acessos">Por onde começar</h2>
            <p>Prefere explorar? Vá direto para a área que você quer.</p>
          </div>
          <div class="acessos">
            <a class="acesso acesso--restaurantes" href="#/restaurantes">
              <span class="acesso__icone">${icone('restaurante')}</span>
              <h3>Restaurantes</h3>
              <p>Encontre onde comer por cozinha, preço e ocasião.</p>
              <span class="acesso__cta">Explorar restaurantes ${icone('seta')}</span>
            </a>
            <a class="acesso acesso--viagens" href="#/viagens">
              <span class="acesso__icone">${icone('viagem')}</span>
              <h3>Viagens</h3>
              <p>Descubra destinos pelo tipo de viagem, clima e orçamento.</p>
              <span class="acesso__cta">Explorar viagens ${icone('seta')}</span>
            </a>
          </div>
        </div>
      </section>

      <section class="secao proposta" aria-labelledby="titulo-proposta">
        <div class="container">
          <div class="secao__titulo">
            <h2 id="titulo-proposta">Transformar intenção em ação.</h2>
            <p>O INTENT encurta o caminho entre o que você quer e a escolha certa.</p>
          </div>
          <ol class="passos">
            ${PASSOS.map((p) => `<li class="passo"><span class="passo__icone">${icone(p.icone)}</span><h3>${esc(p.titulo)}</h3><p>${esc(p.texto)}</p></li>`).join('')}
          </ol>
          <p class="proposta__nota">Esta versão usa dados de demonstração. Restaurantes, endereços e avaliações são fictícios.</p>
        </div>
      </section>`;

    const form = raiz.querySelector('.intencao');
    const campo = form.querySelector('textarea');
    const contador = form.querySelector('#intencao-contador');
    const erro = form.querySelector('#intencao-erro');
    const chips = [...raiz.querySelectorAll('[data-sugestao]')];

    const atualizar = () => {
      contador.textContent = `${campo.value.length}/${max}`;
      chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.sugestao === campo.value.trim())));
      if (campo.value.trim()) limparErro();
    };
    const limparErro = () => { erro.textContent = ''; form.dataset.invalido = 'false'; campo.removeAttribute('aria-invalid'); };

    campo.addEventListener('input', atualizar);
    campo.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) form.requestSubmit();
    });
    chips.forEach((chip) => chip.addEventListener('click', () => {
      campo.value = chip.dataset.sugestao;
      atualizar();
      campo.focus();
    }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const texto = campo.value.trim();
      if (!texto) {
        erro.textContent = 'Escreva o que você procura para continuar.';
        form.dataset.invalido = 'true';
        campo.setAttribute('aria-invalid', 'true');
        campo.focus();
        return;
      }
      navegar(`resultados?q=${encodeURIComponent(texto)}`);
    });
    atualizar();
  },
};
