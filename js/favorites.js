// Favoritos: lista os restaurantes e destinos guardados no navegador.
import { carregarDestinos, carregarRestaurantes } from './data.js';
import { favoritos } from './selections.js';
import { cabecalhoPagina, carregando, estado, pagina } from './ui.js';
import { cartaoDestino, cartaoRestaurante, grade } from './cards.js';

const GRUPOS = [
  { tipo: 'restaurantes', titulo: 'Restaurantes', carregar: carregarRestaurantes, cartao: cartaoRestaurante },
  { tipo: 'destinos', titulo: 'Destinos', carregar: carregarDestinos, cartao: cartaoDestino },
];

export const paginaFavoritos = {
  titulo: 'Favoritos',
  async renderizar(raiz) {
    const topo = cabecalhoPagina({ rotulo: 'Seus lugares', iconeRotulo: 'coracao', titulo: 'Favoritos', descricao: 'Restaurantes e destinos que você guardou. Ficam salvos apenas neste navegador.' });
    if (!raiz.querySelector('.area--favoritos')) raiz.innerHTML = pagina('area--favoritos', topo + carregando());
    let grupos;
    try {
      grupos = await Promise.all(GRUPOS.map(async (g) => {
        const todos = await g.carregar();
        return { ...g, itens: favoritos(g.tipo).map((id) => todos.find((x) => x.id === id)).filter(Boolean) };
      }));
    } catch (erro) {
      raiz.innerHTML = pagina('area--favoritos', topo + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar os favoritos', texto: erro.message }));
      return;
    }
    const comItens = grupos.filter((g) => g.itens.length);
    raiz.innerHTML = pagina('area--favoritos', topo + (comItens.length
      ? comItens.map((g) => `<section class="secao-favoritos"><h2 class="subtitulo">${g.titulo} <span class="texto-suave">(${g.itens.length})</span></h2>${grade(g.itens, g.cartao)}</section>`).join('')
      : estado({ iconeNome: 'coracao', titulo: 'Nenhum favorito ainda', texto: 'Toque no coração de um restaurante ou destino para guardá-lo aqui.', acoes: [{ href: '#/restaurantes', rotulo: 'Ver restaurantes' }, { href: '#/viagens', rotulo: 'Ver destinos', variante: 'secundario' }] })));
  },
};
