// Área de restaurantes: dados, página da área e detalhes.
// Listagem, busca e filtros serão implementados nas próximas etapas.
import { CONFIG } from './config.js';
import { carregarJSON } from './data.js';
import { criarArea, criarDetalhe } from './area.js';
import { rotulo } from './labels.js';

export const carregarRestaurantes = () => carregarJSON(CONFIG.dados.restaurantes);

export const paginaRestaurantes = criarArea({
  classe: 'area--restaurantes',
  titulo: 'Restaurantes',
  rotuloArea: 'Comer bem',
  iconeArea: 'restaurante',
  descricao: 'Encontre restaurantes por cozinha, faixa de preço e ocasião.',
  carregar: carregarRestaurantes,
  textoPronto: (n) => `${n} restaurantes fictícios já estão prontos para teste. Busca, filtros e cards chegam na próxima etapa.`,
});

export const paginaRestauranteDetalhe = criarDetalhe({
  classe: 'area--restaurantes',
  capa: 'capa--restaurante',
  iconeArea: 'restaurante',
  voltar: { href: '#/restaurantes', rotulo: 'Restaurantes' },
  carregar: carregarRestaurantes,
  meta: (r) => `${rotulo(r.categoria)} · ${r.bairro}, ${r.cidade}`,
});
