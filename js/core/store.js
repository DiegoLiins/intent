import { CONFIG } from '../config.js';
import * as storage from './storage.js';

const TIPOS = ['restaurantes', 'destinos'];

function padrao() {
  return {
    prefs: { tema: null, modo: CONFIG.modoPadrao },
    favoritos: { restaurantes: [], destinos: [] },
    comparar: { restaurantes: [], destinos: [] },
  };
}

function sanear(bruto) {
  const base = padrao();
  const p = bruto.prefs || {};
  if (p.tema === 'claro' || p.tema === 'escuro') base.prefs.tema = p.tema;
  if (p.modo === 'demo' || p.modo === 'conectado') base.prefs.modo = p.modo;
  for (const grupo of ['favoritos', 'comparar']) {
    for (const tipo of TIPOS) {
      const lista = bruto[grupo]?.[tipo];
      if (Array.isArray(lista)) base[grupo][tipo] = lista.filter((id) => typeof id === 'string').slice(0, 200);
    }
  }
  base.comparar.restaurantes = base.comparar.restaurantes.slice(0, CONFIG.comparacaoMax);
  base.comparar.destinos = base.comparar.destinos.slice(0, CONFIG.comparacaoMax);
  return base;
}

let estado = sanear(storage.ler());
const assinantes = new Set();

function persistir() {
  storage.gravar(estado);
  assinantes.forEach((fn) => fn(estado));
}

export const get = () => estado;

export function assinar(fn) {
  assinantes.add(fn);
  return () => assinantes.delete(fn);
}

export function setPref(chave, valor) {
  estado = { ...estado, prefs: { ...estado.prefs, [chave]: valor } };
  persistir();
}

export function ehFavorito(tipo, id) {
  return estado.favoritos[tipo].includes(id);
}

export function alternarFavorito(tipo, id) {
  const lista = estado.favoritos[tipo];
  const nova = lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id];
  estado = { ...estado, favoritos: { ...estado.favoritos, [tipo]: nova } };
  persistir();
  return nova.includes(id);
}

export function naComparacao(tipo, id) {
  return estado.comparar[tipo].includes(id);
}

// Retorna 'adicionado' | 'removido' | 'cheio'
export function alternarComparacao(tipo, id) {
  const lista = estado.comparar[tipo];
  let resultado;
  let nova;
  if (lista.includes(id)) {
    nova = lista.filter((x) => x !== id);
    resultado = 'removido';
  } else if (lista.length >= CONFIG.comparacaoMax) {
    return 'cheio';
  } else {
    nova = [...lista, id];
    resultado = 'adicionado';
  }
  estado = { ...estado, comparar: { ...estado.comparar, [tipo]: nova } };
  persistir();
  return resultado;
}

export function limparComparacao(tipo) {
  estado = { ...estado, comparar: { ...estado.comparar, [tipo]: [] } };
  persistir();
}

export function totalComparacao() {
  return estado.comparar.restaurantes.length + estado.comparar.destinos.length;
}

export function resetar() {
  storage.limpar();
  estado = padrao();
  persistir();
}
