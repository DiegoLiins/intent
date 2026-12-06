import { normalizar } from '../core/dom.js';
import { VOCAB, rotulo, precoTexto } from './vocabulario.js';

const tem = (t, termos) => termos.some((p) => t.includes(p));

const PALAVRAS = {
  restaurantes: {
    categoria: {
      italiana: ['italian', 'massa', 'pizza', 'lasanha', 'macarra', 'risoto'],
      japonesa: ['japones', 'sushi', 'lamen', 'ramen', 'temaki', 'sashimi'],
      brasileira: ['brasileir', 'churrasc', 'feijoada', 'mineir', 'picanha'],
      'frutos-do-mar': ['frutos do mar', 'peixe', 'camarao', 'marisco', 'moqueca'],
      vegetariana: ['restaurante vegetarian', 'comida vegetarian', 'restaurante vegan', 'comida vegan'],
      mexicana: ['mexican', 'taco', 'burrito', 'nacho'],
      francesa: ['frances', 'bistro'],
      cafeteria: ['cafeteria', 'cafe especial', 'padaria', 'cafezinho'],
      hamburgueria: ['hamburg', 'burger', 'lanche'],
      arabe: ['arabe', 'esfiha', 'esfirra', 'kibe', 'quibe', 'libanes'],
    },
    refeicao: {
      cafe: ['cafe da manha', 'de manha', 'brunch'],
      almoco: ['almoco', 'almocar'],
      jantar: ['jantar', 'janta', 'a noite', 'de noite'],
    },
    tags: {
      romantico: ['romantic', 'casal', 'namora', 'encontro', 'a dois'],
      familia: ['familia', 'crianca', 'filhos', 'kids'],
      'ao-ar-livre': ['ao ar livre', 'area externa', 'vista', 'varanda'],
      vegetariano: ['vegetarian', 'vegan', 'sem carne'],
    },
    sinais: ['restaurante', 'comer', 'comida', 'jantar', 'almoc', 'lanche', 'prato', 'cafe', 'refeic', 'gastar pouco'],
  },
  viagens: {
    tipo: {
      praia: ['praia', 'litoral', 'ilha', 'caribe', ' mar '],
      cultura: ['cultur', 'museu', 'histori', 'arte', 'arquitetura', 'templo'],
      natureza: ['natureza', 'trilha', 'montanha', 'cachoeira', 'paisage', 'geleira', 'parque'],
      gastronomia: ['gastronom', 'culinaria', 'vinho', 'comer bem'],
      aventura: ['aventura', 'radical', 'mergulh', 'escalad', 'explorar'],
    },
    clima: {
      quente: ['calor', 'quente', 'tropical', ' sol'],
      temperado: ['ameno', 'temperado', 'agradavel'],
      frio: ['frio', 'neve', 'inverno'],
    },
    regiao: {
      'america-do-sul': ['brasil', 'nacional', 'america do sul', 'argentina', 'chile'],
      'america-do-norte': ['estados unidos', 'eua', 'mexico', 'caribe', 'america do norte'],
      europa: ['europa', 'europeu', 'portugal', ' italia ', ' franca '],
      asia: ['asia', 'japao', 'indonesia', 'oriente'],
      africa: ['africa'],
    },
    sinais: ['viag', 'viaj', 'destino', 'ferias', 'roteiro', 'lua de mel', 'mochil', 'turismo', 'conhecer', 'passeio', 'feriado', 'dias'],
  },
};

const BARATO = ['barat', 'economic', 'acessivel', 'em conta', 'gastar pouco', 'orcamento'];
const MUITO_BARATO = ['bem barat', 'muito barat', 'mais barat'];
const CARO = ['sofisticad', 'luxo', 'requintad', 'chique', 'especial', 'refinad'];

function coletar(t, mapa) {
  return Object.entries(mapa).filter(([, termos]) => tem(t, termos)).map(([chave]) => chave);
}

