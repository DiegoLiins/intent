// Personalização demonstrativa, guardada só no localStorage: histórico de pesquisas, interações e avaliações.
// Calcula afinidades por regras simples (pesos e decaimento no tempo). Não é um modelo de Machine Learning.
// Visualizar um item não conta como aprovação: só ações explícitas geram sinais.
import { CONFIG } from './config.js';
import { obter, salvar } from './storage.js';
import { favoritos, notificarMudanca } from './selections.js';
import { rotulo } from './labels.js';
import { normalizar } from './text.js';

const CHAVE = 'personalizacao';
const TIPOS = ['restaurantes', 'destinos'];
const ACOES = ['comparar', 'ideia'];
const DIA = 86400000;
const vazio = () => ({ ativa: true, historico: [], interacoes: [], avaliacoes: {} });
const texto = (v) => typeof v === 'string' && v.length > 0;
const dataValida = (v) => texto(v) && !Number.isNaN(Date.parse(v));

function sinaisValidos(s) {
  const lista = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' || Number.isInteger(x)).slice(0, 12) : []);
  const ok = s && typeof s === 'object' ? s : {};
  return Object.fromEntries(TIPOS.map((t) => [t, { categorias: lista(ok[t]?.categorias), precos: lista(ok[t]?.precos) }]));
}

// Lê os dados tolerando ausência ou corrupção: qualquer parte inválida é descartada.
export function lerDados(cfg = CONFIG.personalizacao) {
  const d = obter(CHAVE, null);
  if (!d || typeof d !== 'object' || Array.isArray(d)) return vazio();
  const avaliacoes = {};
  if (d.avaliacoes && typeof d.avaliacoes === 'object') {
    for (const [k, v] of Object.entries(d.avaliacoes)) {
      const [tipo, id] = k.split(':');
      if (TIPOS.includes(tipo) && texto(id) && v && (v.valor === 1 || v.valor === -1) && dataValida(v.data)) avaliacoes[k] = { valor: v.valor, data: v.data };
    }
  }
  return {
    ativa: d.ativa !== false,
    historico: (Array.isArray(d.historico) ? d.historico : [])
      .filter((h) => h && texto(h.texto) && dataValida(h.data))
      .map((h) => ({ texto: h.texto.slice(0, CONFIG.ia.maxCaracteres), data: h.data, intent: texto(h.intent) ? h.intent : '', sinais: sinaisValidos(h.sinais) }))
      .slice(0, cfg.maxHistorico),
    interacoes: (Array.isArray(d.interacoes) ? d.interacoes : [])
      .filter((i) => i && TIPOS.includes(i.tipo) && texto(i.id) && ACOES.includes(i.acao) && dataValida(i.data))
      .slice(-cfg.maxInteracoes),
    avaliacoes,
  };
}

function gravar(dados) {
  salvar(CHAVE, dados);
  notificarMudanca(CHAVE);
}

export const personalizacaoAtiva = () => lerDados().ativa;
export const definirAtiva = (ativa) => gravar({ ...lerDados(), ativa: Boolean(ativa) });

function sinaisDaPesquisa(filters = {}) {
  const r = filters.restaurant; const t = filters.travel;
  const faixa = (min, max) => (min == null && max == null ? [] : Array.from({ length: (max ?? 4) - (min ?? 1) + 1 }, (_, i) => (min ?? 1) + i));
  return {
    restaurantes: { categorias: r?.category || [], precos: r?.price ? faixa(r.price.min, r.price.max) : [] },
    destinos: { categorias: t?.destination_type || [], precos: t?.budget && (t.budget.min_level || t.budget.max_level) ? faixa(t.budget.min_level, t.budget.max_level) : [] },
  };
}

export function registrarPesquisa(textoPesquisa, solicitacao, agora = new Date()) {
  const dados = lerDados();
  if (!dados.ativa || !texto(String(textoPesquisa || '').trim())) return;
  const chave = normalizar(textoPesquisa);
  const historico = dados.historico.filter((h) => normalizar(h.texto) !== chave);
  historico.unshift({ texto: String(textoPesquisa).trim(), data: agora.toISOString(), intent: solicitacao?.intent || '', sinais: sinaisDaPesquisa(solicitacao?.filters) });
  gravar({ ...dados, historico: historico.slice(0, CONFIG.personalizacao.maxHistorico) });
}

