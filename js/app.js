// Ponto de entrada: registra as rotas e inicia a aplicação.
import { iniciar, registrar } from './router.js';
import { paginaInicio } from './intent.js';
import { paginaRestaurantes } from './restaurants.js';
import { paginaViagens } from './travel.js';

const paginaNaoEncontrada = {
  titulo: 'Página não encontrada',
  renderizar(raiz) {
    raiz.innerHTML = '<h1>Página não encontrada</h1><p><a href="#/">Voltar ao início</a></p>';
  },
};

registrar('', paginaInicio);
registrar('restaurantes', paginaRestaurantes);
registrar('viagens', paginaViagens);
iniciar(document.getElementById('app'), paginaNaoEncontrada);
