// Lugares reais ao redor de um ponto, vindos do OpenStreetMap pela API Overpass (pública, sem chave).
// Monta a consulta, tenta os servidores configurados em ordem e valida cada registro recebido.
import { CONFIG } from './config.js';

export class ErroLugares extends Error {
  constructor(tipo, mensagem) {
    super(mensagem);
    this.name = 'ErroLugares';
    this.tipo = tipo; // desativado | ponto | cancelado | indisponivel
  }
}

export const TIPOS_LUGAR = Object.freeze({
  restaurantes: { rotulo: 'Restaurantes', filtros: ['["amenity"~"^(restaurant|fast_food|food_court)$"]'] },
  cafes: { rotulo: 'Cafés e padarias', filtros: ['["amenity"~"^(cafe|ice_cream)$"]', '["shop"~"^(bakery|pastry)$"]'] },
  bares: { rotulo: 'Bares', filtros: ['["amenity"~"^(bar|pub|biergarten)$"]'] },
  atracoes: { rotulo: 'Atrações', filtros: ['["tourism"~"^(attraction|museum|gallery|viewpoint|zoo|theme_park|aquarium)$"]', '["historic"~"^(monument|castle|ruins|archaeological_site)$"]'] },
  hospedagem: { rotulo: 'Hospedagem', filtros: ['["tourism"~"^(hotel|hostel|guest_house|motel|apartment)$"]'] },
});

const CLASSES = {
  amenity: { restaurant: ['restaurantes', 'Restaurante'], fast_food: ['restaurantes', 'Lanchonete'], food_court: ['restaurantes', 'Praça de alimentação'], cafe: ['cafes', 'Café'], ice_cream: ['cafes', 'Sorveteria'], bar: ['bares', 'Bar'], pub: ['bares', 'Pub'], biergarten: ['bares', 'Cervejaria ao ar livre'] },
  shop: { bakery: ['cafes', 'Padaria'], pastry: ['cafes', 'Confeitaria'] },
  tourism: { attraction: ['atracoes', 'Atração'], museum: ['atracoes', 'Museu'], gallery: ['atracoes', 'Galeria'], viewpoint: ['atracoes', 'Mirante'], zoo: ['atracoes', 'Zoológico'], theme_park: ['atracoes', 'Parque temático'], aquarium: ['atracoes', 'Aquário'], hotel: ['hospedagem', 'Hotel'], hostel: ['hospedagem', 'Hostel'], guest_house: ['hospedagem', 'Pousada'], motel: ['hospedagem', 'Motel'], apartment: ['hospedagem', 'Apartamento'] },
  historic: { monument: ['atracoes', 'Monumento'], castle: ['atracoes', 'Castelo'], ruins: ['atracoes', 'Ruínas'], archaeological_site: ['atracoes', 'Sítio arqueológico'] },
};
const COZINHAS = { italian: 'italiana', japanese: 'japonesa', sushi: 'sushi', ramen: 'lámen', pizza: 'pizza', burger: 'hambúrguer', brazilian: 'brasileira', mexican: 'mexicana', chinese: 'chinesa', thai: 'tailandesa', indian: 'indiana', french: 'francesa', portuguese: 'portuguesa', spanish: 'espanhola', greek: 'grega', korean: 'coreana', vietnamese: 'vietnamita', american: 'americana', arab: 'árabe', lebanese: 'libanesa', peruvian: 'peruana', argentinian: 'argentina', regional: 'regional', seafood: 'frutos do mar', fish: 'peixes', steak_house: 'churrascaria', barbecue: 'churrasco', vegetarian: 'vegetariana', vegan: 'vegana', coffee_shop: 'café', ice_cream: 'sorvete', sandwich: 'sanduíches', chicken: 'frango', kebab: 'kebab', noodle: 'massas orientais', tapas: 'tapas', international: 'internacional' };

const ehNumero = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
export const pontoValido = (p) => !!p && ehNumero(p.lat, -90, 90) && ehNumero(p.lng, -180, 180);
const texto = (v, max = 120) => (typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

function urlSegura(v) {
  const bruto = texto(v, 300);
  if (!bruto) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(bruto) ? bruto : `https://${bruto}`);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : '';
  } catch { return ''; }
}

// Distância em metros entre dois pontos (fórmula de haversine).
export function distancia(a, b) {
  const rad = (g) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371000 * 2 * Math.asin(Math.sqrt(h)));
}

export const textoDistancia = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);

function tiposValidos(tipos) {
  const lista = [...new Set((tipos || []).filter((t) => TIPOS_LUGAR[t]))];
  return lista.length ? lista : [...CONFIG.mapa.tiposPadrao];
}

export function montarConsulta(ponto, { raio = CONFIG.mapa.raioPadrao, tipos, limite = CONFIG.mapa.maxLugares } = {}) {
  if (!pontoValido(ponto)) throw new ErroLugares('ponto', 'Localização inválida.');
  const r = Math.round(Math.min(Math.max(Number(raio) || CONFIG.mapa.raioPadrao, 100), 10000));
  const lat = ponto.lat.toFixed(5);
  const lng = ponto.lng.toFixed(5);
  const partes = tiposValidos(tipos).flatMap((t) => TIPOS_LUGAR[t].filtros.map((f) => `nwr${f}["name"](around:${r},${lat},${lng});`));
  return `[out:json][timeout:20];(${partes.join('')});out center ${Math.min(limite * 4, 400)};`;
}

