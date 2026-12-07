// Fachada do motor: pesquisa por texto (modo local) ou por filtros estruturados (futura API externa).
// Valida a solicitação, usa apenas registros dos JSON e devolve resultados com pontuação e justificativas.
import { adaptarResposta, enviarIntencao, estadoIA } from './api.js';
import { carregarTudo } from './data.js';
import { criarCatalogo, INTENCOES, interpretar, SUGESTOES_PADRAO } from './interpreter.js';
import { recomendar } from './matcher.js';
import { rotulo, valores } from './labels.js';
import { normalizar } from './text.js';
import { ajuste, contextoParaAgente, lerDados, perfilAtual, personalizacaoAtiva } from './personalization.js';

const nivel = (v) => (Number.isInteger(v) && v >= 1 && v <= 4 ? v : null);
const inteiro = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);

function filtrarLista(valor, aceitos, campo, avisos) {
  if (!Array.isArray(valor)) return [];
  return valor.filter((v) => {
    const ok = aceitos.includes(v);
    if (!ok) avisos.push(`Valor ignorado em ${campo}: ${String(v)}`);
    return ok;
  });
}

// Normaliza uma solicitação externa (ex.: resposta da IA). Valores fora do vocabulário são descartados com aviso.
export function normalizarSolicitacao(entrada, catalogo) {
  const avisos = [];
  if (!entrada || typeof entrada !== 'object') throw new Error('Solicitação inválida.');
  if (!INTENCOES.includes(entrada.intent)) throw new Error(`Tipo de intenção desconhecido: ${String(entrada.intent)}`);
  const f = entrada.filters || {};
  const filters = {};
  const prefsR = [...valores('restaurantes', 'caracteristicas'), 'bem-avaliado'];
  const prefsV = [...valores('destinos', 'caracteristicas'), ...valores('destinos', 'clima').map((c) => `clima-${c}`), ...Array.from({ length: 12 }, (_, i) => `mes-${i + 1}`)];
  if (f.restaurant && entrada.intent !== 'travel_search') {
    const r = f.restaurant;
    const price = r.price && (nivel(r.price.min) || nivel(r.price.max)) ? { min: nivel(r.price.min) ?? 1, max: nivel(r.price.max) ?? 4 } : null;
    const loc = r.location || {};
    const neighborhoods = filtrarLista(loc.neighborhoods, catalogo.bairros, 'location.neighborhoods', avisos);
    const near = ['muito-perto', 'perto'].includes(loc.near_metro) ? loc.near_metro : null;
    filters.restaurant = {
      category: filtrarLista(r.category, valores('restaurantes', 'categoria'), 'category', avisos),
      price,
      location: neighborhoods.length || near ? { neighborhoods, near_metro: near } : null,
      occasion: filtrarLista(r.occasion, [...valores('restaurantes', 'refeicoes'), 'romantico', 'familia', 'grupos', 'rapido'], 'occasion', avisos),
      additional_preferences: filtrarLista(r.additional_preferences, prefsR, 'additional_preferences', avisos),
    };
  }
  if (f.travel && entrada.intent !== 'restaurant_search') {
    const t = f.travel;
    const c = t.country || {};
    const nomes = Array.isArray(c.names) ? c.names.map((n) => catalogo.paises.find((p) => normalizar(p) === normalizar(n)) ?? (avisos.push(`País fora do catálogo: ${String(n)}`), String(n))) : [];
    const b = t.budget || {};
    const budget = [b.min_level, b.max_level].some((x) => nivel(x)) || inteiro(b.max_value, 1, 1e7)
      ? { min_level: nivel(b.min_level), max_level: nivel(b.max_level), max_value: inteiro(b.max_value, 1, 1e7) } : null;
    const d = t.duration || {};
    const duration = inteiro(d.min, 1, 90) || inteiro(d.max, 1, 90) ? { min: inteiro(d.min, 1, 90) ?? 1, max: inteiro(d.max, 1, 90) ?? 90 } : null;
    const regions = filtrarLista(c.regions, valores('destinos', 'regiao'), 'country.regions', avisos);
    filters.travel = {
      destination_type: filtrarLista(t.destination_type, valores('destinos', 'categoria'), 'destination_type', avisos),
      country: nomes.length || regions.length ? { names: nomes, regions } : null,
      budget,
      duration,
      travel_style: filtrarLista(t.travel_style, [...valores('destinos', 'caracteristicas'), ...valores('destinos', 'categoria')], 'travel_style', avisos),
      additional_preferences: filtrarLista(t.additional_preferences, prefsV, 'additional_preferences', avisos),
    };
  }
  const clarification = entrada.intent === 'clarification_required'
    ? { question: String(entrada.clarification?.question || 'Pode dar mais detalhes sobre o que você procura?'), suggestions: Array.isArray(entrada.clarification?.suggestions) && entrada.clarification.suggestions.length ? entrada.clarification.suggestions.map(String).slice(0, 5) : [...SUGESTOES_PADRAO] }
    : null;
  return { intent: entrada.intent, filters, clarification, source: entrada.source || 'api', avisos };
}