function contarSinais(t, d) {
  const p = PALAVRAS[d];
  let n = p.sinais.filter((s) => t.includes(s)).length;
  for (const campo of Object.keys(p)) if (campo !== 'sinais') n += coletar(t, p[campo]).length;
  return n;
}

function interpretarRestaurante(t) {
  const p = PALAVRAS.restaurantes;
  const c = {
    categoria: coletar(t, p.categoria),
    refeicao: coletar(t, p.refeicao),
    tags: coletar(t, p.tags),
  };
  if (tem(t, MUITO_BARATO)) c.precoMax = 1;
  else if (tem(t, BARATO)) c.precoMax = 2;
  else if (tem(t, CARO)) c.precoMin = 3;
  return c;
}

function interpretarViagem(t) {
  const p = PALAVRAS.viagens;
  const c = { tipo: coletar(t, p.tipo), clima: coletar(t, p.clima), regiao: coletar(t, p.regiao) };
  if (tem(t, MUITO_BARATO)) c.custoMax = 1;
  else if (tem(t, BARATO)) c.custoMax = 2;
  else if (tem(t, CARO)) c.custoMin = 3;
  const dias = t.match(/(\d{1,2})\s*dias?/);
  if (dias) c.diasMax = Number(dias[1]);
  else if (t.includes('fim de semana')) c.diasMax = 4;
  else if (tem(t, ['uma semana', '1 semana'])) c.diasMax = 7;
  return c;
}

export function descrever(dominio, c) {
  const partes = [];
  if (dominio === 'restaurantes') {
    if (c.categoria?.length) partes.push(`cozinha ${c.categoria.map((v) => rotulo('restaurantes', 'categoria', v).toLowerCase()).join(' ou ')}`);
    if (c.precoMax) partes.push(`até ${precoTexto(c.precoMax)}`);
    if (c.precoMin) partes.push(`a partir de ${precoTexto(c.precoMin)}`);
    if (c.refeicao?.length) partes.push(`para ${c.refeicao.map((v) => rotulo('restaurantes', 'refeicao', v).toLowerCase()).join(' ou ')}`);
    if (c.tags?.length) partes.push(c.tags.map((v) => rotulo('restaurantes', 'tags', v).toLowerCase()).join(', '));
    return partes.length ? `Restaurante: ${partes.join(', ')}.` : 'Restaurantes, sem critérios específicos.';
  }
  if (dominio === 'viagens') {
    if (c.tipo?.length) partes.push(c.tipo.map((v) => rotulo('viagens', 'tipo', v).toLowerCase()).join(' ou '));
    if (c.clima?.length) partes.push(`clima ${c.clima.map((v) => rotulo('viagens', 'clima', v).toLowerCase()).join(' ou ')}`);
    if (c.regiao?.length) partes.push(c.regiao.map((v) => rotulo('viagens', 'regiao', v)).join(' ou '));
    if (c.custoMax) partes.push(`custo até ${precoTexto(c.custoMax)}`);
    if (c.custoMin) partes.push(`custo a partir de ${precoTexto(c.custoMin)}`);
    if (c.diasMax) partes.push(`até ${c.diasMax} dias`);
    return partes.length ? `Viagem: ${partes.join(', ')}.` : 'Viagens, sem critérios específicos.';
  }
  return 'Não identifiquei se você procura um restaurante ou uma viagem.';
}

export function interpretar(texto) {
  const t = ` ${normalizar(texto)} `;
  const sr = contarSinais(t, 'restaurantes');
  const sv = contarSinais(t, 'viagens');
  let dominio = 'indefinido';
  if (sr > sv) dominio = 'restaurantes';
  else if (sv > sr) dominio = 'viagens';
  else if (sr > 0) dominio = t.includes('restaurante') ? 'restaurantes' : 'viagens';

  let criterios = {};
  if (dominio === 'restaurantes') criterios = interpretarRestaurante(t);
  if (dominio === 'viagens') criterios = interpretarViagem(t);
  return { dominio, criterios, resumo: descrever(dominio, criterios), recomendacoes: [], confianca: null };
}

export { VOCAB };
