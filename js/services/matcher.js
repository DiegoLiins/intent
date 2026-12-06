import { rotulo, precoTexto } from './vocabulario.js';

function verificacoesRestaurante(c, r) {
  const v = [];
  if (c.categoria?.length) v.push([c.categoria.includes(r.categoria), `Cozinha ${rotulo('restaurantes', 'categoria', r.categoria).toLowerCase()}`]);
  if (c.precoMax) v.push([r.preco <= c.precoMax, `Preço ${precoTexto(r.preco)}`]);
  if (c.precoMin) v.push([r.preco >= c.precoMin, `Preço ${precoTexto(r.preco)}`]);
  for (const ref of c.refeicao || []) v.push([r.refeicoes.includes(ref), `Abre para ${rotulo('restaurantes', 'refeicao', ref).toLowerCase()}`]);
  for (const tag of c.tags || []) v.push([r.tags.includes(tag), rotulo('restaurantes', 'tags', tag)]);
  return v;
}

function verificacoesDestino(c, d) {
  const v = [];
  if (c.tipo?.length) {
    const comuns = c.tipo.filter((t) => d.tipos.includes(t));
    v.push([comuns.length > 0, comuns.map((t) => rotulo('viagens', 'tipo', t)).join(', ') || 'Tipo']);
  }
  if (c.clima?.length) v.push([c.clima.includes(d.clima), `Clima ${rotulo('viagens', 'clima', d.clima).toLowerCase()}`]);
  if (c.regiao?.length) v.push([c.regiao.includes(d.regiao), rotulo('viagens', 'regiao', d.regiao)]);
  if (c.custoMax) v.push([d.custo <= c.custoMax, `Custo ${precoTexto(d.custo)}`]);
  if (c.custoMin) v.push([d.custo >= c.custoMin, `Custo ${precoTexto(d.custo)}`]);
  if (c.diasMax) v.push([d.duracaoDias <= c.diasMax, `${d.duracaoDias} dias sugeridos`]);
  return v;
}

// Aplica critérios ao catálogo. Retorna [{ item, compatibilidade (0–100 | null), motivos, recomendadoPorIA, motivoIA }]
export function combinar(dominio, criterios, itens, recomendacoes = []) {
  const recs = new Map(recomendacoes.map((r, i) => [r.id, { ...r, ordem: i }]));
  const verificar = dominio === 'restaurantes' ? verificacoesRestaurante : verificacoesDestino;
  const nota = (i) => i.nota ?? 0;

  const lista = itens.map((item) => {
    const v = verificar(criterios || {}, item);
    const acertos = v.filter(([ok]) => ok);
    const rec = recs.get(item.id);
    return {
      item,
      compatibilidade: v.length ? Math.round((acertos.length / v.length) * 100) : null,
      motivos: acertos.map(([, texto]) => texto),
      faltas: v.filter(([ok]) => !ok).length,
      recomendadoPorIA: Boolean(rec),
      motivoIA: rec?.motivo || '',
      ordemIA: rec ? rec.ordem : Infinity,
    };
  });

  return lista
    .filter((r) => r.recomendadoPorIA || r.compatibilidade === null || r.compatibilidade > 0)
    .sort((a, b) => a.ordemIA - b.ordemIA || (b.compatibilidade ?? 0) - (a.compatibilidade ?? 0) || nota(b.item) - nota(a.item));
}

export function contarCriterios(c = {}) {
  return Object.values(c).reduce((n, v) => n + (Array.isArray(v) ? v.length : v ? 1 : 0), 0);
}
