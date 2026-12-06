// Testes do motor (interpretação local + pontuação), executados no navegador sem bibliotecas.
import { criarCatalogo, interpretar } from '../js/interpreter.js';
import { recomendar } from '../js/matcher.js';
import { normalizarSolicitacao } from '../js/search.js';
import { CONFIG } from '../js/config.js';
import { ajuste, calcularPerfil, lerDados } from '../js/personalization.js';

const carregar = (c) => fetch(c).then((r) => r.json()).then((j) => j.itens);
const [restaurantes, destinos] = await Promise.all([carregar('../data/restaurants.json'), carregar('../data/destinations.json')]);
const catalogo = { restaurantes, destinos };
const vocab = criarCatalogo(restaurantes, destinos);
const ids = new Set([...restaurantes, ...destinos].map((x) => x.id));
const pesquisar = (t) => { const s = interpretar(t, vocab); return { s, r: recomendar(s, catalogo) }; };

const resultados = [];
function caso(nome, fn) {
  try { fn(); resultados.push({ nome, ok: true }); } catch (e) { resultados.push({ nome, ok: false, erro: e.message }); }
}
function igual(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: esperado ${JSON.stringify(b)}, obtido ${JSON.stringify(a)}`); }
function certo(v, msg) { if (!v) throw new Error(msg); }
const ordenado = (lista) => lista.every((x, i) => i === 0 || (lista[i - 1].pontuacao ?? 0) >= (x.pontuacao ?? 0));

caso('Italiano, preço acessível, jantar', () => {
  const { s, r } = pesquisar('Restaurante italiano com preço acessível para jantar');
  igual(s.intent, 'restaurant_search', 'intenção');
  igual(s.filters.restaurant.category, ['italiano'], 'categoria');
  igual(s.filters.restaurant.price, { min: 1, max: 2 }, 'preço');
  igual(s.filters.restaurant.occasion, ['jantar'], 'ocasião');
  const top = r.restaurantes.itens[0];
  certo(top.item.categoria === 'italiano' && top.item.preco <= 2 && top.pontuacao === 100, 'primeiro resultado deve atender a tudo');
  certo(ordenado(r.restaurantes.itens), 'ordenado por pontuação');
  certo(r.restaurantes.itens.every((x) => x.pontuacao >= CONFIG.recomendacao.pontuacaoMinima), 'acima da pontuação mínima');
});
caso('Romântico para jantar a dois', () => {
  const { s, r } = pesquisar('Um lugar romântico para jantar a dois');
  igual(s.intent, 'restaurant_search', 'intenção');
  igual(s.filters.restaurant.occasion, ['jantar', 'romantico'], 'ocasião');
  certo(r.restaurantes.itens[0].item.caracteristicas.includes('romantico'), 'primeiro é romântico');
});
caso('Café da manhã vegetariano', () => {
  const { s, r } = pesquisar('Café da manhã vegetariano');
  igual(s.filters.restaurant.occasion, ['cafe'], 'ocasião');
  igual(s.filters.restaurant.additional_preferences, ['vegetariano'], 'preferência');
  const top = r.restaurantes.itens[0].item;
  certo(top.refeicoes.includes('cafe') && top.caracteristicas.includes('vegetariano'), 'primeiro serve café e é vegetariano');
});
caso('Sushi perto do metrô', () => {
  const { s, r } = pesquisar('sushi perto do metrô');
  igual(s.filters.restaurant.category, ['japones'], 'categoria');
  igual(s.filters.restaurant.location, { neighborhoods: [], near_metro: 'perto' }, 'localização');
  certo(r.restaurantes.itens.filter((x) => x.pontuacao === 100).every((x) => x.item.metro.distanciaMetros <= 800), 'até 800 m');
});
caso('Bairro citado no texto', () => {
  const { s, r } = pesquisar('hambúrguer barato no Centro');
  igual(s.filters.restaurant.location.neighborhoods, ['Centro'], 'bairro');
  igual(r.restaurantes.itens[0].item.id, 'burger-norte', 'primeiro');
});
caso('Japonês intermediário vira faixa média', () => {
  const { s, r } = pesquisar('restaurante japonês intermediário');
  igual(s.filters.restaurant.category, ['japones'], 'categoria');
  igual(s.filters.restaurant.price, { min: 2, max: 3 }, 'preço');
  const top = r.restaurantes.itens[0].item;
  certo(top.categoria === 'japones' && top.preco >= 2 && top.preco <= 3, 'japonês de preço médio primeiro');
});
caso('Valor em reais vira faixa de preço', () => {
  const { s } = pesquisar('jantar até R$ 60');
  igual(s.filters.restaurant.price, { min: 1, max: 2 }, 'preço');
});
caso('"Acessível" de acessibilidade não vira preço', () => {
  const { s } = pesquisar('restaurante acessível para cadeirante');
  igual(s.filters.restaurant.price, null, 'preço');
  igual(s.filters.restaurant.additional_preferences, ['acessivel'], 'preferência');
});
caso('Sem critérios: não penaliza e ordena pela avaliação', () => {
  const { s, r } = pesquisar('quero um restaurante');
  igual(s.intent, 'restaurant_search', 'intenção');
  certo(r.restaurantes.itens.every((x) => x.pontuacao === null), 'pontuação nula');
  const notas = r.restaurantes.itens.map((x) => x.item.avaliacao);
  igual(notas, [...notas].sort((a, b) => b - a), 'ordem por nota');
});
caso('Critério não informado não penaliza', () => {
  const { r } = pesquisar('restaurante italiano');
  igual(r.restaurantes.total, 3, 'três italianos');
  certo(r.restaurantes.itens.every((x) => x.pontuacao === 100), 'todos com 100');
});
caso('Praia com calor e barata', () => {
  const { s, r } = pesquisar('Viagem de praia com calor e barata');
  igual(s.intent, 'travel_search', 'intenção');
  igual(s.filters.travel.destination_type, ['praia'], 'tipo');
  igual(s.filters.travel.budget.max_level, 2, 'orçamento');
  igual(s.filters.travel.additional_preferences, ['clima-quente'], 'clima');
  certo(r.destinos.itens[0].item.categoria === 'praia', 'primeiro é praia');
});
caso('Europa com cultura e gastronomia', () => {
  const { s, r } = pesquisar('Destino na Europa com cultura e gastronomia');
  igual(s.filters.travel.country, { names: [], regions: ['europa'] }, 'região');
  igual(s.filters.travel.travel_style, ['cultura', 'gastronomia'], 'estilo');
  certo(r.destinos.itens.slice(0, 3).every((x) => x.item.regiao === 'europa'), 'três primeiros na Europa');
});
caso('Japão, 5 dias, abril', () => {
  const { s, r } = pesquisar('Viagem de 5 dias para o Japão em abril');
  igual(s.filters.travel.country.names, ['Japão'], 'país');
  igual(s.filters.travel.duration, { min: 5, max: 5 }, 'duração');
  igual(s.filters.travel.additional_preferences, ['mes-4'], 'mês');
  certo(r.destinos.itens.every((x) => x.item.pais === 'Japão'), 'só Japão');
});
caso('Lua de mel de luxo', () => {
  const { s } = pesquisar('lua de mel de luxo');
  igual(s.intent, 'travel_search', 'intenção');
  igual(s.filters.travel.travel_style, ['romantico'], 'estilo');
  igual(s.filters.travel.budget.min_level, 4, 'orçamento');
});
caso('Limite em reais para viagem', () => {
  const { s, r } = pesquisar('viagem de natureza até R$ 5 mil');
  igual(s.filters.travel.budget.max_value, 5000, 'valor');
  certo(r.destinos.itens.filter((x) => x.pontuacao === 100).every((x) => x.item.orcamento.maximo <= 5000), 'dentro do valor');
});
caso('Nome de destino vira país', () => {
  const { s } = pesquisar('quero conhecer Paris');
  igual(s.filters.travel.country.names, ['França'], 'país');
});
caso('Busca geral: romântico e barato', () => {
  const { s, r } = pesquisar('algo romântico e barato');
  igual(s.intent, 'general_search', 'intenção');
  certo(r.restaurantes && r.destinos, 'dois domínios');
});
caso('Pedido vago pede esclarecimento', () => {
  const { s, r } = pesquisar('oi, tudo bem?');
  igual(s.intent, 'clarification_required', 'intenção');
  certo(r.esclarecimento.question && r.esclarecimento.suggestions.length, 'pergunta e sugestões');
  igual(r.restaurantes, null, 'sem resultados');
});
caso('Critérios não atendidos e mais próximos', () => {
  const { r } = pesquisar('pizzaria vegana muito barata no Orla Sul');
  certo(r.restaurantes.itens.length > 0, 'retorna algo');
  certo(r.restaurantes.itens.every((x) => x.naoAtendidos.length > 0 || x.pontuacao === 100), 'lista o que não atende');
});
caso('Determinístico', () => {
  const a = JSON.stringify(pesquisar('Restaurante italiano com preço acessível para jantar').r);
  const b = JSON.stringify(pesquisar('Restaurante italiano com preço acessível para jantar').r);
  igual(a === b, true, 'mesma resposta');
});
caso('Nunca inventa registros', () => {
  for (const t of ['pizza', 'viagem barata', 'algo romântico', 'restaurante em Marte', 'viagem para a Lua']) {
    const { r } = pesquisar(t);
    [...(r.restaurantes?.itens || []), ...(r.destinos?.itens || [])].forEach((x) => certo(ids.has(x.item.id), `registro desconhecido: ${x.item.id}`));
  }
});
caso('Pesos configuráveis', () => {
  const s = interpretar('pizzaria cara', vocab);
  const base = recomendar(s, catalogo).restaurantes.itens;
  const cfg = { ...CONFIG.recomendacao, pesos: { ...CONFIG.recomendacao.pesos, restaurantes: { ...CONFIG.recomendacao.pesos.restaurantes, price: 0 } } };
  const semPreco = recomendar(s, catalogo, cfg).restaurantes.itens;
  certo(semPreco.every((x) => x.item.categoria === 'pizzaria' && x.pontuacao === 100), 'sem peso de preço, toda pizzaria vale 100');
  certo(base.some((x) => x.pontuacao < 100) || base.length < semPreco.length, 'com peso de preço, o resultado muda');
});
caso('Filtros externos (API) são aceitos e validados', () => {
  const s = normalizarSolicitacao({ intent: 'travel_search', filters: { travel: { destination_type: ['praia', 'xyz'], budget: { max_level: 2 }, country: { names: ['brasil'] } } } }, vocab);
  igual(s.filters.travel.destination_type, ['praia'], 'valor inválido descartado');
  igual(s.filters.travel.country.names, ['Brasil'], 'país normalizado');
  certo(s.avisos.length === 1, 'aviso registrado');
  const r = recomendar(s, catalogo);
  certo(r.destinos.itens[0].item.categoria === 'praia', 'primeiro é praia');
  const noronha = r.destinos.itens.find((x) => x.item.id === 'fernando-de-noronha');
  certo(noronha && noronha.naoAtendidos.some((n) => n.criterio === 'budget'), 'Noronha aparece, com o orçamento como critério não atendido');
});
caso('Intenção externa inválida é rejeitada', () => {
  let erro = null;
  try { normalizarSolicitacao({ intent: 'compra' }, vocab); } catch (e) { erro = e; }
  certo(erro, 'deve lançar erro');
});

// ---- Personalização ----
const DIA = 86400000;
const agora = Date.parse('2026-12-06T12:00:00Z');
const quando = (dias) => new Date(agora - dias * DIA).toISOString();
const vazio = { historico: [], interacoes: [], avaliacoes: {} };
const ajustador = (perfil) => (tipo, item) => ajuste(perfil, tipo, item);

caso('Sem dados locais, a ordem não muda', () => {
  const perfil = calcularPerfil(vazio, {}, catalogo, agora);
  const s = interpretar('quero um restaurante', vocab);
  igual(recomendar(s, catalogo, undefined, { ajustar: ajustador(perfil) }).restaurantes.itens.map((x) => x.item.id), recomendar(s, catalogo).restaurantes.itens.map((x) => x.item.id), 'mesma ordem');
});
caso('Favoritos italianos priorizam a categoria', () => {
  const perfil = calcularPerfil(vazio, { restaurantes: ['trattoria-nonna-lina', 'osteria-del-ponte'] }, catalogo, agora);
  const r = recomendar(interpretar('quero um restaurante', vocab), catalogo, undefined, { ajustar: ajustador(perfil) }).restaurantes.itens;
  certo(r.slice(0, 2).every((x) => x.item.categoria === 'italiano'), 'italianos primeiro');
  certo(r[0].personalizacao.motivos.some((m) => m.includes('italiano')), 'motivo exibido');
});
caso('Personalização não altera a pontuação de compatibilidade', () => {
  const perfil = calcularPerfil(vazio, { restaurantes: ['sakura-kaze', 'omakase-hikari'] }, catalogo, agora);
  const s = interpretar('Restaurante italiano com preço acessível para jantar', vocab);
  const base = Object.fromEntries(recomendar(s, catalogo).restaurantes.itens.map((x) => [x.item.id, x.pontuacao]));
  const pers = recomendar(s, catalogo, undefined, { ajustar: ajustador(perfil) }).restaurantes.itens;
  certo(pers.every((x) => base[x.item.id] === x.pontuacao), 'mesma pontuação');
  certo(pers.every((x) => x.item.categoria === 'italiano' || x.pontuacao >= CONFIG.recomendacao.pontuacaoMinima), 'não inclui incompatíveis');
});
caso('Rejeição explícita afasta o item', () => {
  const perfil = calcularPerfil({ ...vazio, avaliacoes: { 'restaurantes:omakase-hikari': { valor: -1, data: quando(0) } } }, {}, catalogo, agora);
  const r = recomendar(interpretar('quero um restaurante', vocab), catalogo, undefined, { ajustar: ajustador(perfil) }).restaurantes.itens;
  certo(!r.slice(0, 3).some((x) => x.item.id === 'omakase-hikari'), 'não aparece entre os primeiros');
  certo(perfil.restaurantes.categorias.japones < 0, 'categoria com afinidade negativa');
});
caso('Preferências recentes pesam mais', () => {
  const recente = calcularPerfil({ ...vazio, interacoes: [{ tipo: 'destinos', id: 'roma', acao: 'comparar', data: quando(0) }] }, {}, catalogo, agora);
  const antiga = calcularPerfil({ ...vazio, interacoes: [{ tipo: 'destinos', id: 'roma', acao: 'comparar', data: quando(28) }] }, {}, catalogo, agora);
  certo(Math.abs(antiga.destinos.categorias.historico - recente.destinos.categorias.historico / 4) < 1e-9, 'meia-vida de 14 dias');
});
caso('Histórico de pesquisas e frequência das escolhas', () => {
  const historico = [1, 2, 3].map((d) => ({ texto: `pizza ${d}`, data: quando(d), intent: 'restaurant_search', sinais: { restaurantes: { categorias: ['pizzaria'], precos: [1, 2] }, destinos: { categorias: [], precos: [] } } }));
  const perfil = calcularPerfil({ ...vazio, historico }, {}, catalogo, agora);
  certo(perfil.restaurantes.categorias.pizzaria > 2.5, 'três pesquisas somam');
  const r = recomendar(interpretar('quero um restaurante', vocab), catalogo, undefined, { ajustar: ajustador(perfil) }).restaurantes.itens;
  igual(r[0].item.categoria, 'pizzaria', 'pizzaria primeiro');
});
caso('Um único sinal fraco não muda a ordem', () => {
  const perfil = calcularPerfil({ ...vazio, interacoes: [{ tipo: 'restaurantes', id: 'smash-club', acao: 'comparar', data: quando(0) }] }, {}, catalogo, agora);
  certo(ajuste(perfil, 'restaurantes', restaurantes.find((x) => x.id === 'smash-club')).bonus === 0, 'abaixo do mínimo de sinais');
});
caso('Dados locais corrompidos são ignorados', () => {
  const chave = CONFIG.storage.chave;
  const original = localStorage.getItem(chave);
  try {
    localStorage.setItem(chave, '{isto não é json');
    igual(lerDados().historico, [], 'JSON inválido');
    localStorage.setItem(chave, JSON.stringify({ personalizacao: { ativa: 'sim', historico: [{ texto: 1 }], interacoes: [{ tipo: 'x' }], avaliacoes: { 'restaurantes:a': { valor: 7 } } } }));
    const d = lerDados();
    igual([d.ativa, d.historico.length, d.interacoes.length, Object.keys(d.avaliacoes).length], [true, 0, 0, 0], 'campos inválidos descartados');
  } finally {
    if (original === null) localStorage.removeItem(chave); else localStorage.setItem(chave, original);
  }
});

const falhas = resultados.filter((r) => !r.ok);
document.getElementById('resumo').innerHTML = `<span class="${falhas.length ? 'falha' : 'ok'}">${resultados.length - falhas.length} de ${resultados.length} testes passaram.</span>`;
document.getElementById('lista').innerHTML = resultados.map((r) => `<li class="${r.ok ? 'ok' : 'falha'}">${r.ok ? '✓' : '✗'} ${r.nome}${r.erro ? `<pre>${r.erro.replace(/</g, '&lt;')}</pre>` : ''}</li>`).join('');
window.resultadoTestes = resultados;
