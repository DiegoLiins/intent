// Comunicação com o agente de IA externo (n8n): POST em JSON, timeout, cancelamento,
// tratamento de erros e validação da resposta. Não contém credenciais nem lógica de IA.
import { CONFIG } from './config.js';
import { normalizar } from './text.js';

export const INTENCOES_API = ['restaurant_search', 'travel_search', 'general_search', 'clarification_required'];
const AREAS = ['restaurants', 'travel', 'general'];
const LIMITE_MENSAGEM = 500;

export class ErroApi extends Error {
  constructor(tipo, mensagem, detalhe = {}) {
    super(mensagem);
    this.name = 'ErroApi';
    this.tipo = tipo; // desativada | configuracao | timeout | cancelado | rede | http | json | contrato | agente
    this.detalhe = detalhe;
  }
}

function urlValida(url) {
  if (typeof url !== 'string' || !url.trim()) return { ok: false, motivo: 'A URL do webhook ainda não foi informada.' };
  let u;
  try { u = new URL(url); } catch { return { ok: false, motivo: 'A URL do webhook é inválida.' }; }
  if (u.username || u.password) return { ok: false, motivo: 'A URL do webhook não pode conter usuário ou senha.' };
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return { ok: false, motivo: 'A URL do webhook precisa usar HTTPS.' };
  return { ok: true, motivo: '' };
}

// Indica se o agente externo deve ser usado e, se não, por quê.
export function estadoIA(cfg = CONFIG.ia) {
  if (!cfg.ENABLE_AI) return { ativo: false, motivo: 'A IA externa está desativada (ENABLE_AI = false).' };
  if (cfg.AI_MODE !== 'remote') return { ativo: false, motivo: 'O modo configurado é o local (AI_MODE = "local").' };
  const url = urlValida(cfg.N8N_WEBHOOK_URL);
  return url.ok ? { ativo: true, motivo: '' } : { ativo: false, motivo: url.motivo };
}

export function montarRequisicao(message, { area = 'general', preferences = {}, session_id: sessao } = {}) {
  const context = {
    area: AREAS.includes(area) ? area : 'general',
    preferences: preferences && typeof preferences === 'object' && !Array.isArray(preferences) ? preferences : {},
  };
  if (typeof sessao === 'string' && /^[\w-]{8,64}$/.test(sessao)) context.session_id = sessao;
  return { message: String(message ?? '').trim().slice(0, CONFIG.ia.maxCaracteres), context };
}

const ehObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const textoCurto = (v, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : null);

// Valida a estrutura da resposta (contrato provisório v1). Não confia no conteúdo: só copia campos conhecidos.
export function validarResposta(dados) {
  if (!ehObjeto(dados)) throw new ErroApi('contrato', 'A resposta do agente não é um objeto JSON.');
  if (typeof dados.success !== 'boolean') throw new ErroApi('contrato', 'O campo "success" está ausente ou não é booleano.');
  const mensagem = typeof dados.message === 'string' ? dados.message.trim().slice(0, LIMITE_MENSAGEM) : '';
  if (!dados.success) throw new ErroApi('agente', mensagem || 'O agente não conseguiu interpretar a intenção.');
  if (!INTENCOES_API.includes(dados.intent)) throw new ErroApi('contrato', `Tipo de intenção desconhecido: ${String(dados.intent).slice(0, 40)}.`);
  if (dados.filters != null && !ehObjeto(dados.filters)) throw new ErroApi('contrato', 'O campo "filters" deve ser um objeto.');
  const sugestoes = Array.isArray(dados.suggestions) ? dados.suggestions.map((s) => textoCurto(s)).filter(Boolean).slice(0, 5) : [];
  return { success: true, intent: dados.intent, filters: dados.filters || {}, message: mensagem, suggestions: sugestoes };
}