function classificar(tags) {
  for (const [chave, tabela] of Object.entries(CLASSES)) {
    const valor = tabela[tags[chave]];
    if (valor) return { tipo: valor[0], rotulo: valor[1] };
  }
  return null;
}

// Converte a resposta do Overpass em registros seguros, ordenados pela distância ao ponto.
export function normalizarLugares(dados, ponto, { tipos, limite = CONFIG.mapa.maxLugares } = {}) {
  const permitidos = new Set(tiposValidos(tipos));
  const elementos = Array.isArray(dados?.elements) ? dados.elements : [];
  const vistos = new Set();
  const lugares = [];
  for (const el of elementos) {
    if (!el || !['node', 'way', 'relation'].includes(el.type) || !Number.isSafeInteger(el.id)) continue;
    const tags = el.tags && typeof el.tags === 'object' ? el.tags : {};
    const nome = texto(tags['name:pt']) || texto(tags.name);
    const coordenadas = { lat: el.lat ?? el.center?.lat, lng: el.lon ?? el.center?.lon };
    const classe = classificar(tags);
    const id = `${el.type}/${el.id}`;
    if (!nome || !pontoValido(coordenadas) || !classe || !permitidos.has(classe.tipo) || vistos.has(id)) continue;
    vistos.add(id);
    const rua = [texto(tags['addr:street'], 80), texto(tags['addr:housenumber'], 12)].filter(Boolean).join(', ');
    const cozinha = texto(tags.cuisine, 80).split(';').map((c) => c.trim()).filter(Boolean).slice(0, 3).map((c) => COZINHAS[c] || c.replace(/_/g, ' '));
    lugares.push({
      id, nome, ...classe, cozinha, ...coordenadas,
      endereco: [rua, texto(tags['addr:suburb'], 60) || texto(tags['addr:city'], 60)].filter(Boolean).join(' · '),
      horario: texto(tags.opening_hours, 120),
      site: urlSegura(tags.website || tags['contact:website']),
      distancia: distancia(ponto, coordenadas),
      osm: `https://www.openstreetmap.org/${id}`,
      rota: `https://www.openstreetmap.org/directions?route=${ponto.lat.toFixed(5)}%2C${ponto.lng.toFixed(5)}%3B${coordenadas.lat.toFixed(5)}%2C${coordenadas.lng.toFixed(5)}`,
      fonte: 'OpenStreetMap',
    });
  }
  return lugares.sort((a, b) => a.distancia - b.distancia || a.nome.localeCompare(b.nome)).slice(0, limite);
}

const cache = new Map();

// Busca lugares reais ao redor do ponto. Tenta cada servidor Overpass até um responder corretamente.
export async function buscarLugaresReais(ponto, { raio, tipos, signal, cfg = CONFIG.mapa } = {}) {
  if (!cfg.ENABLE_REAL_PLACES) throw new ErroLugares('desativado', 'A busca de lugares reais está desativada (ENABLE_REAL_PLACES = false).');
  const consulta = montarConsulta(ponto, { raio, tipos, limite: cfg.maxLugares });
  if (cache.has(consulta)) return cache.get(consulta);
  const falhas = [];
  for (const url of cfg.OVERPASS_URLS) {
    if (signal?.aborted) throw new ErroLugares('cancelado', 'A busca foi cancelada.');
    const controle = new AbortController();
    let estourou = false;
    const timer = setTimeout(() => { estourou = true; controle.abort(); }, cfg.REQUEST_TIMEOUT);
    const cancelar = () => controle.abort();
    signal?.addEventListener('abort', cancelar, { once: true });
    try {
      const resposta = await fetch(url, { method: 'POST', body: new URLSearchParams({ data: consulta }), signal: controle.signal, credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin' });
      if (!resposta.ok) { falhas.push(`HTTP ${resposta.status}`); continue; }
      const corpo = await resposta.text();
      if (corpo.length > cfg.maxRespostaBytes) { falhas.push('resposta grande demais'); continue; }
      let dados;
      try { dados = JSON.parse(corpo); } catch { falhas.push('resposta inválida'); continue; }
      if (!Array.isArray(dados?.elements)) { falhas.push('resposta fora do formato'); continue; }
      const resultado = { lugares: normalizarLugares(dados, ponto, { tipos, limite: cfg.maxLugares }), servidor: new URL(url).hostname };
      cache.set(consulta, resultado);
      return resultado;
    } catch {
      if (signal?.aborted) throw new ErroLugares('cancelado', 'A busca foi cancelada.');
      falhas.push(estourou ? 'tempo esgotado' : 'sem conexão');
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancelar);
    }
  }
  throw new ErroLugares('indisponivel', `O serviço do OpenStreetMap não respondeu agora (${[...new Set(falhas)].join(', ')}). Tente de novo em instantes.`);
}
