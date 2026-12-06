// Área de viagens: carregamento dos destinos, listagem, filtros e detalhes.
// Listagem, filtros e detalhes serão implementados nas próximas etapas.
import { CONFIG } from './config.js';
import { carregarJSON } from './data.js';

export const carregarDestinos = () => carregarJSON(CONFIG.dados.destinos);

export const paginaViagens = {
  titulo: 'Viagens',
  async renderizar(raiz) {
    raiz.innerHTML = '<h1>Viagens</h1><p>Carregando dados…</p>';
    try {
      const itens = await carregarDestinos();
      raiz.innerHTML = `<h1>Viagens</h1>
        <div class="aviso"><p>${itens.length} destinos de demonstração carregados. A listagem será construída nas próximas etapas.</p></div>`;
    } catch (erro) {
      raiz.innerHTML = `<h1>Viagens</h1><div class="aviso aviso--erro" role="alert"><p>${erro.message}</p></div>`;
    }
  },
};
