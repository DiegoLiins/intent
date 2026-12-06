// Área de viagens: dados, página da área e detalhes.
// Listagem, busca e filtros serão implementados nas próximas etapas.
import { CONFIG } from './config.js';
import { carregarJSON } from './data.js';
import { criarArea, criarDetalhe } from './area.js';
import { rotulo } from './labels.js';

export const carregarDestinos = () => carregarJSON(CONFIG.dados.destinos);

export const paginaViagens = criarArea({
  classe: 'area--viagens',
  titulo: 'Viagens',
  rotuloArea: 'Explorar o mundo',
  iconeArea: 'viagem',
  descricao: 'Descubra destinos pelo tipo de viagem, clima, região e orçamento.',
  carregar: carregarDestinos,
  textoPronto: (n) => `${n} destinos de demonstração já estão prontos para teste. Busca, filtros e cards chegam na próxima etapa.`,
});

export const paginaDestinoDetalhe = criarDetalhe({
  classe: 'area--viagens',
  capa: 'capa--destino',
  iconeArea: 'viagem',
  voltar: { href: '#/viagens', rotulo: 'Viagens' },
  carregar: carregarDestinos,
  meta: (d) => `${d.pais} · ${rotulo(d.regiao)}`,
});
