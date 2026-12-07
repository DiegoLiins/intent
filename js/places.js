// Lugares reais ao redor de um ponto, vindos do OpenStreetMap pela API Overpass (pública, sem chave).
// Monta a consulta, tenta os servidores configurados em ordem e valida cada registro recebido.
import { CONFIG } from './config.js';
import { encontrar, normalizar } from './text.js';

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

// Cozinhas do INTENT e os valores de "cuisine" do OpenStreetMap que correspondem a cada uma.
export const COZINHAS_INTENT = Object.freeze({
  italiano: { rotulo: 'Italiana', osm: ['italian', 'pizza', 'pasta'] },
  japones: { rotulo: 'Japonesa', osm: ['japanese', 'sushi', 'ramen'] },
  brasileiro: { rotulo: 'Brasileira', osm: ['brazilian', 'regional', 'steak_house', 'barbecue'] },
  mexicano: { rotulo: 'Mexicana', osm: ['mexican', 'tex-mex'] },
  hamburgueria: { rotulo: 'Hambúrguer', osm: ['burger'] },
  pizzaria: { rotulo: 'Pizza', osm: ['pizza'] },
  saudavel: { rotulo: 'Saudável', osm: ['healthy', 'salad', 'vegetarian', 'vegan', 'juice', 'poke'] },
  chines: { rotulo: 'Chinesa', osm: ['chinese'] },
  arabe: { rotulo: 'Árabe', osm: ['arab', 'lebanese', 'turkish', 'kebab'] },
  'frutos-do-mar': { rotulo: 'Frutos do mar', osm: ['seafood', 'fish'] },
});