async function catalogoCompleto() {
  const { restaurantes, destinos } = await carregarTudo();
  return { restaurantes, destinos, vocabulario: criarCatalogo(restaurantes, destinos) };
}

// Personalização opcional: calculada só com dados locais, independente do agente externo.
function opcoesPersonalizacao(cat) {
  if (!personalizacaoAtiva()) return {};
  const perfil = perfilAtual(cat);
  return { ajustar: (tipo, item) => ajuste(perfil, tipo, item) };
}
const recomendarPersonalizado = (solicitacao, cat) => {
  const opcoes = opcoesPersonalizacao(cat);
  return { ...recomendar(solicitacao, cat, undefined, opcoes), personalizado: Boolean(opcoes.ajustar) };
};

// Modo local: texto → interpretação por regras → recomendações.
export async function pesquisarTexto(texto) {
  const cat = await catalogoCompleto();
  const solicitacao = interpretar(texto, cat.vocabulario);
  return { solicitacao, ...recomendar(solicitacao, cat) };
}

const AREA_POR_INTENCAO = { restaurant_search: 'restaurants', travel_search: 'travel' };

// Localização em texto livre devolvida pelo agente (ex.: "Pinheiros"), usada para os restaurantes reais.
function localDoAgente(resposta) {
  const f = resposta?.filters || {};
  const v = f.restaurant?.location ?? f.location;
  return typeof v === 'string' ? v.slice(0, 80) : '';
}

// Identificador aleatório da aba, para a memória de conversa do agente. Não identifica a pessoa e some ao fechar a aba.
function idSessao() {
  try {
    let id = sessionStorage.getItem('intent.sessao');
    if (!id) { id = crypto.randomUUID(); sessionStorage.setItem('intent.sessao', id); }
    return id;
  } catch { return undefined; }
}

// Fluxo completo: usa o agente externo quando habilitado e válido; em qualquer falha, a interpretação local.
// Retorna também a origem da interpretação ('ia' ou 'local') e, se houver, o motivo do uso da reserva local.
export async function pesquisar(texto, { signal, aoConsultarIA } = {}) {
  const cat = await catalogoCompleto();
  const local = interpretar(texto, cat.vocabulario);
  const ia = estadoIA();
  if (ia.ativo) {
    aoConsultarIA?.();
    try {
      const dados = lerDados();
      const preferences = dados.ativa ? contextoParaAgente(dados, perfilAtual(cat), { textoAtual: texto }) : {};
      const contexto = { area: AREA_POR_INTENCAO[local.intent] || 'general', preferences, session_id: idSessao() };
      const resposta = await enviarIntencao(texto, contexto, { signal });
      const solicitacao = normalizarSolicitacao(adaptarResposta(resposta, cat.vocabulario), cat.vocabulario);
      if (solicitacao.avisos.length) console.warn('[INTENT] Resposta do agente com valores ignorados:', solicitacao.avisos);
      return { solicitacao, ...recomendarPersonalizado(solicitacao, cat), origem: 'ia', mensagemAgente: resposta.message, perfilEnviado: Object.keys(preferences).length > 0, localAgente: localDoAgente(resposta) };
    } catch (erro) {
      console.warn('[INTENT] Usando interpretação local:', erro.message);
      return { solicitacao: local, ...recomendarPersonalizado(local, cat), origem: 'local', reserva: { tipo: erro.tipo || 'contrato', mensagem: erro.message } };
    }
  }
  return { solicitacao: local, ...recomendarPersonalizado(local, cat), origem: 'local', motivoLocal: ia.motivo };
}

