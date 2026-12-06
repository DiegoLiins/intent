// Motor de recomendação: pontua os registros do catálogo segundo uma solicitação estruturada
// (vinda da interpretação local ou da API externa). Independente da interface e determinístico.
import { CONFIG } from './config.js';
import { rotulo } from './labels.js';
import { normalizar } from './text.js';

const R = (v, campo) => rotulo(v, 'restaurantes', campo);
const D = (v, campo) => rotulo(v, 'destinos', campo);
const cifrao = (n) => '$'.repeat(n);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const juntar = (lista, conj = 'ou') => (lista.length > 1 ? `${lista.slice(0, -1).join(', ')} ${conj} ${lista.at(-1)}` : lista[0] || '');
const informado = (v) => v != null && (!Array.isArray(v) ? Object.values(v).some((x) => (Array.isArray(x) ? x.length : x != null)) : v.length > 0);

// Lista de exigências: cada uma vale igualmente dentro do critério.
function lista(exigencias) {
  const ok = exigencias.filter((e) => e.ok);
  return {
    grau: ok.length / exigencias.length,
    atendido: ok.map((e) => e.sim),
    falhou: exigencias.filter((e) => !e.ok).map((e) => e.nao),
  };
}

// Critérios de restaurantes. Cada função retorna { grau 0..1, atendido: [...], falhou: [...] }.
const CRITERIOS_RESTAURANTE = {
  category: (r, cats) => (cats.includes(r.categoria)
    ? { grau: 1, atendido: [`Cozinha ${R(r.categoria, 'categoria').toLowerCase()}`], falhou: [] }
    : { grau: 0, atendido: [], falhou: [`É ${R(r.categoria, 'categoria').toLowerCase()}, não ${juntar(cats.map((c) => R(c, 'categoria').toLowerCase()))}`] }),
  price: (r, { min = 1, max = 4 }) => {
    if (r.preco >= min && r.preco <= max) return { grau: 1, atendido: [`Preço ${cifrao(r.preco)} dentro da faixa pedida`], falhou: [] };
    const distancia = r.preco > max ? r.preco - max : min - r.preco;
    const lado = r.preco > max ? 'acima' : 'abaixo';
    return { grau: distancia === 1 ? 0.5 : 0, atendido: [], falhou: [`Preço ${cifrao(r.preco)}, ${distancia === 1 ? 'um nível' : `${distancia} níveis`} ${lado} do pedido`] };
  },
  location: (r, { neighborhoods = [], near_metro: metro = null }) => {
    const ex = [];
    if (neighborhoods.length) ex.push({ ok: neighborhoods.includes(r.bairro), sim: `Fica em ${r.bairro}`, nao: `Fica em ${r.bairro}, fora de ${juntar(neighborhoods)}` });
    if (metro) {
      const d = r.metro.distanciaMetros;
      const limite = metro === 'muito-perto' ? 300 : 800;
      ex.push(d !== null && d <= limite
        ? { ok: true, sim: `A ${d} m da ${r.metro.estacao}` }
        : { ok: false, nao: d === null ? 'Sem estação de metrô próxima' : `A ${d} m do metrô, mais que ${limite} m` });
    }
    return lista(ex);
  },
  occasion: (r, ocasioes) => lista(ocasioes.map((o) => {
    const ok = ['cafe', 'almoco', 'jantar'].includes(o) ? r.refeicoes.includes(o) : r.caracteristicas.includes(o);
    const nome = R(o, ['cafe', 'almoco', 'jantar'].includes(o) ? 'refeicoes' : 'caracteristicas').toLowerCase();
    return { ok, sim: ['cafe', 'almoco', 'jantar'].includes(o) ? `Serve ${nome}` : `Indicado: ${nome}`, nao: ['cafe', 'almoco', 'jantar'].includes(o) ? `Não serve ${nome}` : `Não é indicado como ${nome}` };
  })),
  additional_preferences: (r, prefs, cfg) => lista(prefs.map((p) => (p === 'bem-avaliado'
    ? { ok: r.avaliacao >= cfg.notaBemAvaliado, sim: `Bem avaliado (${String(r.avaliacao).replace('.', ',')})`, nao: `Nota ${String(r.avaliacao).replace('.', ',')}, abaixo de ${String(cfg.notaBemAvaliado).replace('.', ',')}` }
    : { ok: r.caracteristicas.includes(p), sim: R(p, 'caracteristicas'), nao: `Sem “${R(p, 'caracteristicas').toLowerCase()}”` }))),
};