// Características que o usuário pode exigir. Só aparecem lugares que informam a característica no OpenStreetMap.
const sim = (...valores) => (v) => valores.includes(v);
export const GOSTOS = Object.freeze({
  vegano: { rotulo: 'Opção vegana', filtro: '["diet:vegan"~"^(yes|only|limited)$"]', tem: (t) => sim('yes', 'only', 'limited')(t['diet:vegan']) },
  vegetariano: { rotulo: 'Opção vegetariana', filtro: '["diet:vegetarian"~"^(yes|only|limited)$"]', tem: (t) => sim('yes', 'only', 'limited')(t['diet:vegetarian']) },
  'ar-livre': { rotulo: 'Mesas ao ar livre', filtro: '["outdoor_seating"="yes"]', tem: (t) => t.outdoor_seating === 'yes' },
  acessivel: { rotulo: 'Acessível', filtro: '["wheelchair"~"^(yes|designated)$"]', tem: (t) => sim('yes', 'designated')(t.wheelchair) },
  wifi: { rotulo: 'Wi-Fi', filtro: '["internet_access"~"^(wlan|yes|wifi)$"]', tem: (t) => sim('wlan', 'yes', 'wifi')(t.internet_access) },
  pet: { rotulo: 'Aceita pets', filtro: '["dog"~"^(yes|leashed)$"]', tem: (t) => sim('yes', 'leashed')(t.dog) },
  delivery: { rotulo: 'Delivery', filtro: '["delivery"="yes"]', tem: (t) => t.delivery === 'yes' },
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

const gostosValidos = (gostos) => [...new Set((gostos || []).filter((g) => GOSTOS[g]))];
const cozinhaValida = (c) => (COZINHAS_INTENT[c] ? c : '');

function tiposValidos(tipos) {
  const lista = [...new Set((tipos || []).filter((t) => TIPOS_LUGAR[t]))];
  return lista.length ? lista : [...CONFIG.mapa.tiposPadrao];
}

export function montarConsulta(ponto, { raio = CONFIG.mapa.raioPadrao, tipos, cozinha, gostos, limite = CONFIG.mapa.maxLugares } = {}) {
  if (!pontoValido(ponto)) throw new ErroLugares('ponto', 'Localização inválida.');
  const r = Math.round(Math.min(Math.max(Number(raio) || CONFIG.mapa.raioPadrao, 100), 10000));
  const lat = ponto.lat.toFixed(5);
  const lng = ponto.lng.toFixed(5);
  const c = cozinhaValida(cozinha);
  const filtroCozinha = c ? `["cuisine"~"(^|;) *(${COZINHAS_INTENT[c].osm.join('|')}) *(;|$)",i]` : '';
  const filtrosGosto = gostosValidos(gostos).map((g) => GOSTOS[g].filtro).join('');
  const partes = tiposValidos(tipos).flatMap((t) => TIPOS_LUGAR[t].filtros.map((f) => `nwr${f}${t === 'restaurantes' ? filtroCozinha : ''}${filtrosGosto}["name"](around:${r},${lat},${lng});`));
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
export function normalizarLugares(dados, ponto, { tipos, cozinha, gostos, limite = CONFIG.mapa.maxLugares } = {}) {
  const permitidos = new Set(tiposValidos(tipos));
  const exigidos = gostosValidos(gostos);
  const c = cozinhaValida(cozinha);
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
    const valoresCozinha = texto(tags.cuisine, 120).toLowerCase().split(';').map((v) => v.trim()).filter(Boolean);
    const cozinhas = Object.keys(COZINHAS_INTENT).filter((k) => COZINHAS_INTENT[k].osm.some((v) => valoresCozinha.includes(v)));
    const oferece = Object.keys(GOSTOS).filter((g) => GOSTOS[g].tem(tags));
    if (exigidos.some((g) => !oferece.includes(g)) || (c && classe.tipo === 'restaurantes' && !cozinhas.includes(c))) continue;
    vistos.add(id);
    const rua = [texto(tags['addr:street'], 80), texto(tags['addr:housenumber'], 12)].filter(Boolean).join(', ');
    const cozinha = texto(tags.cuisine, 80).split(';').map((c) => c.trim()).filter(Boolean).slice(0, 3).map((c) => COZINHAS[c] || c.replace(/_/g, ' '));
    lugares.push({
      id, nome, ...classe, cozinha, cozinhas, oferece, ...coordenadas,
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
export async function buscarLugaresReais(ponto, { raio, tipos, cozinha, gostos, signal, cfg = CONFIG.mapa } = {}) {
  if (!cfg.ENABLE_REAL_PLACES) throw new ErroLugares('desativado', 'A busca de lugares reais está desativada (ENABLE_REAL_PLACES = false).');
  const consulta = montarConsulta(ponto, { raio, tipos, cozinha, gostos, limite: cfg.maxLugares });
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
      const resultado = { lugares: normalizarLugares(dados, ponto, { tipos, cozinha, gostos, limite: cfg.maxLugares }), servidor: new URL(url).hostname };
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

// "Aberto agora" a partir do opening_hours do OpenStreetMap, pelo relógio do aparelho.
// Entende os formatos mais comuns (24/7; "Mo-Fr 08:00-18:00; Sa 09:00-13:00; Su off"). Devolve null quando não sabe.
const DIAS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
function expandirDias(trecho) {
  const dias = new Set();
  for (const parte of trecho.replace(/\s+/g, '').split(',')) {
    const [a, b] = parte.split('-');
    const ini = DIAS.indexOf(a);
    const fim = b === undefined ? ini : DIAS.indexOf(b);
    if (ini < 0 || fim < 0) return null;
    for (let d = ini; ; d = (d + 1) % 7) { dias.add(d); if (d === fim) break; }
  }
  return dias;
}
export function abertoAgora(horario, agora = new Date()) {
  const s = texto(horario, 300);
  if (!s) return null;
  if (s === '24/7') return true;
  const dia = agora.getDay();
  const ontem = (dia + 6) % 7;
  const minuto = agora.getHours() * 60 + agora.getMinutes();
  let hoje = [];
  let anterior = [];
  for (const regra of s.split(';').map((r) => r.trim()).filter(Boolean)) {
    const m = /^(?:([A-Za-z]{2}(?:\s*[-,]\s*[A-Za-z]{2})*)\s+)?(off|closed|\d{1,2}:\d{2}-\d{1,2}:\d{2}(?:\s*,\s*\d{1,2}:\d{2}-\d{1,2}:\d{2})*)$/.exec(regra);
    if (!m) return null;
    const dias = m[1] ? expandirDias(m[1]) : new Set([0, 1, 2, 3, 4, 5, 6]);
    if (!dias) return null;
    const intervalos = /^(off|closed)$/.test(m[2]) ? [] : m[2].split(',').map((iv) => {
      const [ini, fim] = iv.trim().split('-').map((h) => { const [hh, mm] = h.split(':').map(Number); return hh * 60 + mm; });
      return [ini, fim <= ini ? fim + 1440 : fim];
    });
    if (dias.has(dia)) hoje = intervalos;
    if (dias.has(ontem)) anterior = intervalos;
  }
  return hoje.some(([a, b]) => minuto >= a && minuto < b) || anterior.some(([, b]) => b > 1440 && minuto < b - 1440);
}

// Pedido "perto de mim" na busca em linguagem natural → parâmetros da página Mapa (ou null).
const PERTO = 'perto de mim|perto daqui|por perto|aqui perto|pertinho|proxim[oa]s? (de mim|daqui)|nas proximidades|ao meu redor|ao redor de mim|na minha regiao|nas redondezas|perto de onde estou|mais perto';
const TIPOS_TEXTO = [
  ['cafes', 'cafes?|cafeterias?|padarias?|confeitarias?|doces?|sorvetes?|sorveterias?'],
  ['bares', 'bar|bares|pubs?|chopp|cervejas?|drinks?|happy hour'],
  ['atracoes', 'museus?|atracoes|atracao|pontos? turisticos?|passeios?|o que fazer|mirantes?|monumentos?'],
  ['hospedagem', 'hoteis|hotel|hospedagem|pousadas?|hostels?|onde ficar|dormir'],
];
const GOSTO_DA_PREFERENCIA = { vegano: 'vegano', vegetariano: 'vegetariano', 'ao-ar-livre': 'ar-livre', 'pet-friendly': 'pet', acessivel: 'acessivel', delivery: 'delivery' };
export function consultaMapaDoTexto(textoOriginal, solicitacao) {
  const t = normalizar(textoOriginal);
  if (!encontrar(t, PERTO) || solicitacao?.intent === 'travel_search') return null;
  const r = solicitacao?.filters?.restaurant || {};
  const cozinha = (r.category || []).find((c) => COZINHAS_INTENT[c]) || '';
  const tipos = TIPOS_TEXTO.filter(([, padrao]) => encontrar(t, padrao)).map(([tipo]) => tipo);
  if ((r.occasion || []).includes('cafe') && !tipos.includes('cafes')) tipos.push('cafes');
  if (cozinha || !tipos.length || encontrar(t, 'restaurantes?|comer|comida|almoco|almocar|jantar|janta|lanche|lanchonete')) tipos.unshift('restaurantes');
  const gostos = (r.additional_preferences || []).map((p) => GOSTO_DA_PREFERENCIA[p]).filter(Boolean);
  if (encontrar(t, 'wi ?-?fi|internet')) gostos.push('wifi');
  const aberto = Boolean(encontrar(t, 'abert[oa]s?( agora)?|funcionando( agora)?'));
  const p = { ponto: 'minha', tipos: [...new Set(tipos)].join(','), cozinha, gostos: [...new Set(gostos)].join(','), aberto: aberto ? '1' : '', buscar: '1' };
  return new URLSearchParams(Object.entries(p).filter(([, v]) => v)).toString();
}
