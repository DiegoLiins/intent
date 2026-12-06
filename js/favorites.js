// Favoritos: lista os itens guardados no navegador.
import { carregarRestaurantes } from './data.js';
import { favoritos } from './selections.js';
import { cabecalhoPagina, carregando, estado, pagina } from './ui.js';
import { cartaoRestaurante, grade } from './cards.js';

export const paginaFavoritos = {
  titulo: 'Favoritos',
  async renderizar(raiz) {
    const topo = cabecalhoPagina({ rotulo: 'Seus lugares', iconeRotulo: 'coracao', titulo: 'Favoritos', descricao: 'Restaurantes que você guardou. Ficam salvos apenas neste navegador.' });
    if (!raiz.querySelector('.area--favoritos')) raiz.innerHTML = pagina('area--favoritos', topo + carregando());
    let restaurantes;
    try {
      const ids = favoritos('restaurantes');
      const todos = await carregarRestaurantes();
      restaurantes = ids.map((id) => todos.find((r) => r.id === id)).filter(Boolean);
    } catch (erro) {
      raiz.innerHTML = pagina('area--favoritos', topo + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar os favoritos', texto: erro.message }));
      return;
    }
    raiz.innerHTML = pagina('area--favoritos', topo + (restaurantes.length
      ? `<h2 class="subtitulo">Restaurantes <span class="texto-suave">(${restaurantes.length})</span></h2>${grade(restaurantes, cartaoRestaurante)}`
      : estado({ iconeNome: 'coracao', titulo: 'Nenhum favorito ainda', texto: 'Toque no coração de um restaurante para guardá-lo aqui.', acoes: [{ href: '#/restaurantes', rotulo: 'Ver restaurantes' }] })));
  },
};