// Envia a intenção ao webhook e devolve a resposta validada. Lança ErroApi em qualquer falha.
export async function enviarIntencao(message, contexto = {}, { signal, cfg = CONFIG.ia } = {}) {
  const estado = estadoIA(cfg);
  if (!estado.ativo) throw new ErroApi(urlValida(cfg.N8N_WEBHOOK_URL).ok ? 'desativada' : 'configuracao', estado.motivo);
  const corpo = montarRequisicao(message, contexto);
  if (!corpo.message) throw new ErroApi('contrato', 'A intenção está vazia.');

  const controle = new AbortController();
  let estourou = false;
  const timer = setTimeout(() => { estourou = true; controle.abort(); }, cfg.REQUEST_TIMEOUT);
  const cancelar = () => controle.abort();
  if (signal) {
    if (signal.aborted) controle.abort();
    else signal.addEventListener('abort', cancelar, { once: true });
  }

  let resposta;
  try {
    resposta = await fetch(cfg.N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(corpo),
      signal: controle.signal,
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    });
  } catch (erro) {
    if (estourou) throw new ErroApi('timeout', `O agente não respondeu em ${Math.round(cfg.REQUEST_TIMEOUT / 1000)} s.`);
    if (controle.signal.aborted) throw new ErroApi('cancelado', 'A consulta ao agente foi cancelada.');
    throw new ErroApi('rede', 'Não foi possível conectar ao agente: rede indisponível ou CORS não liberado.', { causa: erro.message });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancelar);
  }

  if (!resposta.ok) throw new ErroApi('http', `O agente respondeu com erro HTTP ${resposta.status}.`, { status: resposta.status });
  let texto;
  try { texto = await resposta.text(); } catch { throw new ErroApi('rede', 'A resposta do agente foi interrompida.'); }
  if (texto.length > cfg.maxRespostaBytes) throw new ErroApi('contrato', 'A resposta do agente é grande demais.');
  let dados;
  try { dados = JSON.parse(texto); } catch { throw new ErroApi('json', 'A resposta do agente não é um JSON válido.'); }
  return validarResposta(dados);
}

// ---- Adaptação do contrato da API para a solicitação do motor de recomendações ----

const SINONIMOS = {
  category: { italiano: 'italiano', italiana: 'italiano', japones: 'japones', japonesa: 'japones', brasileiro: 'brasileiro', brasileira: 'brasileiro', mexicano: 'mexicano', mexicana: 'mexicano', hamburgueria: 'hamburgueria', hamburguer: 'hamburgueria', pizzaria: 'pizzaria', pizza: 'pizzaria', saudavel: 'saudavel', 'comida saudavel': 'saudavel' },
  occasion: { cafe: 'cafe', 'cafe da manha': 'cafe', almoco: 'almoco', jantar: 'jantar', romantico: 'romantico', romantica: 'romantico', familia: 'familia', grupos: 'grupos', grupo: 'grupos', amigos: 'grupos', rapido: 'rapido' },
  destination_type: { praia: 'praia', praias: 'praia', natureza: 'natureza', cidade: 'cidade', 'grande cidade': 'cidade', 'grandes cidades': 'cidade', historico: 'historico', historicos: 'historico', romantico: 'romantico', aventura: 'aventura' },
  region: { europa: 'europa', asia: 'asia', 'america do sul': 'america-do-sul', 'america-do-sul': 'america-do-sul', 'america do norte': 'america-do-norte', 'america-do-norte': 'america-do-norte', africa: 'africa', oceania: 'oceania' },
};
const PRECO = { 'muito-barato': { min: 1, max: 1 }, barato: { min: 1, max: 2 }, economico: { min: 1, max: 2 }, acessivel: { min: 1, max: 2 }, moderado: { min: 2, max: 3 }, medio: { min: 2, max: 3 }, caro: { min: 3, max: 4 }, sofisticado: { min: 3, max: 4 }, luxo: { min: 4, max: 4 } };
const ORCAMENTO = { barato: { max_level: 2 }, economico: { max_level: 2 }, moderado: { min_level: 2, max_level: 2 }, alto: { min_level: 3, max_level: 3 }, luxo: { min_level: 4 } };

const chave = (v) => normalizar(v).replace(/_/g, '-');
const comoLista = (v) => (v == null ? [] : (Array.isArray(v) ? v : [v])).filter((x) => typeof x === 'string' || typeof x === 'number').slice(0, 20);
const mapear = (v, tabela) => comoLista(v).map((x) => { const k = chave(x); return tabela[k] ?? tabela[k.replace(/-/g, ' ')] ?? k; });
const idPreferencia = (v) => chave(v).replace(/\s+/g, '-');