const CRITERIOS_DESTINO = {
  destination_type: (d, tipos) => (tipos.includes(d.categoria)
    ? { grau: 1, atendido: [`Destino de ${D(d.categoria, 'categoria').toLowerCase()}`], falhou: [] }
    : { grau: 0, atendido: [], falhou: [`É ${D(d.categoria, 'categoria').toLowerCase()}, não ${juntar(tipos.map((t) => D(t, 'categoria').toLowerCase()))}`] }),
  country: (d, { names = [], regions = [] }) => {
    const ok = names.some((n) => normalizar(n) === normalizar(d.pais)) || regions.includes(d.regiao);
    const pedido = juntar([...names, ...regions.map((x) => D(x, 'regiao'))]);
    return ok ? { grau: 1, atendido: [`Fica em ${names.length && names.some((n) => normalizar(n) === normalizar(d.pais)) ? d.pais : D(d.regiao, 'regiao')}`], falhou: [] }
      : { grau: 0, atendido: [], falhou: [`Fica em ${d.pais}, fora de ${pedido}`] };
  },
  budget: (d, { min_level: min = null, max_level: max = null, max_value: valor = null }) => {
    const o = d.orcamento;
    const ex = [];
    if (min !== null || max !== null) {
      const lo = min ?? 1; const hi = max ?? 4;
      const dist = o.nivel > hi ? o.nivel - hi : lo > o.nivel ? lo - o.nivel : 0;
      ex.push({ grau: dist === 0 ? 1 : dist === 1 ? 0.5 : 0, sim: `Orçamento ${D(o.nivel, 'orcamento').toLowerCase()}, como pedido`, nao: `Orçamento ${D(o.nivel, 'orcamento').toLowerCase()}, ${o.nivel > hi ? 'acima' : 'abaixo'} do pedido` });
    }
    if (valor !== null) {
      const g = o.maximo <= valor ? 1 : o.minimo <= valor ? 0.7 : 0;
      ex.push({ grau: g, sim: `Estimativa até R$ ${o.maximo.toLocaleString('pt-BR')}, dentro do limite`, nao: g ? `Só parte da estimativa cabe em R$ ${valor.toLocaleString('pt-BR')}` : `Estimativa a partir de R$ ${o.minimo.toLocaleString('pt-BR')}, acima do limite` });
    }
    const grau = ex.reduce((n, e) => n + e.grau, 0) / ex.length;
    return { grau, atendido: ex.filter((e) => e.grau === 1).map((e) => e.sim), falhou: ex.filter((e) => e.grau < 1).map((e) => e.nao) };
  },
  duration: (d, { min = 1, max = 60 }) => {
    const { minDias, maxDias } = d.duracao;
    const sugerida = minDias === maxDias ? `${minDias} dias` : `${minDias} a ${maxDias} dias`;
    if (maxDias >= min && minDias <= max) return { grau: 1, atendido: [`Duração sugerida de ${sugerida}`], falhou: [] };
    const folga = minDias > max ? minDias - max : min - maxDias;
    return { grau: Math.max(0, 1 - folga / 5), atendido: [], falhou: [`Duração sugerida de ${sugerida}`] };
  },
  travel_style: (d, estilos) => lista(estilos.map((e) => ({
    ok: d.caracteristicas.includes(e) || d.categoria === e,
    sim: D(e, 'caracteristicas') || D(e, 'categoria'),
    nao: `Sem destaque para ${(D(e, 'caracteristicas') || D(e, 'categoria')).toLowerCase()}`,
  }))),
  additional_preferences: (d, prefs) => {
    const meses = prefs.filter((p) => p.startsWith('mes-')).map((p) => Number(p.slice(4)));
    const ex = prefs.filter((p) => !p.startsWith('mes-')).map((p) => (p.startsWith('clima-')
      ? { ok: d.clima === p.slice(6), sim: `Clima ${D(d.clima, 'clima').toLowerCase()}`, nao: `Clima ${D(d.clima, 'clima').toLowerCase()}, não ${D(p.slice(6), 'clima').toLowerCase()}` }
      : { ok: d.caracteristicas.includes(p), sim: D(p, 'caracteristicas'), nao: `Sem destaque para ${D(p, 'caracteristicas').toLowerCase()}` }));
    if (meses.length) {
      const ok = meses.some((m) => d.melhorEpoca.meses.includes(m));
      ex.push({ ok, sim: `Boa época em ${juntar(meses.filter((m) => d.melhorEpoca.meses.includes(m)).map((m) => MESES[m - 1]), 'e')}`, nao: `Melhor época: ${d.melhorEpoca.texto.toLowerCase()}` });
    }
    return lista(ex);
  },
};