// Filtros estruturados (ex.: vindos da API externa) → recomendações.
export async function recomendarComFiltros(entrada) {
  const cat = await catalogoCompleto();
  const solicitacao = normalizarSolicitacao(entrada, cat.vocabulario);
  return { solicitacao, ...recomendar(solicitacao, cat) };
}

export const ROTULOS_INTENCAO = {
  restaurant_search: 'Busca de restaurantes',
  travel_search: 'Busca de viagens',
  general_search: 'Busca geral',
  clarification_required: 'Precisa de mais detalhes',
};

// Descreve os filtros identificados em texto legível (para exibição).
export function descreverFiltros(filters = {}) {
  const itens = [];
  const r = filters.restaurant;
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  if (r) {
    if (r.category.length) itens.push(['Categoria', r.category.map((c) => rotulo(c, 'restaurantes', 'categoria')).join(', ')]);
    if (r.price) itens.push(['Preço', r.price.min > 1 && (r.price.max ?? 4) === 4 ? `a partir de ${'$'.repeat(r.price.min)}` : r.price.min > 1 ? `${'$'.repeat(r.price.min)} a ${'$'.repeat(r.price.max)}` : `até ${'$'.repeat(r.price.max ?? 4)}`]);
    if (r.location?.neighborhoods.length) itens.push(['Bairro', r.location.neighborhoods.join(', ')]);
    if (r.location?.near_metro) itens.push(['Metrô', r.location.near_metro === 'muito-perto' ? 'até 300 m' : 'até 800 m']);
    if (r.occasion.length) itens.push(['Ocasião', r.occasion.map((o) => rotulo(o, 'restaurantes', ['cafe', 'almoco', 'jantar'].includes(o) ? 'refeicoes' : 'caracteristicas')).join(', ')]);
    if (r.additional_preferences.length) itens.push(['Preferências', r.additional_preferences.map((p) => (p === 'bem-avaliado' ? 'Bem avaliado' : rotulo(p, 'restaurantes', 'caracteristicas'))).join(', ')]);
  }
  const t = filters.travel;
  if (t) {
    if (t.destination_type.length) itens.push(['Tipo de destino', t.destination_type.map((c) => rotulo(c, 'destinos', 'categoria')).join(', ')]);
    if (t.country) itens.push(['Lugar', [...t.country.names, ...t.country.regions.map((x) => rotulo(x, 'destinos', 'regiao'))].join(', ')]);
    if (t.budget) {
      const b = t.budget;
      itens.push(['Orçamento', b.max_value ? `até R$ ${b.max_value.toLocaleString('pt-BR')}` : b.min_level && b.max_level ? `${rotulo(b.min_level, 'destinos', 'orcamento')} a ${rotulo(b.max_level, 'destinos', 'orcamento').toLowerCase()}` : b.min_level ? rotulo(b.min_level, 'destinos', 'orcamento') : `até ${rotulo(b.max_level, 'destinos', 'orcamento').toLowerCase()}`]);
    }
    if (t.duration) itens.push(['Duração', t.duration.min === t.duration.max ? `${t.duration.min} dias` : t.duration.max >= 60 ? `${t.duration.min}+ dias` : `${t.duration.min ?? 1} a ${t.duration.max} dias`]);
    if (t.travel_style.length) itens.push(['Estilo', t.travel_style.map((e) => rotulo(e, 'destinos', 'caracteristicas')).join(', ')]);
    const climas = t.additional_preferences.filter((p) => p.startsWith('clima-'));
    const meses = t.additional_preferences.filter((p) => p.startsWith('mes-'));
    const outras = t.additional_preferences.filter((p) => !p.startsWith('clima-') && !p.startsWith('mes-'));
    if (climas.length) itens.push(['Clima', climas.map((c) => rotulo(c.slice(6), 'destinos', 'clima')).join(', ')]);
    if (meses.length) itens.push(['Época', meses.map((m) => MES[Number(m.slice(4)) - 1]).join(', ')]);
    if (outras.length) itens.push(['Preferências', outras.map((p) => rotulo(p, 'destinos', 'caracteristicas')).join(', ')]);
  }
  return itens;
}
