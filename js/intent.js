// Página inicial e interpretação da intenção do usuário (modo demonstrativo e conectado).
// O campo de intenção e o interpretador serão implementados nas próximas etapas.
import { CONFIG } from './config.js';

export const paginaInicio = {
  titulo: '',
  renderizar(raiz) {
    raiz.innerHTML = `<section class="inicio">
      <h1>O que você tem em <span class="realce">mente?</span></h1>
      <p>${CONFIG.slogan}</p>
      <div class="aviso"><p>Estrutura inicial. As funcionalidades serão adicionadas nas próximas etapas.</p></div>
    </section>`;
  },
};
