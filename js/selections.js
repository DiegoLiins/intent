// Favoritos e comparação, salvos no navegador. Avisa as telas por um evento quando algo muda.
import { CONFIG } from './config.js';
import { obter, salvar } from './storage.js';

const EVENTO = 'intent:selecao';

function ler(chave) {
  const valor = obter(chave, {});
  return valor && typeof valor === 'object' && !Array.isArray(valor) ? valor : {};
}
function lista(chave, tipo) {
  const ids = ler(chave)[tipo];
  return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : [];
}
function gravar(chave, tipo, ids) {
  salvar(chave, { ...ler(chave), [tipo]: ids });
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: { chave, tipo } }));
}

export const favoritos = (tipo) => lista('favoritos', tipo);
export const ehFavorito = (tipo, id) => favoritos(tipo).includes(id);
export function alternarFavorito(tipo, id) {
  const ids = favoritos(tipo);
  const ativo = !ids.includes(id);
  gravar('favoritos', tipo, ativo ? [...ids, id] : ids.filter((x) => x !== id));
  return ativo;
}

export const comparacao = (tipo) => lista('comparacao', tipo);
export const naComparacao = (tipo, id) => comparacao(tipo).includes(id);
export function alternarComparacao(tipo, id) {
  const ids = comparacao(tipo);
  if (ids.includes(id)) {
    gravar('comparacao', tipo, ids.filter((x) => x !== id));
    return { ativo: false, total: ids.length - 1 };
  }
  if (ids.length >= CONFIG.comparacaoMax) return { ativo: false, cheio: true, total: ids.length };
  gravar('comparacao', tipo, [...ids, id]);
  return { ativo: true, total: ids.length + 1 };
}
export const limparComparacao = (tipo) => gravar('comparacao', tipo, []);
export const totalComparacao = () =>
  Object.values(ler('comparacao')).reduce((n, ids) => n + (Array.isArray(ids) ? ids.length : 0), 0);

export const aoMudar = (fn) => window.addEventListener(EVENTO, (e) => fn(e.detail));