export function registrarInteracao(tipo, id, acao, agora = new Date()) {
  const dados = lerDados();
  if (!dados.ativa || !TIPOS.includes(tipo) || !ACOES.includes(acao)) return;
  gravar({ ...dados, interacoes: [...dados.interacoes, { tipo, id, acao, data: agora.toISOString() }].slice(-CONFIG.personalizacao.maxInteracoes) });
}

export const avaliacao = (tipo, id) => lerDados().avaliacoes[`${tipo}:${id}`]?.valor ?? 0;

// Alterna "Mais assim" (1) ou "Não me interessa" (-1). Repetir a mesma avaliação a remove. Retorna o novo valor.
export function avaliar(tipo, id, valor, agora = new Date()) {
  const dados = lerDados();
  if (!dados.ativa) return 0;
  const k = `${tipo}:${id}`;
  const avaliacoes = { ...dados.avaliacoes };
  if (avaliacoes[k]?.valor === valor) delete avaliacoes[k];
  else avaliacoes[k] = { valor, data: agora.toISOString() };
  gravar({ ...dados, avaliacoes });
  return avaliacoes[k]?.valor ?? 0;
}

export function removerAvaliacao(tipo, id) {
  const dados = lerDados();
  const avaliacoes = { ...dados.avaliacoes };
  delete avaliacoes[`${tipo}:${id}`];
  gravar({ ...dados, avaliacoes });
}
export const apagarHistorico = () => gravar({ ...lerDados(), historico: [] });
export const apagarPreferencias = () => gravar({ ...vazio(), ativa: lerDados().ativa });

// ---- Cálculo do perfil (funções puras) ----

const chavePreco = (tipo, item) => (tipo === 'restaurantes' ? item.preco : item.orcamento.nivel);

// dados: lerDados(); favs: { restaurantes: [ids], destinos: [ids] }; catalogo: { restaurantes: [...], destinos: [...] }.
export function calcularPerfil(dados, favs, catalogo, agora = Date.now(), cfg = CONFIG.personalizacao) {
  const mapas = Object.fromEntries(TIPOS.map((t) => [t, new Map((catalogo[t] || []).map((i) => [i.id, i]))]));
  const perfil = Object.fromEntries(TIPOS.map((t) => [t, { categorias: {}, precos: {} }]));
  const fator = (data) => (data ? 0.5 ** (Math.max(0, agora - Date.parse(data)) / DIA / cfg.meiaVidaDias) : 1);
  const somar = (tipo, campo, chave, valor) => { perfil[tipo][campo][chave] = (perfil[tipo][campo][chave] || 0) + valor; };
  const sinalItem = (tipo, id, peso, data) => {
    const item = mapas[tipo].get(id);
    if (!item) return;
    const v = peso * fator(data);
    somar(tipo, 'categorias', item.categoria, v);
    somar(tipo, 'precos', chavePreco(tipo, item), v);
  };
  TIPOS.forEach((t) => (favs[t] || []).forEach((id) => sinalItem(t, id, cfg.pesos.favorito, null)));
  dados.interacoes.forEach((i) => sinalItem(i.tipo, i.id, cfg.pesos[i.acao] ?? 0, i.data));
  Object.entries(dados.avaliacoes).forEach(([k, a]) => {
    const [tipo, id] = k.split(':');
    sinalItem(tipo, id, a.valor === 1 ? cfg.pesos.gostei : cfg.pesos.naoGostei, a.data);
  });
  dados.historico.forEach((h) => {
    const f = fator(h.data);
    TIPOS.forEach((t) => {
      h.sinais[t].categorias.forEach((c) => somar(t, 'categorias', c, cfg.pesos.pesquisa * f));
      const precos = h.sinais[t].precos;
      precos.forEach((p) => somar(t, 'precos', p, (cfg.pesos.pesquisa * f) / precos.length));
    });
  });
  return { ...perfil, avaliacoes: dados.avaliacoes };
}

function afinidade(mapa, chave, cfg) {
  const max = Math.max(0, ...Object.values(mapa).map(Math.abs));
  return max >= cfg.minimoSinais ? (mapa[chave] || 0) / max : 0;
}

