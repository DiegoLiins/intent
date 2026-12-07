// Testes de js/places.js com fetch substituído por respostas de teste (nenhuma rede é usada).
import { abertoAgora, buscarLugaresReais, consultaMapaDoTexto, distancia, ErroLugares, montarConsulta, normalizarLugares, textoDistancia } from '../js/places.js';
import { prepararLugares } from '../js/map.js';
import { interpretar, criarCatalogo } from '../js/interpreter.js';
import { validarDestino } from '../js/schema.js';
import { CONFIG } from '../js/config.js';
import { detectarLocal, filtrarReais, validarReal } from '../js/real.js';

const fetchReal = window.fetch;
const KYOTO = { lat: 35.0116, lng: 135.7681 };
const cfg = (extra = {}) => ({ ...CONFIG.mapa, OVERPASS_URLS: ['https://a.invalid/api', 'https://b.invalid/api'], REQUEST_TIMEOUT: 200, ...extra });
const no = (id, tags, lat = 35.012, lon = 135.769) => ({ type: 'node', id, lat, lon, tags });
const RESPOSTA = { elements: [
  no(1, { amenity: 'restaurant', name: 'Restaurante Perto', cuisine: 'japanese;sushi', 'addr:street': 'Rua A', 'addr:housenumber': '10', website: 'https://exemplo.org' }, 35.0117, 135.7682),
  no(2, { tourism: 'museum', name: 'Museu Longe', website: 'javascript:alert(1)' }, 35.02, 135.78),
  { type: 'way', id: 3, center: { lat: 35.013, lon: 135.77 }, tags: { historic: 'castle', name: 'Castelo', website: 'http://inseguro.org' } },
  no(4, { amenity: 'restaurant' }),
  no(5, { amenity: 'restaurant', name: 'Sem coordenada' }, 999, 0),
  no(6, { amenity: 'pharmacy', name: 'Farmácia' }),
  no(1, { amenity: 'restaurant', name: 'Restaurante Perto' }),
  no(7, { amenity: 'restaurant', name: '<img src=x onerror=alert(1)>' }),
] };
const json = (d, status = 200) => new Response(typeof d === 'string' ? d : JSON.stringify(d), { status, headers: { 'Content-Type': 'application/json' } });
let chamadas = [];
const falso = (respostas) => { chamadas = []; window.fetch = async (url, op) => { chamadas.push({ url, op }); const r = respostas[chamadas.length - 1] ?? respostas.at(-1); return typeof r === 'function' ? r(op) : r.clone(); }; };

