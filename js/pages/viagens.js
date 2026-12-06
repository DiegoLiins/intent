import * as dados from '../services/data-service.js';
import { VOCAB } from '../services/vocabulario.js';
import { cardDestino } from '../components/cards.js';
import { criarLista } from './lista.js';

const opcoes = (mapa) => Object.entries(mapa);

export default criarLista({
  titulo: 'Viagens',
  subtitulo: 'Destinos reais com custo, duração e época apenas indicativos. Pesquise, filtre e compare.',
  placeholder: 'Destino, país ou atração…',
  tipo: 'destinos',
  carregar: dados.destinos,
  textoBusca: (d) => `${d.nome} ${d.pais} ${d.descricao} ${d.atracoes.join(' ')}`,
  filtros: [
    { nome: 'tipo', rotulo: 'Tipo', opcoes: opcoes(VOCAB.viagens.tipo) },
    { nome: 'regiao', rotulo: 'Região', opcoes: opcoes(VOCAB.viagens.regiao) },
    { nome: 'clima', rotulo: 'Clima', opcoes: opcoes(VOCAB.viagens.clima) },
    { nome: 'custo', rotulo: 'Custo até', opcoes: [['1', '$'], ['2', '$$'], ['3', '$$$'], ['4', '$$$$']] },
  ],
  aplicar: (d, v) => (!v.tipo || d.tipos.includes(v.tipo))
    && (!v.regiao || d.regiao === v.regiao)
    && (!v.clima || d.clima === v.clima)
    && (!v.custo || d.custo <= Number(v.custo)),
  ordenacoes: [
    ['nome', 'Nome (A–Z)', (a, b) => a.nome.localeCompare(b.nome, 'pt-BR')],
    ['custo-asc', 'Menor custo', (a, b) => a.custo - b.custo],
    ['dias-asc', 'Menos dias', (a, b) => a.duracaoDias - b.duracaoDias],
  ],
  card: (d) => cardDestino(d),
});