// Ajuste de ordenação para um item: bônus em pontos e os motivos exibidos ao usuário.
export function ajuste(perfil, tipo, item, cfg = CONFIG.personalizacao) {
  const aCat = afinidade(perfil[tipo].categorias, item.categoria, cfg);
  const aPreco = afinidade(perfil[tipo].precos, chavePreco(tipo, item), cfg);
  const av = perfil.avaliacoes[`${tipo}:${item.id}`]?.valor ?? 0;
  let bonus = cfg.bonusCategoria * aCat + cfg.bonusPreco * aPreco;
  const motivos = [];
  const nomeCat = rotulo(item.categoria, tipo, 'categoria');
  if (aCat >= 0.5) motivos.push(`Você costuma escolher ${nomeCat.toLowerCase()}`);
  if (aCat <= -0.5) motivos.push(`Você costuma recusar ${nomeCat.toLowerCase()}`);
  if (aPreco >= 0.5) motivos.push(tipo === 'restaurantes' ? 'Faixa de preço que você costuma preferir' : 'Orçamento que você costuma preferir');
  if (av === 1) { bonus += cfg.bonusAprovado; motivos.push('Você marcou “Mais assim”'); }
  if (av === -1) { bonus -= cfg.penalidadeRejeitado; motivos.push('Você marcou “Não me interessa”'); }
  return { bonus: Math.round(bonus), motivos, avaliacao: av };
}

// Afinidades positivas em percentual (para exibição) e as negativas, ordenadas.
export function resumo(mapa) {
  const positivos = Object.entries(mapa).filter(([, v]) => v > 0.05);
  const total = positivos.reduce((n, [, v]) => n + v, 0);
  return {
    preferidos: positivos.map(([valor, v]) => ({ valor, pontos: v, percentual: Math.round((100 * v) / total) })).sort((a, b) => b.pontos - a.pontos),
    evitados: Object.entries(mapa).filter(([, v]) => v < -0.05).map(([valor, v]) => ({ valor, pontos: v })).sort((a, b) => a.pontos - b.pontos),
  };
}

export const perfilAtual = (catalogo) => calcularPerfil(lerDados(), { restaurantes: favoritos('restaurantes'), destinos: favoritos('destinos') }, catalogo);

// Resumo do perfil enviado ao agente externo (só com a personalização ligada). Usa os rótulos do contrato.
const NIVEIS_AGENTE = { restaurantes: { 1: 'economico', 2: 'moderado', 3: 'caro', 4: 'luxo' }, destinos: { 1: 'economico', 2: 'moderado', 3: 'alto', 4: 'luxo' } };
export function contextoParaAgente(dados, perfil, { textoAtual = '', cfg = CONFIG.personalizacao } = {}) {
  if (!dados?.ativa || !perfil) return {};
  const confiavel = (mapa) => Math.max(0, ...Object.values(mapa).map(Math.abs)) >= cfg.minimoSinais;
  const parte = (tipo) => {
    const { categorias, precos } = perfil[tipo];
    const cat = confiavel(categorias) ? resumo(categorias) : { preferidos: [], evitados: [] };
    const pre = confiavel(precos) ? resumo(precos) : { preferidos: [] };
    return {
      preferidos: cat.preferidos.slice(0, 3).map((p) => p.valor),
      precos: pre.preferidos.slice(0, 2).map((p) => NIVEIS_AGENTE[tipo][p.valor]).filter(Boolean),
      evitados: cat.evitados.slice(0, 3).map((p) => p.valor),
    };
  };
  const r = parte('restaurantes'); const d = parte('destinos');
  const atual = normalizar(textoAtual);
  const recentes = dados.historico.map((h) => h.texto).filter((t) => normalizar(t) !== atual).slice(0, 5);
  const contexto = {};
  if (r.preferidos.length || r.precos.length || r.evitados.length) contexto.restaurants = { preferred_categories: r.preferidos, preferred_price: r.precos, avoided_categories: r.evitados };
  if (d.preferidos.length || d.precos.length || d.evitados.length) contexto.travel = { preferred_destination_types: d.preferidos, preferred_budget: d.precos, avoided_destination_types: d.evitados };
  if (recentes.length) contexto.recent_searches = recentes;
  return contexto;
}
