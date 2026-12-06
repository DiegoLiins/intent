// Área de restaurantes: carregamento dos dados, listagem, filtros e detalhes.
// Listagem, filtros e detalhes serão implementados nas próximas etapas.
import { CONFIG } from './config.js';
import { carregarJSON } from './data.js';

export const carregarRestaurantes = () => carregarJSON(CONFIG.dados.restaurantes);

export const paginaRestaurantes = {
  titulo: 'Restaurantes',
  async renderizar(raiz) {
    raiz.innerHTML = '<h1>Restaurantes</h1><p>Carregando dados…</p>';
    try {
      const itens = await carregarRestaurantes();
      raiz.innerHTML = `<h1>Restaurantes</h1>
        <div class="aviso"><p>${itens.length} restaurantes fictícios carregados. A listagem será construída nas próximas etapas.</p></div>`;
    } catch (erro) {
      raiz.innerHTML = `<h1>Restaurantes</h1><div class="aviso aviso--erro" role="alert"><p>${erro.message}</p></div>`;
    }
  },
};