const resultados = [];
async function caso(nome, fn) {
  try { await fn(); resultados.push({ nome, ok: true }); } catch (e) { resultados.push({ nome, ok: false, erro: e.message }); } finally { window.fetch = fetchReal; }
}
const igual = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: esperado ${JSON.stringify(b)}, obtido ${JSON.stringify(a)}`); };
const certo = (v, msg) => { if (!v) throw new Error(msg); };
async function falhaCom(tipo, promessa) {
  try { await promessa; } catch (e) { if (e instanceof ErroLugares && e.tipo === tipo) return e; throw new Error(`esperado erro ${tipo}, obtido ${e.tipo || e.message}`); }
  throw new Error(`esperado erro ${tipo}, mas não houve erro`);
}

await caso('Configuração: servidores Overpass em HTTPS e mapas do OpenStreetMap', () => {
  certo(CONFIG.mapa.OVERPASS_URLS.length >= 2 && CONFIG.mapa.OVERPASS_URLS.every((u) => u.startsWith('https://')), 'URLs');
  certo(CONFIG.mapa.TILE_URL.startsWith('https://tile.openstreetmap.org/'), 'tiles');
});
await caso('Todos os destinos têm coordenadas válidas', async () => {
  const destinos = (await fetchReal('../data/destinations.json').then((r) => r.json())).itens;
  certo(destinos.every((d) => d.coordenadas && validarDestino(d).length === 0), 'coordenadas');
  certo(validarDestino({ ...destinos[0], coordenadas: { lat: 200, lng: 0 } }).includes('coordenadas'), 'latitude inválida aceita');
});
await caso('Consulta usa o raio, o ponto e só os tipos escolhidos', () => {
  const q = montarConsulta(KYOTO, { raio: 1000, tipos: ['restaurantes'] });
  certo(q.includes('around:1000,35.01160,135.76810') && q.includes('restaurant') && !q.includes('museum'), q);
  certo(q.startsWith('[out:json]') && q.includes('["name"]'), 'formato');
});
await caso('Raio é limitado entre 100 m e 10 km, e tipo desconhecido cai no padrão', () => {
  certo(montarConsulta(KYOTO, { raio: 999999, tipos: ['xyz'] }).includes('around:10000,'), 'máximo');
  certo(montarConsulta(KYOTO, { raio: 5 }).includes('around:100,'), 'mínimo');
});
await caso('Ponto inválido não gera consulta', async () => {
  await falhaCom('ponto', (async () => montarConsulta({ lat: 'x', lng: 0 }))());
});
await caso('Normalização: descarta sem nome, sem coordenada, fora dos tipos e duplicados; ordena por distância', () => {
  const l = normalizarLugares(RESPOSTA, KYOTO, { tipos: ['restaurantes', 'atracoes'] });
  igual(l.map((x) => x.nome), ['Restaurante Perto', '<img src=x onerror=alert(1)>', 'Castelo', 'Museu Longe'], 'nomes');
  igual(l[0].cozinha, ['japonesa', 'sushi'], 'cozinha');
  igual(l[0].endereco, 'Rua A, 10', 'endereço');
  igual(l[0].fonte, 'OpenStreetMap', 'fonte');
  igual(l.find((x) => x.nome === 'Castelo').id, 'way/3', 'centro de way');
});
await caso('Normalização: só aceita sites HTTPS', () => {
  const l = normalizarLugares(RESPOSTA, KYOTO, { tipos: ['restaurantes', 'atracoes'] });
  igual(l.find((x) => x.nome === 'Restaurante Perto').site, 'https://exemplo.org/', 'https');
  igual(l.find((x) => x.nome === 'Museu Longe').site, '', 'javascript:');
  igual(l.find((x) => x.nome === 'Castelo').site, '', 'http');
});
await caso('Normalização respeita o limite e tolera resposta sem elements', () => {
  igual(normalizarLugares(RESPOSTA, KYOTO, { tipos: ['restaurantes', 'atracoes'], limite: 2 }).length, 2, 'limite');
  igual(normalizarLugares({}, KYOTO), [], 'vazio');
  igual(normalizarLugares(null, KYOTO), [], 'nulo');
});
await caso('Distância e texto de distância', () => {
  const d = distancia(KYOTO, { lat: 35.0206, lng: 135.7681 });
  certo(d > 990 && d < 1010, `distância ${d}`);
  igual(textoDistancia(347), '350 m', 'metros');
  igual(textoDistancia(1530), '1,5 km', 'km');
});
await caso('Envia POST simples (sem cabeçalhos extras nem cookies) e devolve os lugares', async () => {
  falso([json(RESPOSTA)]);
  const r = await buscarLugaresReais({ lat: 35.0117, lng: 135.7683 }, { raio: 1000, tipos: ['restaurantes'], cfg: cfg() });
  igual(chamadas.length, 1, 'chamadas');
  igual(chamadas[0].op.method, 'POST', 'método');
  certo(chamadas[0].op.body instanceof URLSearchParams && chamadas[0].op.body.get('data').includes('around:1000'), 'corpo');
  certo(!chamadas[0].op.headers && chamadas[0].op.credentials === 'omit', 'cabeçalhos/cookies');
  igual(r.servidor, 'a.invalid', 'servidor');
  igual(r.lugares.map((x) => x.nome), ['Restaurante Perto', '<img src=x onerror=alert(1)>'], 'lugares');
});
await caso('Se o primeiro servidor falhar (HTTP 429), usa o próximo', async () => {
  falso([json({ erro: 1 }, 429), json(RESPOSTA)]);
  const r = await buscarLugaresReais({ lat: 35.0118, lng: 135.7684 }, { tipos: ['restaurantes'], cfg: cfg() });
  igual(chamadas.length, 2, 'chamadas'); igual(r.servidor, 'b.invalid', 'servidor');
});
await caso('Resposta que não é JSON (página de erro) passa para o próximo servidor', async () => {
  falso([new Response('<html>erro</html>', { status: 200 }), json(RESPOSTA)]);
  const r = await buscarLugaresReais({ lat: 35.0119, lng: 135.7685 }, { tipos: ['restaurantes'], cfg: cfg() });
  igual(r.servidor, 'b.invalid', 'servidor');
});
await caso('Todos os servidores fora do ar: erro claro, sem lugares inventados', async () => {
  falso([async () => { throw new TypeError('Failed to fetch'); }]);
  const e = await falhaCom('indisponivel', buscarLugaresReais({ lat: 35.012, lng: 135.7686 }, { tipos: ['restaurantes'], cfg: cfg() }));
  certo(e.message.includes('sem conexão'), e.message);
});
await caso('Tempo esgotado em todos os servidores', async () => {
  falso([(op) => new Promise((_, falha) => op.signal.addEventListener('abort', () => falha(new DOMException('abort', 'AbortError'))))]);
  const e = await falhaCom('indisponivel', buscarLugaresReais({ lat: 35.0121, lng: 135.7687 }, { tipos: ['restaurantes'], cfg: cfg({ REQUEST_TIMEOUT: 50 }) }));
  certo(e.message.includes('tempo esgotado'), e.message);
});
await caso('Cancelamento pelo usuário', async () => {
  const c = new AbortController();
  falso([(op) => new Promise((_, falha) => op.signal.addEventListener('abort', () => falha(new DOMException('abort', 'AbortError'))))]);
  const p = buscarLugaresReais({ lat: 35.0122, lng: 135.7688 }, { tipos: ['restaurantes'], cfg: cfg({ REQUEST_TIMEOUT: 5000 }), signal: c.signal });
  setTimeout(() => c.abort(), 20);
  await falhaCom('cancelado', p);
});
await caso('Desativado: nenhuma requisição é feita', async () => {
  let chamou = false; window.fetch = async () => { chamou = true; return json(RESPOSTA); };
  await falhaCom('desativado', buscarLugaresReais(KYOTO, { cfg: cfg({ ENABLE_REAL_PLACES: false }) }));
  certo(!chamou, 'fez requisição');
});
await caso('Mesma busca repetida usa o cache (não sobrecarrega o serviço)', async () => {
  falso([json(RESPOSTA)]);
  const p = { lat: 35.0123, lng: 135.7689 };
  await buscarLugaresReais(p, { tipos: ['restaurantes'], cfg: cfg() });
  await buscarLugaresReais(p, { tipos: ['restaurantes'], cfg: cfg() });
  igual(chamadas.length, 1, 'chamadas');
});

await caso('Cozinha e gostos entram na consulta (cozinha só nos restaurantes)', () => {
  const q = montarConsulta(KYOTO, { tipos: ['restaurantes', 'cafes'], cozinha: 'italiano', gostos: ['vegano', 'xyz'] });
  certo(q.includes('["cuisine"~"(^|;) *(italian|pizza|pasta) *(;|$)",i]'), 'cozinha');
  certo((q.match(/diet:vegan/g) || []).length === 3, 'vegano em todos os tipos');
  certo((q.match(/cuisine/g) || []).length === 1, 'cozinha só em restaurantes');
  certo(!q.includes('xyz'), 'gosto desconhecido');
});
await caso('Normalização: exige os gostos e a cozinha pedidos e informa o que o lugar oferece', () => {
  const dados = { elements: [
    no(10, { amenity: 'restaurant', name: 'Pizza Vegana', cuisine: 'pizza', 'diet:vegan': 'yes', outdoor_seating: 'yes' }),
    no(11, { amenity: 'restaurant', name: 'Pizza Comum', cuisine: 'pizza' }),
    no(12, { amenity: 'restaurant', name: 'Sushi Vegano', cuisine: 'sushi', 'diet:vegan': 'only' }),
  ] };
  const l = normalizarLugares(dados, KYOTO, { tipos: ['restaurantes'], cozinha: 'italiano', gostos: ['vegano'] });
  igual(l.map((x) => x.nome), ['Pizza Vegana'], 'filtrados');
  igual(l[0].oferece, ['vegano', 'ar-livre'], 'oferece');
  igual(l[0].cozinhas, ['italiano', 'pizzaria'], 'cozinhas');
});
await caso('Aberto agora: formatos comuns, madrugada e formatos desconhecidos', () => {
  const seg10h = new Date(2026, 11, 7, 10, 0);
  const dom10h = new Date(2026, 11, 6, 10, 0);
  igual(seg10h.getDay(), 1, 'data de teste');
  igual(abertoAgora('Mo-Fr 08:00-18:00; Sa 09:00-13:00; Su off', seg10h), true, 'segunda');
  igual(abertoAgora('Mo-Fr 08:00-18:00; Sa 09:00-13:00; Su off', dom10h), false, 'domingo');
  igual(abertoAgora('Mo-Fr 11:30-15:00,18:00-23:00', new Date(2026, 11, 7, 16, 0)), false, 'intervalo');
  igual(abertoAgora('Mo-Su 18:00-02:00', new Date(2026, 11, 8, 1, 0)), true, 'depois da meia-noite');
  igual(abertoAgora('24/7', seg10h), true, '24/7');
  igual(abertoAgora('Mo-Fr 08:00-18:00; PH off', seg10h), null, 'feriado desconhecido');
  igual(abertoAgora('', seg10h), null, 'vazio');
});
await caso('Preparar lugares: motivos, filtro "aberto agora" e preferidos primeiro', () => {
  const base = { cozinha: [], oferece: [], horario: '', distancia: 0 };
  const lugares = [
    { ...base, id: 'a', nome: 'Perto', cozinhas: ['japones'], distancia: 100, horario: '24/7' },
    { ...base, id: 'b', nome: 'Italiano', cozinhas: ['italiano'], oferece: ['vegano'], distancia: 500, horario: '24/7' },
    { ...base, id: 'c', nome: 'Sem horário', cozinhas: ['italiano'], distancia: 50 },
  ];
  const r = prepararLugares(lugares, { cozinha: '', gostos: ['vegano'], aberto: true, preferidas: ['italiano'] });
  igual(r.lugares.map((l) => l.id), ['b', 'a'], 'ordem');
  igual(r.ocultos, 1, 'ocultos'); igual(r.semHorario, 1, 'sem horário');
  igual(r.lugares[0].motivos.map((m) => m.texto), ['Opção vegana', 'Aberto agora', 'Você costuma escolher italiano'], 'motivos');
});
await caso('Busca "perto de mim" vira parâmetros do mapa', async () => {
  const [rs, ds] = await Promise.all(['restaurants', 'destinations'].map((n) => fetchReal(`../data/${n}.json`).then((r) => r.json()).then((d) => d.itens)));
  const cat = criarCatalogo(rs, ds);
  const mapa = (t) => Object.fromEntries(new URLSearchParams(consultaMapaDoTexto(t, interpretar(t, cat)) || 'nada=1'));
  igual(mapa('pizza vegana perto de mim'), { ponto: 'minha', tipos: 'restaurantes', cozinha: 'pizzaria', gostos: 'vegano', buscar: '1' }, 'pizza vegana');
  igual(mapa('café com wi-fi aberto agora por perto'), { ponto: 'minha', tipos: 'cafes', gostos: 'wifi', aberto: '1', buscar: '1' }, 'café');
  igual(mapa('restaurante italiano barato para jantar'), { nada: '1' }, 'sem "perto"');
  igual(mapa('viagem de praia perto de mim'), { nada: '1' }, 'viagem');
});

const INDICE = [
  { id: 'sao-paulo', nome: 'São Paulo', bairros: ['Pinheiros', 'Centro', 'Vila Madalena'] },
  { id: 'rio-de-janeiro', nome: 'Rio de Janeiro', bairros: ['Copacabana', 'Centro'] },
  { id: 'recife', nome: 'Recife', bairros: ['Boa Viagem', 'Centro'] },
];
await caso('Reais: cidade e bairro citados no texto ou pelo agente', () => {
  igual(detectarLocal('japonês em Pinheiros', INDICE)?.cidade.id, 'sao-paulo', 'bairro único define a cidade');
  igual(detectarLocal('pizza no centro do Recife', INDICE)?.bairro, 'Centro', 'bairro com cidade');
  igual(detectarLocal('restaurante no centro', INDICE), null, 'bairro ambíguo sem cidade');
  igual(detectarLocal('jantar romântico', INDICE, 'Copacabana')?.cidade.id, 'rio-de-janeiro', 'localização do agente');
  igual(detectarLocal('comer em sp', INDICE)?.bairro, '', 'só a cidade');
});
const R = (id, extra) => ({ id: `osm-n${id}`, nome: `R${id}`, lat: -23.5, lng: -46.6, osm: `node/${id}`, cozinhas: [], categorias: [], caracteristicas: [], ...extra });
await caso('Reais: filtros por cozinha, bairro, característica e horário; não inventa dados', () => {
  const itens = [R(1, { categorias: ['italiano'], bairro: 'Pinheiros', caracteristicas: ['vegano'], horario: '24/7' }), R(2, { categorias: ['italiano'], bairro: 'Centro' }), R(3, { categorias: ['japones'], bairro: 'Pinheiros' })];
  igual(filtrarReais(itens, { categoria: 'italiano' }).map((r) => r.id), ['osm-n1', 'osm-n2'], 'cozinha (mais informações primeiro)');
  igual(filtrarReais(itens, { bairro: 'pinheiros', gostos: ['vegano'] }).map((r) => r.id), ['osm-n1'], 'bairro e característica');
  igual(filtrarReais(itens, { aberto: true }).map((r) => r.id), ['osm-n1'], 'aberto agora só com horário informado');
  igual(validarReal(R(4)).length, 0, 'registro válido');
  igual(validarReal({ ...R(5), site: 'javascript:alert(1)' }), ['site'], 'site inseguro recusado');
  igual(validarReal({ ...R(6), id: 'ficticio-1' }), ['id'], 'id fora do padrão OSM');
});

const ok = resultados.filter((r) => r.ok).length;
document.getElementById('resumo').textContent = `${ok} de ${resultados.length} testes passaram.`;
document.getElementById('resumo').className = ok === resultados.length ? 'ok' : 'falha';
document.getElementById('lista').innerHTML = resultados.map((r) => `<li class="${r.ok ? 'ok' : 'falha'}">${r.ok ? '✓' : '✗'} ${r.nome}${r.ok ? '' : `<pre>${r.erro.replace(/</g, '&lt;')}</pre>`}</li>`).join('');
window.__resultados = resultados;
