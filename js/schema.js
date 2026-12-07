// Validação dos registros dos arquivos JSON. Registros inválidos são descartados com aviso no console.
import { valores } from './labels.js';

const texto = (v) => typeof v === 'string' && v.trim().length > 0;
const inteiroEntre = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const numeroEntre = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const um = (v, dominio, campo) => valores(dominio, campo).includes(v);
const lista = (v, dominio, campo) => Array.isArray(v) && v.length > 0 && v.every((x) => um(x, dominio, campo));
const imagem = (v) => texto(v) && /^assets\/images\/[\w/-]+\.(svg|png|jpe?g|webp)$/.test(v);
const hora = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

function erros(regras) {
  return Object.entries(regras).filter(([, ok]) => !ok).map(([campo]) => campo);
}

export function validarRestaurante(r) {
  const m = r.metro || {};
  return erros({
    id: texto(r.id), nome: texto(r.nome), descricao: texto(r.descricao),
    categoria: um(r.categoria, 'restaurantes', 'categoria'),
    preco: inteiroEntre(r.preco, 1, 4),
    avaliacao: numeroEntre(r.avaliacao, 0, 5),
    totalAvaliacoes: inteiroEntre(r.totalAvaliacoes, 0, 1e6),
    endereco: texto(r.endereco), bairro: texto(r.bairro), cidade: texto(r.cidade),
    metro: um(m.proximidade, 'restaurantes', 'proximidade') && (m.proximidade === 'sem-estacao' ? m.estacao === null : texto(m.estacao) && inteiroEntre(m.distanciaMetros, 0, 5000)),
    horarios: Array.isArray(r.horarios) && r.horarios.length > 0 && r.horarios.every((h) => texto(h.dias) && hora(h.abre) && hora(h.fecha)),
    refeicoes: lista(r.refeicoes, 'restaurantes', 'refeicoes'),
    caracteristicas: lista(r.caracteristicas, 'restaurantes', 'caracteristicas'),
    imagem: imagem(r.imagem), imagemDescricao: texto(r.imagemDescricao),
    ficticio: r.ficticio === true,
  });
}

export function validarDestino(d) {
  const o = d.orcamento || {};
  const e = d.melhorEpoca || {};
  const dur = d.duracao || {};
  return erros({
    id: texto(d.id), nome: texto(d.nome), pais: texto(d.pais), descricao: texto(d.descricao),
    regiao: um(d.regiao, 'destinos', 'regiao'),
    categoria: um(d.categoria, 'destinos', 'categoria'),
    clima: um(d.clima, 'destinos', 'clima'),
    orcamento: inteiroEntre(o.nivel, 1, 4) && inteiroEntre(o.minimo, 0, 1e7) && inteiroEntre(o.maximo, o.minimo, 1e7) && o.moeda === 'BRL',
    melhorEpoca: Array.isArray(e.meses) && e.meses.length > 0 && e.meses.every((mes) => inteiroEntre(mes, 1, 12)) && texto(e.texto),
    duracao: inteiroEntre(dur.minDias, 1, 60) && inteiroEntre(dur.maxDias, dur.minDias, 60),
    caracteristicas: lista(d.caracteristicas, 'destinos', 'caracteristicas'),
    atracoes: Array.isArray(d.atracoes) && d.atracoes.every(texto),
    imagem: imagem(d.imagem), imagemDescricao: texto(d.imagemDescricao),
    coordenadas: d.coordenadas === undefined || (numeroEntre(d.coordenadas?.lat, -90, 90) && numeroEntre(d.coordenadas?.lng, -180, 180)),
    ficticio: typeof d.ficticio === 'boolean',
  });
}