function precoRestaurante(p) {
  if (p == null) return null;
  if (Number.isInteger(p)) return { min: 1, max: p };
  if (ehObjeto(p)) return { min: p.min ?? 1, max: p.max ?? 4 };
  return PRECO[chave(p)] ?? null;
}
function orcamentoViagem(b) {
  if (b == null) return null;
  if (typeof b === 'number') return { max_value: Math.round(b) };
  if (ehObjeto(b)) return b;
  const base = ORCAMENTO[chave(b)];
  return base ? { min_level: null, max_level: null, max_value: null, ...base } : null;
}
function duracaoViagem(d) {
  if (d == null) return null;
  if (Number.isInteger(d)) return { min: d, max: d };
  if (ehObjeto(d)) return d;
  const m = /(\d+)/.exec(String(d));
  if (m) return { min: Number(m[1]), max: Number(m[1]) };
  return chave(d) === 'fim de semana' ? { min: 2, max: 3 } : null;
}
function localRestaurante(l, bairros) {
  if (l == null) return null;
  const lista = ehObjeto(l) ? comoLista(l.neighborhoods ?? l.neighborhood) : comoLista(l);
  const neighborhoods = lista.map((x) => bairros.find((b) => normalizar(b) === normalizar(x)) ?? String(x)).filter((x) => !normalizar(x).includes('metro'));
  const metroTexto = lista.some((x) => normalizar(x).includes('metro'));
  const near = ehObjeto(l) && l.near_metro ? (l.near_metro === 'muito-perto' ? 'muito-perto' : 'perto') : metroTexto ? 'perto' : null;
  return neighborhoods.length || near ? { neighborhoods, near_metro: near } : null;
}
function paisViagem(c, paises) {
  if (c == null) return null;
  const nomes = ehObjeto(c) ? [...comoLista(c.names), ...comoLista(c.regions)] : comoLista(c);
  const names = []; const regions = [];
  nomes.forEach((n) => {
    const regiao = SINONIMOS.region[chave(n)];
    if (regiao) regions.push(regiao);
    else names.push(paises.find((p) => normalizar(p) === normalizar(n)) ?? String(n));
  });
  return names.length || regions.length ? { names, regions } : null;
}

// Converte os filtros da API (contrato v1, campos planos) para a solicitação aceita pelo motor.
// Valores desconhecidos são mantidos como texto para que a validação do motor os descarte com aviso.
export function adaptarResposta(resposta, vocabulario) {
  const f = resposta.filters || {};
  const origemR = ehObjeto(f.restaurant) ? f.restaurant : f;
  const origemV = ehObjeto(f.travel) ? f.travel : f;
  const filters = {};
  if (resposta.intent === 'restaurant_search' || resposta.intent === 'general_search') {
    filters.restaurant = {
      category: mapear(origemR.category, SINONIMOS.category),
      price: precoRestaurante(origemR.price),
      location: localRestaurante(origemR.location, vocabulario.bairros),
      occasion: mapear(origemR.occasion, SINONIMOS.occasion),
      additional_preferences: comoLista(origemR.additional_preferences).map(idPreferencia),
    };
  }
  if (resposta.intent === 'travel_search' || resposta.intent === 'general_search') {
    filters.travel = {
      destination_type: mapear(origemV.destination_type, SINONIMOS.destination_type),
      country: paisViagem(origemV.country, vocabulario.paises),
      budget: orcamentoViagem(origemV.budget),
      duration: duracaoViagem(origemV.duration),
      travel_style: comoLista(origemV.travel_style).map(idPreferencia),
      additional_preferences: comoLista(origemV.additional_preferences).map(idPreferencia),
    };
  }
  if (resposta.intent === 'general_search') {
    // Em buscas gerais, preferências de um domínio não se aplicam ao outro: a validação descarta o que não existir.
    filters.restaurant.additional_preferences = filters.restaurant.additional_preferences.filter((p) => !p.startsWith('clima-') && !p.startsWith('mes-'));
  }
  const clarification = resposta.intent === 'clarification_required'
    ? { question: resposta.message || 'Pode dar mais detalhes sobre o que você procura?', suggestions: resposta.suggestions }
    : null;
  return { intent: resposta.intent, filters, clarification, source: 'api' };
}
