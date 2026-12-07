// Interpretação local (modo demonstrativo): transforma o texto do usuário em uma solicitação estruturada,
// por regras e palavras-chave. Determinística e sem dependência da interface.
import { encontrar, normalizar } from './text.js';

export const SUGESTOES_PADRAO = Object.freeze(['Restaurante italiano barato para jantar', 'Viagem de praia com calor e barata', 'Destino romântico na Europa']);
export const INTENCOES = ['restaurant_search', 'travel_search', 'general_search', 'clarification_required'];

// Cada regra: [valor, padrão normalizado]. Os padrões aceitam expressões regulares.
const DOMINIO_RESTAURANTE = 'restaurantes?|comer|comida|jantar|jantinha|janta|almoco|almocar|cafe da manha|brunch|lanche|lanchar|pizza|sushi|hamburguer|burger|prato|refeicao|delivery|cardapio|bar|lanchonete';
const DOMINIO_VIAGEM = 'viagem|viagens|viajar|viaje|destinos?|ferias|passeio|conhecer|roteiro|hotel|hospedagem|turismo|lua de mel|mochilao|mochilar';

const CATEGORIAS = [
  ['italiano', 'italian[oa]s?|massas?|macarrao|risoto|lasanha|trattoria'],
  ['japones', 'japones(a|es|as)?|sushi|sashimi|temaki|lamen|ramen|omakase'],
  ['brasileiro', 'brasileir[oa]s?|feijoada|churrasco|churrascaria|mineir[oa]|nordestin[oa]|moqueca|frutos do mar'],
  ['mexicano', 'mexican[oa]s?|tacos?|burritos?|nachos|quesadillas?'],
  ['hamburgueria', 'hamburguer(es)?|hamburgueria|burgers?|smash'],
  ['pizzaria', 'pizzas?|pizzaria'],
  ['saudavel', 'saudave(l|is)|fit|saladas?|comida natural|leve|bowl|poke'],
];
const OCASIOES = [
  ['cafe', 'cafe da manha|brunch|de manha'],
  ['almoco', 'almoco|almocar'],
  ['jantar', 'jantar|jantinha|janta|a noite|de noite'],
  ['romantico', 'romantic[oa]s?|a dois|casal|namorad[oa]|encontro|pedido de casamento'],
  ['familia', 'familia|criancas?|filhos?'],
  ['grupos', 'amig[oa]s|grupo|turma|galera|aniversario|confraternizacao|colegas'],
  ['rapido', 'rapid[oa]|rapidinho|pressa|correria'],
];
const PREFERENCIAS_RESTAURANTE = [
  ['vegetariano', 'vegetarian[oa]s?|sem carne'],
  ['vegano', 'vegan[oa]s?|plant based'],
  ['ao-ar-livre', 'ao ar livre|varanda|terraco|area externa'],
  ['pet-friendly', 'pet friendly|pets?|cachorros?|animal de estimacao'],
  ['acessivel', 'acessibilidade|cadeirantes?|cadeira de rodas'],
  ['delivery', 'delivery|entrega|pedir em casa'],
  ['musica-ao-vivo', 'musica ao vivo'],
  ['bem-avaliado', 'bem avaliad[oa]s?|melhores|melhor avaliad[oa]|nota alta|bem recomendad[oa]s?'],
];
const TIPOS_DESTINO = [
  ['praia', 'praias?|litoral|beira mar|mar|ilhas?|caribe'],
  ['natureza', 'natureza|montanhas?|ecoturismo|parques? naciona(l|is)|paisage(m|ns)'],
  ['cidade', 'cidades? grandes?|grandes cidades|metropoles?|urban[oa]'],
  ['historico', 'historic[oa]s?|ruinas|patrimonio|medieva(l|is)|civilizac(ao|oes)'],
];
const ESTILOS = [
  ['romantico', 'romantic[oa]s?|lua de mel|a dois|casal|namorad[oa]'],
  ['aventura', 'aventuras?|radica(l|is)|adrenalina|bungee'],
  ['familia', 'familia|criancas|filhos'],
  ['cultura', 'cultura|cultural|arte'],
  ['museus', 'museus?'],
  ['historia', 'historia'],
  ['teatro', 'teatro|musicais'],
  ['gastronomia', 'gastronomia|gastronomic[oa]|culinaria|comer bem'],
  ['trilhas', 'trilhas?|caminhadas?|trekking'],
  ['cachoeiras', 'cachoeiras?'],
  ['vida-noturna', 'vida noturna|baladas?|festas?'],
  ['compras', 'compras|shopping|outlets?'],
  ['fotografia', 'fotografia|fotos'],
  ['vinhos', 'vinhos?|vinicolas?'],
  ['mergulho', 'mergulh(o|ar)|snorkel'],
  ['inverno', 'neve|esquiar|ski'],
  ['arquitetura', 'arquitetura'],
  ['tecnologia', 'tecnologia'],
];
const CLIMAS = [
  ['clima-quente', 'calor|quente|sol|ensolarad[oa]|tropical'],
  ['clima-frio', 'frio|gelad[oa]'],
  ['clima-temperado', 'clima ameno|ameno|temperado'],
];
const REGIOES = [
  ['europa', 'europa|europe[ui]a?'],
  ['asia', 'asia|asiatic[oa]'],
  ['america-do-sul', 'america do sul|sul americ(ano|ana)|america latina'],
  ['america-do-norte', 'america do norte|norte americ(ano|ana)'],
  ['africa', 'africa|african[oa]'],
  ['oceania', 'oceania'],
];
const APELIDOS_PAIS = { 'Estados Unidos': 'eua|usa|estados unidos', 'Reino Unido': 'inglaterra|reino unido', Brasil: 'brasil|nacional|nacionais' };
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const EPOCAS = [
  [[12, 1, 2], 'verao'], [[6, 7, 8], 'inverno'], [[3, 4, 5], 'outono'], [[9, 10, 11], 'primavera'],
  [[7], 'ferias de julho'], [[12], 'fim de ano|reveillon|natal'], [[2], 'carnaval'],
];
const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, quinze: 15 };

