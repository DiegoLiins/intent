import * as dados from '../services/data-service.js';
import { VOCAB } from '../services/vocabulario.js';
import { cardRestaurante } from '../components/cards.js';
import { criarLista } from './lista.js';

const opcoes = (mapa) => Object.entries(mapa);

export default criarLista({
  titulo: 'Restaurantes',
  subtitulo: 'Restaurantes fictícios de demonstração. Pesquise, filtre, compare e veja detalhes.',
  placeholder: 'Nome, bairro ou prato…',
  tipo: 'restaurantes',
  carregar: dados.restaurantes,
  textoBusca: (r) => `${r.nome} ${r.bairro} ${r.descricao} ${VOCAB.restaurantes.categoria[r.categoria]}`,
  filtros: [
    { nome: 'categoria', rotulo: 'Categoria', opcoes: opcoes(VOCAB.restaurantes.categoria) },
    { nome: 'preco', rotulo: 'Preço até', opcoes: [['1', '$'], ['2', '$$'], ['3', '$$$'], ['4', '$$$$']] },
    { nome: 'refeicao', rotulo: 'Refeição', opcoes: opcoes(VOCAB.restaurantes.refeicao) },
  ],
  aplicar: (r, v) => (!v.categoria || r.categoria === v.categoria)
    && (!v.preco || r.preco <= Number(v.preco))
    && (!v.refeicao || r.refeicoes.includes(v.refeicao)),
  ordenacoes: [
    ['nota', 'Melhor avaliação', (a, b) => b.nota - a.nota],
    ['preco-asc', 'Menor preço', (a, b) => a.preco - b.preco || b.nota - a.nota],
    ['preco-desc', 'Maior preço', (a, b) => b.preco - a.preco || b.nota - a.nota],
    ['nome', 'Nome (A–Z)', (a, b) => a.nome.localeCompare(b.nome, 'pt-BR')],
  ],
  card: (r) => cardRestaurante(r),
});
