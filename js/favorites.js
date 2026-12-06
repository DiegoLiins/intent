// Favoritos: restaurantes e destinos salvos no navegador. A ação de favoritar será implementada nas próximas etapas.
import { cabecalhoPagina, estado, pagina } from './ui.js';

export const paginaFavoritos = {
  titulo: 'Favoritos',
  renderizar(raiz) {
    raiz.innerHTML = pagina('area--favoritos', cabecalhoPagina({
      rotulo: 'Seus lugares', iconeRotulo: 'coracao', titulo: 'Favoritos',
      descricao: 'Restaurantes e destinos que você guardar aparecem aqui, salvos apenas neste navegador.',
    }) + estado({
      iconeNome: 'coracao',
      titulo: 'Nenhum favorito ainda',
      texto: 'A opção de favoritar será adicionada junto com as listagens de restaurantes e viagens.',
      acoes: [
        { href: '#/restaurantes', rotulo: 'Ver restaurantes', variante: 'secundario' },
        { href: '#/viagens', rotulo: 'Ver viagens', variante: 'secundario' },
      ],
    }));
  },
};
