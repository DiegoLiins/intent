// Testes de js/api.js com fetch substituído por respostas de teste (nenhuma rede é usada).
import { adaptarResposta, enviarIntencao, ErroApi, estadoIA, montarRequisicao, validarResposta } from '../js/api.js';
import { normalizarSolicitacao } from '../js/search.js';
import { criarCatalogo } from '../js/interpreter.js';
import { recomendar } from '../js/matcher.js';
import { CONFIG } from '../js/config.js';

const carregar = (c) => fetch(c).then((r) => r.json()).then((j) => j.itens);
const [restaurantes, destinos] = await Promise.all([carregar('../data/restaurants.json'), carregar('../data/destinations.json')]);
const vocab = criarCatalogo(restaurantes, destinos);
const fetchReal = window.fetch;
const URL_TESTE = 'https://exemplo.invalid/webhook-de-teste';
const cfg = (extra = {}) => ({ ...CONFIG.ia, N8N_WEBHOOK_URL: URL_TESTE, ENABLE_AI: true, AI_MODE: 'remote', REQUEST_TIMEOUT: 300, ...extra });
const RESPOSTA = { success: true, intent: 'restaurant_search', filters: { category: 'italiano', price: 'economico', location: null, occasion: 'jantar', additional_preferences: [] }, message: 'Encontrei opções compatíveis.' };

let ultima = null;
function falso(responder) {
  window.fetch = async (url, opcoes) => { ultima = { url, opcoes }; return responder(opcoes); };
}
const json = (dados, status = 200) => new Response(typeof dados === 'string' ? dados : JSON.stringify(dados), { status, headers: { 'Content-Type': 'application/json' } });