// Catálogo usado para reconhecer bairros, países e nomes de destinos citados no texto.
export function criarCatalogo(restaurantes, destinos) {
  return {
    bairros: [...new Set(restaurantes.map((r) => r.bairro))],
    paises: [...new Set(destinos.map((d) => d.pais))],
    destinos: destinos.map((d) => ({ id: d.id, nome: d.nome, pais: d.pais })),
  };
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function coletar(texto, regras, termos, campo) {
  const valores = [];
  for (const [valor, padrao] of regras) {
    const trecho = encontrar(texto, padrao);
    if (trecho && !valores.includes(valor)) { valores.push(valor); termos.push({ trecho, campo, valor }); }
  }
  return valores;
}

function numero(token) {
  return NUMEROS[token] ?? Number.parseInt(token, 10);
}

function valorMonetario(texto) {
  const padroes = [
    /(?:ate|no maximo|maximo de|menos de)\s*r\$\s*([\d.]+)(\s*mil)?/,
    /(?:ate|no maximo|maximo de|menos de)\s*([\d.]+)\s*(mil)?\s*reais/,
    /(?:ate|no maximo|maximo de|menos de)\s*([\d.]+)\s*(mil)\b/,
  ];
  for (const re of padroes) {
    const m = re.exec(texto);
    if (m) return { valor: Number(m[1].replace(/\./g, '')) * (m[2] ? 1000 : 1), trecho: m[0].trim() };
  }
  return null;
}

function duracao(texto, termos) {
  let m = /(\d+|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|quinze)\s*(dias?|semanas?|mes(es)?)\b/.exec(texto);
  if (m) {
    const n = numero(m[1]);
    const dias = m[2].startsWith('semana') ? n * 7 : m[2].startsWith('mes') ? n * 30 : n;
    termos.push({ trecho: m[0], campo: 'duration', valor: dias });
    return { min: dias, max: dias };
  }
  const regras = [[{ min: 2, max: 3 }, 'fim de semana|feriado( prolongado)?'], [{ min: 1, max: 4 }, 'viage(m|ns) curtas?|bate e volta'], [{ min: 10, max: 60 }, 'viage(m|ns) longas?|temporada']];
  for (const [valor, padrao] of regras) {
    const trecho = encontrar(texto, padrao);
    if (trecho) { termos.push({ trecho, campo: 'duration', valor }); return valor; }
  }
  return null;
}

const nivelPorValor = (v) => (v <= 50 ? 1 : v <= 100 ? 2 : v <= 200 ? 3 : 4);

export function interpretar(textoOriginal, catalogo) {
  const texto = normalizar(textoOriginal).replace(/nao (muito |tao )?car[oa]s?/g, 'barato');
  const termos = [];
  if (texto.replace(/[^a-z0-9]/g, '').length < 3) return esclarecer(textoOriginal, termos, 'O texto está muito curto.');

  const querAcessibilidade = Boolean(encontrar(texto, 'acessibilidade|cadeirantes?|cadeira de rodas'));
  const barato1 = encontrar(texto, 'muito barat[oa]s?|baratinh[oa]s?');
  const barato = barato1 || encontrar(texto, `barat[oa]s?|economic[oa]s?|em conta|baixo custo|bom preco|preco bom|precos? justos?${querAcessibilidade ? '' : '|acessive(l|is)'}`);
  const medio = encontrar(texto, 'intermediari[oa]s?|moderad[oa]s?|preco medio|medi[oa]s? (de )?preco|nem car[oa] nem barat[oa]|meio termo');
  const caro = encontrar(texto, 'car[oa]s?|sofisticad[oa]s?|requintad[oa]s?|chique|luxo|luxuos[oa]s?|exclusiv[oa]s?|alta gastronomia');
  const dinheiro = valorMonetario(texto);

  // Restaurantes
  const category = coletar(texto, CATEGORIAS, termos, 'category');
  const occasion = coletar(texto, OCASIOES, termos, 'occasion');
  const prefsR = coletar(texto, PREFERENCIAS_RESTAURANTE, termos, 'additional_preferences');
  const bairros = coletar(texto, catalogo.bairros.map((b) => [b, esc(normalizar(b))]), termos, 'location');
  const metro = encontrar(texto, 'colad[oa] (ao|no) metro|ao lado do metro|saida do metro') ? 'muito-perto'
    : encontrar(texto, '(perto|proxim[oa]|pertinho) (de|do|da|ao|a) (metro|estacao)|perto de uma estacao|metro perto|de metro') ? 'perto' : null;
  if (metro) termos.push({ trecho: 'metrô', campo: 'location', valor: metro });

  // Viagens
  const destinationType = coletar(texto, TIPOS_DESTINO, termos, 'destination_type');
  const estilos = coletar(texto, ESTILOS, termos, 'travel_style');
  const climas = coletar(texto, CLIMAS, termos, 'additional_preferences');
  const regioes = coletar(texto, REGIOES, termos, 'country');
  const paises = coletar(texto, catalogo.paises.map((p) => [p, APELIDOS_PAIS[p] ? `${esc(normalizar(p))}|${APELIDOS_PAIS[p]}` : esc(normalizar(p))]), termos, 'country');
  for (const d of catalogo.destinos) {
    const nomes = normalizar(d.nome).split(' e ').map(esc).join('|');
    const trecho = encontrar(texto, nomes);
    if (trecho && !paises.includes(d.pais)) { paises.push(d.pais); termos.push({ trecho, campo: 'country', valor: d.pais }); }
  }
  const meses = [];
  MESES.forEach((m, i) => { const t = encontrar(texto, m); if (t) { meses.push(i + 1); termos.push({ trecho: t, campo: 'additional_preferences', valor: `mes-${i + 1}` }); } });
  if (!meses.length) {
    for (const [lista, padrao] of EPOCAS) {
      const t = encontrar(texto, padrao);
      if (t) { meses.push(...lista); termos.push({ trecho: t, campo: 'additional_preferences', valor: lista.map((n) => `mes-${n}`).join(',') }); break; }
    }
  }
  const dur = duracao(texto, termos);

  // Domínio: sinais exclusivos de cada área decidem o tipo de intenção.
  const sinaisR = (encontrar(texto, DOMINIO_RESTAURANTE) ? 1 : 0) + category.length + occasion.filter((o) => ['cafe', 'almoco', 'jantar'].includes(o)).length + bairros.length + (metro ? 1 : 0);
  const pontosV = (encontrar(texto, DOMINIO_VIAGEM) ? 1 : 0) + destinationType.length + regioes.length + paises.length + (dur ? 1 : 0) + (meses.length ? 1 : 0);
  let intent;
  if (sinaisR && !pontosV) intent = 'restaurant_search';
  else if (pontosV && !sinaisR) intent = 'travel_search';
  else if (sinaisR && pontosV) intent = sinaisR >= 2 * pontosV ? 'restaurant_search' : pontosV >= 2 * sinaisR ? 'travel_search' : 'general_search';
  else {
    const compartilhados = occasion.length + estilos.length + prefsR.length + climas.length + (barato || caro || medio || dinheiro ? 1 : 0);
    if (!compartilhados) return esclarecer(textoOriginal, termos, 'Não identifiquei se você procura um restaurante ou uma viagem.');
    intent = 'general_search';
  }

  const filtros = {};
  if (intent !== 'travel_search') {
    let price = null;
    if (dinheiro && intent === 'restaurant_search') { price = { min: 1, max: nivelPorValor(dinheiro.valor) }; termos.push({ trecho: dinheiro.trecho, campo: 'price', valor: price }); }
    else if (medio) { price = { min: 2, max: 3 }; termos.push({ trecho: medio, campo: 'price', valor: price }); }
    else if (barato) { price = { min: 1, max: barato1 ? 1 : 2 }; termos.push({ trecho: barato, campo: 'price', valor: price }); }
    else if (caro) { price = { min: 3, max: 4 }; termos.push({ trecho: caro, campo: 'price', valor: price }); }
    filtros.restaurant = {
      category,
      price,
      location: bairros.length || metro ? { neighborhoods: bairros, near_metro: metro } : null,
      occasion,
      additional_preferences: [...prefsR, ...(querAcessibilidade && !prefsR.includes('acessivel') ? ['acessivel'] : [])],
    };
  }
  if (intent !== 'restaurant_search') {
    let budget = null;
    if (dinheiro) budget = { min_level: null, max_level: null, max_value: dinheiro.valor };
    else if (medio) budget = { min_level: 2, max_level: 3, max_value: null };
    else if (barato) budget = { min_level: null, max_level: barato1 ? 1 : 2, max_value: null };
    else if (caro) budget = { min_level: 4, max_level: null, max_value: null };
    if (budget) termos.push({ trecho: dinheiro?.trecho || medio || barato || caro, campo: 'budget', valor: budget });
    filtros.travel = {
      destination_type: destinationType,
      country: regioes.length || paises.length ? { names: paises, regions: regioes } : null,
      budget,
      duration: dur,
      travel_style: intent === 'general_search' ? [...new Set([...estilos, ...occasion.filter((o) => o === 'romantico' || o === 'familia')])] : estilos,
      additional_preferences: [...climas, ...[...new Set(meses)].map((n) => `mes-${n}`)],
    };
  }
  return { intent, filters: filtros, clarification: null, terms: termos, text: String(textoOriginal), source: 'local' };
}

function esclarecer(texto, termos, motivo) {
  return {
    intent: 'clarification_required',
    filters: {},
    clarification: {
      reason: motivo,
      question: 'Você procura um restaurante ou uma viagem? Conte um pouco mais.',
      suggestions: [...SUGESTOES_PADRAO],
    },
    terms: termos,
    text: String(texto),
    source: 'local',
  };
}
