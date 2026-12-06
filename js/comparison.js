// Comparação lado a lado de restaurantes e destinos (até CONFIG.comparacaoMax por tipo).
// A seleção e a tabela comparativa serão implementadas na etapa de comparação.
import { CONFIG } from './config.js';
import { cabecalhoPagina, estado, pagina } from './ui.js';

export const paginaComparar = {
  titulo: 'Comparar',
  renderizar(raiz) {
    raiz.innerHTML = pagina('area--comparar', cabecalhoPagina({
      rotulo: 'Decidir melhor', iconeRotulo: 'comparar', titulo: 'Comparar',
      descricao: `Coloque até ${CONFIG.comparacaoMax} restaurantes ou ${CONFIG.comparacaoMax} destinos lado a lado.`,
    }) + estado({
      iconeNome: 'comparar',
      titulo: 'Nada para comparar ainda',
      texto: 'A seleção de opções para comparar será adicionada junto com as listagens.',
      acoes: [{ href: '#/', rotulo: 'Voltar ao início', variante: 'secundario' }],
    }));
  },
};