const resultados = [];
async function caso(nome, fn) {
  try { await fn(); resultados.push({ nome, ok: true }); } catch (e) { resultados.push({ nome, ok: false, erro: e.message }); } finally { window.fetch = fetchReal; }
}
const igual = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: esperado ${JSON.stringify(b)}, obtido ${JSON.stringify(a)}`); };
const certo = (v, msg) => { if (!v) throw new Error(msg); };
async function falhaCom(tipo, promessa) {
  try { await promessa; } catch (e) { if (e instanceof ErroApi && e.tipo === tipo) return e; throw new Error(`esperado erro ${tipo}, obtido ${e.tipo || e.message}`); }
  throw new Error(`esperado erro ${tipo}, mas não houve erro`);
}

await caso('Configuração publicada: IA desligada ou ligada a uma URL HTTPS', () => {
  const url = CONFIG.ia.N8N_WEBHOOK_URL;
  igual(typeof CONFIG.ia.ENABLE_AI, 'boolean', 'ENABLE_AI');
  igual(url === '' || url.startsWith('https://'), true, 'URL vazia ou HTTPS');
  igual(estadoIA().ativo, Boolean(url) && CONFIG.ia.ENABLE_AI && CONFIG.ia.AI_MODE === 'remote', 'estado');
});
await caso('Sem URL, nenhuma requisição é feita', async () => {
  let chamou = false; falso(() => { chamou = true; return json(RESPOSTA); });
  await falhaCom('configuracao', enviarIntencao('teste', {}, { cfg: { ...cfg(), N8N_WEBHOOK_URL: '' } }));
  certo(!chamou, 'fetch não deve ser chamado');
});
await caso('Recusa URL sem HTTPS ou com credenciais', () => {
  igual(estadoIA(cfg({ N8N_WEBHOOK_URL: 'http://exemplo.com/webhook' })).ativo, false, 'http');
  igual(estadoIA(cfg({ N8N_WEBHOOK_URL: 'https://user:senha@exemplo.com/webhook' })).ativo, false, 'credenciais');
  igual(estadoIA(cfg({ N8N_WEBHOOK_URL: 'http://localhost:5678/webhook/intent' })).ativo, true, 'localhost para testes');
});
await caso('AI_MODE local não usa a API', () => igual(estadoIA(cfg({ AI_MODE: 'local' })).ativo, false, 'estado'));
await caso('Envia POST em JSON no formato do contrato', async () => {
  falso(() => json(RESPOSTA));
  await enviarIntencao('Quero encontrar um restaurante italiano barato para jantar.', { area: 'restaurants' }, { cfg: cfg() });
  igual(ultima.url, URL_TESTE, 'URL');
  igual(ultima.opcoes.method, 'POST', 'método');
  igual(ultima.opcoes.headers['Content-Type'], 'application/json', 'cabeçalho');
  igual(ultima.opcoes.credentials, 'omit', 'sem cookies');
  igual(JSON.parse(ultima.opcoes.body), { message: 'Quero encontrar um restaurante italiano barato para jantar.', context: { area: 'restaurants', preferences: {} } }, 'corpo');
});
await caso('Limita o tamanho da mensagem enviada', () => {
  igual(montarRequisicao('a'.repeat(900)).message.length, CONFIG.ia.maxCaracteres, 'tamanho');
  igual(montarRequisicao('x', { area: 'outra' }).context.area, 'general', 'área inválida vira general');
});
await caso('Timeout configurável', async () => {
  falso((op) => new Promise((_, rejeitar) => op.signal.addEventListener('abort', () => rejeitar(new DOMException('abort', 'AbortError')))));
  const inicio = performance.now();
  await falhaCom('timeout', enviarIntencao('teste', {}, { cfg: cfg({ REQUEST_TIMEOUT: 150 }) }));
  certo(performance.now() - inicio < 1000, 'respeita o tempo configurado');
});
await caso('Cancelamento pelo usuário', async () => {
  falso((op) => new Promise((_, rejeitar) => op.signal.addEventListener('abort', () => rejeitar(new DOMException('abort', 'AbortError')))));
  const controle = new AbortController();
  setTimeout(() => controle.abort(), 30);
  await falhaCom('cancelado', enviarIntencao('teste', {}, { cfg: cfg(), signal: controle.signal }));
});
await caso('Falha de rede ou CORS', async () => {
  falso(() => Promise.reject(new TypeError('Failed to fetch')));
  await falhaCom('rede', enviarIntencao('teste', {}, { cfg: cfg() }));
});
await caso('Erro HTTP', async () => {
  falso(() => json({ erro: 'x' }, 503));
  const e = await falhaCom('http', enviarIntencao('teste', {}, { cfg: cfg() }));
  igual(e.detalhe.status, 503, 'status');
});
await caso('Resposta que não é JSON', async () => {
  falso(() => json('<html>erro</html>'));
  await falhaCom('json', enviarIntencao('teste', {}, { cfg: cfg() }));
});
await caso('Resposta grande demais', async () => {
  falso(() => json({ ...RESPOSTA, message: 'a'.repeat(200000) }));
  await falhaCom('contrato', enviarIntencao('teste', {}, { cfg: cfg() }));
});
await caso('Validação do contrato', () => {
  for (const [dados, tipo] of [[null, 'contrato'], [{ intent: 'restaurant_search' }, 'contrato'], [{ success: true, intent: 'comprar' }, 'contrato'], [{ success: true, intent: 'travel_search', filters: [] }, 'contrato'], [{ success: false, message: 'Não entendi' }, 'agente']]) {
    let erro = null; try { validarResposta(dados); } catch (e) { erro = e; }
    certo(erro && erro.tipo === tipo, `esperado ${tipo} para ${JSON.stringify(dados)}`);
  }
});
await caso('Campos extras e textos longos não passam adiante', () => {
  const r = validarResposta({ ...RESPOSTA, message: 'm'.repeat(2000), html: '<script>', suggestions: ['a', 1, 'b'] });
  igual(Object.keys(r).sort(), ['filters', 'intent', 'message', 'success', 'suggestions'], 'campos');
  igual(r.message.length, 500, 'mensagem limitada');
  igual(r.suggestions, ['a', 'b'], 'sugestões só texto');
});
await caso('Exemplo do contrato vira filtros do motor', () => {
  const s = normalizarSolicitacao(adaptarResposta(validarResposta(RESPOSTA), vocab), vocab);
  igual(s.intent, 'restaurant_search', 'intenção');
  igual(s.filters.restaurant.category, ['italiano'], 'categoria');
  igual(s.filters.restaurant.price, { min: 1, max: 2 }, 'preço');
  igual(s.filters.restaurant.occasion, ['jantar'], 'ocasião');
  igual(s.avisos, [], 'sem avisos');
  const r = recomendar(s, { restaurantes, destinos });
  certo(r.restaurantes.itens[0].item.categoria === 'italiano', 'recomenda italiano do catálogo');
});
await caso('Viagem: tipo, país, orçamento e duração', () => {
  const resp = validarResposta({ success: true, intent: 'travel_search', filters: { destination_type: 'praia', country: 'Brasil', budget: 'luxo', duration: '6 dias', travel_style: ['mergulho'], additional_preferences: ['clima-quente'] }, message: 'ok' });
  const s = normalizarSolicitacao(adaptarResposta(resp, vocab), vocab);
  igual(s.filters.travel.destination_type, ['praia'], 'tipo');
  igual(s.filters.travel.country, { names: ['Brasil'], regions: [] }, 'país');
  igual(s.filters.travel.budget.min_level, 4, 'orçamento');
  igual(s.filters.travel.duration, { min: 6, max: 6 }, 'duração');
  const r = recomendar(s, { restaurantes, destinos });
  igual(r.destinos.itens[0].item.id, 'fernando-de-noronha', 'primeiro');
});
await caso('Valores desconhecidos da IA são descartados, sem inventar registros', () => {
  const resp = validarResposta({ success: true, intent: 'restaurant_search', filters: { category: ['italiano', 'tailandes'], location: 'Bairro Inexistente', additional_preferences: ['vegetariano', 'drive-thru'] }, message: '' });
  const s = normalizarSolicitacao(adaptarResposta(resp, vocab), vocab);
  igual(s.filters.restaurant.category, ['italiano'], 'categoria');
  igual(s.filters.restaurant.location, null, 'bairro inexistente');
  igual(s.filters.restaurant.additional_preferences, ['vegetariano'], 'preferências');
  certo(s.avisos.length === 3, `três avisos, obtido ${s.avisos.length}`);
  const ids = new Set(restaurantes.map((x) => x.id));
  recomendar(s, { restaurantes, destinos }).restaurantes.itens.forEach((x) => certo(ids.has(x.item.id), 'registro do catálogo'));
});
await caso('Pedido de esclarecimento da IA', () => {
  const resp = validarResposta({ success: true, intent: 'clarification_required', filters: {}, message: 'Você prefere restaurante ou viagem?', suggestions: ['Restaurante', 'Viagem'] });
  const s = normalizarSolicitacao(adaptarResposta(resp, vocab), vocab);
  igual(s.clarification, { question: 'Você prefere restaurante ou viagem?', suggestions: ['Restaurante', 'Viagem'] }, 'esclarecimento');
});
await caso('Contexto: session_id válido é enviado; inválido é descartado', () => {
  igual(montarRequisicao('x', { session_id: 'abc12345-6789' }).context.session_id, 'abc12345-6789', 'válido');
  igual('session_id' in montarRequisicao('x', { session_id: '<script>' }).context, false, 'inválido');
  igual('session_id' in montarRequisicao('x').context, false, 'ausente');
});
await caso('Perfil para o agente: só com sinais suficientes e sem a pesquisa atual', async () => {
  const { contextoParaAgente } = await import('../js/personalization.js');
  const perfil = {
    restaurantes: { categorias: { italiano: 6, japones: 1, mexicano: -3 }, precos: { 1: 2, 2: 4 } },
    destinos: { categorias: { praia: 1 }, precos: {} },
    avaliacoes: {},
  };
  const dados = { ativa: true, historico: [{ texto: 'pizza barata' }, { texto: 'praia no Brasil' }], interacoes: [], avaliacoes: {} };
  const c = contextoParaAgente(dados, perfil, { textoAtual: 'Pizza barata' });
  igual(c.restaurants, { preferred_categories: ['italiano', 'japones'], preferred_price: ['moderado', 'economico'], avoided_categories: ['mexicano'] }, 'restaurantes');
  igual('travel' in c, false, 'viagens sem sinais suficientes');
  igual(c.recent_searches, ['praia no Brasil'], 'histórico sem a pesquisa atual');
  igual(contextoParaAgente({ ...dados, ativa: false }, perfil), {}, 'personalização desligada');
});


const falhas = resultados.filter((r) => !r.ok);
document.getElementById('resumo').innerHTML = `<span class="${falhas.length ? 'falha' : 'ok'}">${resultados.length - falhas.length} de ${resultados.length} testes passaram.</span>`;
document.getElementById('lista').innerHTML = resultados.map((r) => `<li class="${r.ok ? 'ok' : 'falha'}">${r.ok ? '✓' : '✗'} ${r.nome}${r.erro ? `<pre>${r.erro.replace(/</g, '&lt;')}</pre>` : ''}</li>`).join('');
window.resultadoTestes = resultados;

