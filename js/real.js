// Restaurantes reais do OpenStreetMap em São Paulo, Rio de Janeiro, Recife e Belo Horizonte.
// Os arquivos de data/reais/ são gerados por scripts/gerar-restaurantes-reais.py e ficam separados dos dados fictícios.
import { CONFIG } from './config.js';
import { abertoAgora, COZINHAS_INTENT, GOSTOS } from './places.js';
import { encontrar, normalizar } from './text.js';

const APELIDOS = {
  'sao-paulo': 'sao paulo|sampa|sp',
  'rio-de-janeiro': 'rio de janeiro|rio|rj',
  recife: 'recife',
  'belo-horizonte': 'belo horizonte|bh|beaga',
};
export const GOSTO_DA_PREFERENCIA = Object.freeze({ vegano: 'vegano', vegetariano: 'vegetariano', 'ao-ar-livre': 'ar-livre', 'pet-friendly': 'pet', acessivel: 'acessivel', delivery: 'delivery' });

const cache = new Map();
function baixar(caminho, preparar) {
  if (!cache.has(caminho)) {
    cache.set(caminho, fetch(caminho)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then(preparar)
      .catch((erro) => { cache.delete(caminho); throw new Error(`Não foi possível carregar ${caminho} (${erro.message}).`); }));
  }
  return cache.get(caminho);
}

const ehTexto = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const ehLista = (v, max) => Array.isArray(v) && v.length <= max && v.every((x) => ehTexto(x, 40));
export function validarReal(r) {
  const p = [];
  if (!r || typeof r !== 'object') return ['registro'];
  if (!/^osm-[nw]\d+$/.test(r.id ?? '')) p.push('id');
  if (!ehTexto(r.nome, 80)) p.push('nome');
  if (typeof r.lat !== 'number' || typeof r.lng !== 'number' || Math.abs(r.lat) > 90 || Math.abs(r.lng) > 180) p.push('coordenadas');
  if (!/^(node|way)\/\d+$/.test(r.osm ?? '')) p.push('osm');
  for (const campo of ['cozinhas', 'categorias', 'caracteristicas']) if (r[campo] !== undefined && !ehLista(r[campo], 10)) p.push(campo);
  for (const [campo, max] of [['endereco', 160], ['bairro', 60], ['horario', 160], ['telefone', 40]]) if (r[campo] !== undefined && !ehTexto(r[campo], max)) p.push(campo);
  if (r.site !== undefined && !/^https?:\/\/\S+$/.test(r.site)) p.push('site');
  return p;
}

export const carregarIndice = () => baixar(CONFIG.dados.reais.indice, (json) => {
  if (!Array.isArray(json?.cidades)) throw new Error('formato inesperado');
  return json.cidades.filter((c) => APELIDOS[c.id] && Array.isArray(c.bairros)).map((c) => Object.freeze({ ...c, bairros: c.bairros.filter((b) => ehTexto(b, 60)) }));
});

export const carregarCidade = (id) => {
  if (!APELIDOS[id]) return Promise.reject(new Error(`Cidade sem dados reais: ${id}`));
  return baixar(`${CONFIG.dados.reais.pasta}${id}.json`, (json) => {
    if (!Array.isArray(json?.itens)) throw new Error('formato inesperado');
    const itens = json.itens.filter((r) => !validarReal(r).length).map((r) => Object.freeze({ cozinhas: [], categorias: [], caracteristicas: [], ...r }));
    return Object.freeze({ meta: Object.freeze(json._meta || {}), itens: Object.freeze(itens) });
  });
};

// Descobre cidade e bairro citados no texto (ou na localização devolvida pelo agente).
export function detectarLocal(textoOriginal, indice, localAgente = '') {
  const t = normalizar(`${textoOriginal} ${localAgente || ''}`);
  const cidade = indice.find((c) => encontrar(t, APELIDOS[c.id])) || null;
  const procurar = (c) => c.bairros.filter((b) => b.length >= 4 && encontrar(t, normalizar(b).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).sort((a, b) => b.length - a.length)[0];
  if (cidade) return { cidade, bairro: procurar(cidade) || '' };
  const achados = indice.map((c) => [c, procurar(c)]).filter(([, b]) => b);
  return achados.length === 1 ? { cidade: achados[0][0], bairro: achados[0][1] } : null;
}

const nInfo = (r) => (r.horario ? 2 : 0) + (r.endereco ? 1 : 0) + r.caracteristicas.length + (r.cozinhas.length ? 1 : 0);
export function filtrarReais(itens, { q = '', categoria = '', bairro = '', gostos = [], aberto = false, agora = new Date() } = {}) {
  const termo = normalizar(q);
  const lista = Array.isArray(gostos) ? gostos : String(gostos).split(',').filter(Boolean);
  return itens
    .filter((r) => (!termo || normalizar(r.nome).includes(termo))
      && (!categoria || r.categorias.includes(categoria))
      && (!bairro || normalizar(r.bairro) === normalizar(bairro))
      && lista.every((g) => r.caracteristicas.includes(g))
      && (!aberto || abertoAgora(r.horario, agora) === true))
    .sort((a, b) => nInfo(b) - nInfo(a) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

const COZINHAS_TEXTO = { italian: 'Italiana', japanese: 'Japonesa', sushi: 'Sushi', ramen: 'Lámen', pizza: 'Pizza', burger: 'Hambúrguer', brazilian: 'Brasileira', regional: 'Regional', mexican: 'Mexicana', chinese: 'Chinesa', arab: 'Árabe', lebanese: 'Libanesa', seafood: 'Frutos do mar', fish: 'Peixes', steak_house: 'Churrascaria', barbecue: 'Churrasco', vegetarian: 'Vegetariana', vegan: 'Vegana', healthy: 'Saudável', coffee_shop: 'Café', sandwich: 'Sanduíches', chicken: 'Frango', portuguese: 'Portuguesa', french: 'Francesa', peruvian: 'Peruana', thai: 'Tailandesa', korean: 'Coreana', indian: 'Indiana', international: 'Internacional', pasta: 'Massas', ice_cream: 'Sorvete', juice: 'Sucos', kebab: 'Kebab', bakery: 'Padaria', snack: 'Lanches', acai: 'Açaí', 'açaí': 'Açaí', middle_eastern: 'Árabe', grill: 'Grelhados', dessert: 'Sobremesas', asian: 'Asiática', steak: 'Carnes', hot_dog: 'Cachorro-quente', pastel: 'Pastel', mineira: 'Mineira', sfiha: 'Esfiha', cake: 'Bolos', breakfast: 'Café da manhã', nordestina: 'Nordestina', argentinian: 'Argentina', local: 'Local', empanada: 'Empanadas', american: 'Americana', fast_food: 'Fast food', spanish: 'Espanhola', greek: 'Grega', vietnamese: 'Vietnamita', tapas: 'Tapas', noodle: 'Massas orientais', crepe: 'Crepe', bbq: 'Churrasco', churrasco: 'Churrasco' };
export const rotuloCozinha = (c) => COZINHAS_TEXTO[c] || c.replace(/_/g, ' ').replace(/^./, (l) => l.toUpperCase());
export const rotuloGosto = (g) => GOSTOS[g]?.rotulo || g;
export const CATEGORIAS_REAIS = Object.freeze(Object.fromEntries(Object.entries(COZINHAS_INTENT).map(([k, v]) => [k, v.rotulo])));