function pontuar(item, filtros, criterios, pesos, cfg) {
  let soma = 0; let total = 0;
  const atendidos = []; const naoAtendidos = [];
  for (const [nome, avaliar] of Object.entries(criterios)) {
    const valor = filtros?.[nome];
    const peso = pesos[nome] ?? 0;
    if (!informado(valor) || peso <= 0) continue; // critério não informado não penaliza
    const r = avaliar(item, valor, cfg);
    soma += peso * r.grau; total += peso;
    r.atendido.forEach((texto) => atendidos.push({ criterio: nome, texto }));
    r.falhou.forEach((texto) => naoAtendidos.push({ criterio: nome, texto, parcial: r.grau > 0 }));
  }
  const pontuacao = total ? Math.round((100 * soma) / total) : null;
  const justificativa = pontuacao === null
    ? 'Nenhum critério específico informado; ordenado pela avaliação demonstrativa.'
    : atendidos.length ? `Combina com o pedido: ${juntar(atendidos.map((a) => a.texto.toLowerCase()), 'e')}.` : 'Não atende aos critérios principais.';
  return { item, pontuacao, atendidos, naoAtendidos, justificativa };
}

const DESEMPATE = {
  restaurantes: (a, b) => b.item.avaliacao - a.item.avaliacao || b.item.totalAvaliacoes - a.item.totalAvaliacoes || a.item.id.localeCompare(b.item.id),
  destinos: (a, b) => a.item.nome.localeCompare(b.item.nome, 'pt-BR') || a.item.id.localeCompare(b.item.id),
};

// ajustar (opcional): (tipo, item) => { bonus, motivos, avaliacao }. Só altera a ordem; a pontuação de compatibilidade não muda.
function ranquear(tipo, itens, filtros, criterios, cfg, ajustar) {
  const pontuados = itens.map((i) => ({ ...pontuar(i, filtros, criterios, cfg.pesos[tipo], cfg), personalizacao: ajustar ? ajustar(tipo, i) : null }))
    .sort((a, b) => ((b.pontuacao ?? 0) + (b.personalizacao?.bonus ?? 0)) - ((a.pontuacao ?? 0) + (a.personalizacao?.bonus ?? 0)) || DESEMPATE[tipo](a, b));
  const compativeis = pontuados.filter((p) => p.pontuacao === null || p.pontuacao >= cfg.pontuacaoMinima);
  if (compativeis.length) return { itens: compativeis.slice(0, cfg.maxResultados), total: compativeis.length, apenasProximos: false };
  const proximos = pontuados.filter((p) => p.pontuacao > 0).slice(0, cfg.maxProximos);
  return { itens: proximos, total: 0, apenasProximos: true };
}

// solicitacao: { intent, filters: { restaurant?, travel? } }. catalogo: { restaurantes, destinos } (somente registros reais dos JSON).
export function recomendar(solicitacao, catalogo, cfg = CONFIG.recomendacao, { ajustar = null } = {}) {
  const { intent, filters = {} } = solicitacao;
  const resultado = { intent, filtros: filters, restaurantes: null, destinos: null, esclarecimento: solicitacao.clarification || null };
  if (intent === 'clarification_required') return resultado;
  if (intent !== 'travel_search' && filters.restaurant) resultado.restaurantes = ranquear('restaurantes', catalogo.restaurantes, filters.restaurant, CRITERIOS_RESTAURANTE, cfg, ajustar);
  if (intent !== 'restaurant_search' && filters.travel) resultado.destinos = ranquear('destinos', catalogo.destinos, filters.travel, CRITERIOS_DESTINO, cfg, ajustar);
  return resultado;
}

export const CRITERIOS = Object.freeze({ restaurantes: Object.keys(CRITERIOS_RESTAURANTE), destinos: Object.keys(CRITERIOS_DESTINO) });
