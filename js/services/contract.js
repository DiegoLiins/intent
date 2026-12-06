import { CONFIG } from '../config.js';
import { VOCAB, DOMINIOS } from './vocabulario.js';

export class ErroContrato extends Error {
  constructor(mensagem) { super(mensagem); this.name = 'ErroContrato'; }
}

const CAMPOS_LISTA = {
  restaurantes: ['categoria', 'refeicao', 'tags'],
  viagens: ['tipo', 'clima', 'regiao'],
};
const CAMPOS_NUMERO = {
  restaurantes: { precoMax: [1, 4], precoMin: [1, 4] },
  viagens: { custoMax: [1, 4], custoMin: [1, 4], diasMax: [1, 60] },
};

const textoCurto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export function montarRequisicao(texto, catalogo) {
  const corpo = {
    versao: CONFIG.api.versaoContrato,
    texto,
    idioma: 'pt-BR',
    contexto: {
      dominios: ['restaurantes', 'viagens'],
      vocabulario: {
        restaurantes: {
          categoria: Object.keys(VOCAB.restaurantes.categoria),
          refeicao: Object.keys(VOCAB.restaurantes.refeicao),
          tags: Object.keys(VOCAB.restaurantes.tags),
          preco: [1, 2, 3, 4],
        },
        viagens: {
          tipo: Object.keys(VOCAB.viagens.tipo),
          clima: Object.keys(VOCAB.viagens.clima),
          regiao: Object.keys(VOCAB.viagens.regiao),
          custo: [1, 2, 3, 4],
        },
      },
    },
  };
  if (CONFIG.api.enviarCatalogo && catalogo) {
    corpo.contexto.catalogo = [
      ...catalogo.restaurantes.map((r) => ({
        id: r.id, tipo: 'restaurante',
        resumo: `${VOCAB.restaurantes.categoria[r.categoria]} · ${'$'.repeat(r.preco)} · ${r.refeicoes.join('/')} · ${r.tags.join(', ')}`,
      })),
      ...catalogo.destinos.map((d) => ({
        id: d.id, tipo: 'destino',
        resumo: `${d.nome} (${d.pais}) · ${d.tipos.join(', ')} · clima ${d.clima} · custo ${'$'.repeat(d.custo)} · ${d.duracaoDias} dias`,
      })),
    ];
  }
  return corpo;
}

// Valida e normaliza a resposta da IA. Lança ErroContrato se não for utilizável.
export function validarResposta(json, catalogo) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new ErroContrato('A resposta não é um objeto JSON.');
  if (String(json.versao ?? '') !== CONFIG.api.versaoContrato) throw new ErroContrato(`Versão do contrato incompatível: ${String(json.versao ?? 'ausente').slice(0, 10)}.`);
  if (!DOMINIOS.includes(json.dominio)) throw new ErroContrato('Campo "dominio" ausente ou inválido.');

  const dominio = json.dominio;
  const criterios = {};
  const bruto = json.criterios && typeof json.criterios === 'object' ? json.criterios : {};

  if (dominio !== 'indefinido') {
    for (const campo of CAMPOS_LISTA[dominio]) {
      const permitidos = VOCAB[dominio][campo];
      const valores = Array.isArray(bruto[campo]) ? bruto[campo] : typeof bruto[campo] === 'string' ? [bruto[campo]] : [];
      criterios[campo] = [...new Set(valores.filter((v) => typeof v === 'string' && Object.hasOwn(permitidos, v)))];
    }
    for (const [campo, [min, max]] of Object.entries(CAMPOS_NUMERO[dominio])) {
      const n = Number(bruto[campo]);
      if (bruto[campo] != null && Number.isInteger(n) && n >= min && n <= max) criterios[campo] = n;
    }
  }

  const ids = new Set(
    dominio === 'restaurantes' ? catalogo.restaurantes.map((r) => r.id)
      : dominio === 'viagens' ? catalogo.destinos.map((d) => d.id) : [],
  );
  const vistos = new Set();
  const recomendacoes = (Array.isArray(json.recomendacoes) ? json.recomendacoes : [])
    .filter((r) => r && typeof r.id === 'string' && ids.has(r.id) && !vistos.has(r.id) && vistos.add(r.id))
    .slice(0, 10)
    .map((r) => ({ id: r.id, motivo: textoCurto(r.motivo, 160) }));

  const c = Number(json.confianca);
  return {
    dominio,
    criterios,
    resumo: textoCurto(json.resumo, 300),
    recomendacoes,
    confianca: json.confianca != null && c >= 0 && c <= 1 ? c : null,
  };
}
