// Ponto de entrada: registra as rotas, controla o menu e inicia a aplicação.
import { iniciar, registrar } from './router.js';
import { estado, pagina } from './ui.js';
import { paginaInicio } from './intent.js';
import { paginaRestaurantes, paginaRestauranteDetalhe } from './restaurants.js';
import { paginaViagens, paginaDestinoDetalhe } from './travel.js';
import { paginaResultados } from './recommendations.js';
import { paginaFavoritos } from './favorites.js';
import { paginaComparar } from './comparison.js';

const paginaNaoEncontrada = {
  titulo: 'Página não encontrada',
  renderizar(raiz) {
    raiz.innerHTML = pagina('', estado({
      iconeNome: 'busca',
      titulo: 'Página não encontrada',
      texto: 'O endereço acessado não existe.',
      acoes: [{ href: '#/', rotulo: 'Voltar ao início' }],
    }));
  },
};

const botaoMenu = document.querySelector('.topo__menu');
const nav = document.getElementById('nav-principal');

function abrirMenu(aberto) {
  nav.classList.toggle('aberto', aberto);
  botaoMenu.setAttribute('aria-expanded', String(aberto));
  botaoMenu.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
}
botaoMenu.addEventListener('click', () => abrirMenu(!nav.classList.contains('aberto')));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('aberto')) { abrirMenu(false); botaoMenu.focus(); }
});
document.addEventListener('click', (e) => {
  if (nav.classList.contains('aberto') && !e.target.closest('.topo')) abrirMenu(false);
});
matchMedia('(min-width: 761px)').addEventListener('change', () => abrirMenu(false));

function marcarNavegacao({ secao }) {
  abrirMenu(false);
  nav.querySelectorAll('[data-rota]').forEach((link) => {
    if (link.dataset.rota === secao) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

registrar('', paginaInicio);
registrar('restaurantes', paginaRestaurantes);
registrar('restaurantes/:id', paginaRestauranteDetalhe);
registrar('viagens', paginaViagens);
registrar('viagens/:id', paginaDestinoDetalhe);
registrar('resultados', paginaResultados);
registrar('favoritos', paginaFavoritos);
registrar('comparar', paginaComparar);
iniciar(document.getElementById('app'), { naoEncontrada: paginaNaoEncontrada, onMudar: marcarNavegacao });
