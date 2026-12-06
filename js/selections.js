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

// Ideias de viagem: destinos guardados com etapa e anotações.
export const ETAPAS = { 'quero-conhecer': 'Quero conhecer', planejando: 'Planejando', visitado: 'Já visitei' };
export const LIMITE_NOTA = 300;
export function ideias() {
  const lista = obter('ideias', []);
  return Array.isArray(lista)
    ? lista.filter((i) => i && typeof i.id === 'string').map((i) => ({
      id: i.id,
      etapa: Object.hasOwn(ETAPAS, i.etapa) ? i.etapa : 'quero-conhecer',
      nota: typeof i.nota === 'string' ? i.nota.slice(0, LIMITE_NOTA) : '',
    }))
    : [];
}
const gravarIdeias = (lista, silencioso = false) => {
  salvar('ideias', lista);
  if (!silencioso) window.dispatchEvent(new CustomEvent(EVENTO, { detail: { chave: 'ideias' } }));
};
export const naIdeias = (id) => ideias().some((i) => i.id === id);
export function alternarIdeia(id) {
  const lista = ideias();
  const ativo = !lista.some((i) => i.id === id);
  gravarIdeias(ativo ? [...lista, { id, etapa: 'quero-conhecer', nota: '' }] : lista.filter((i) => i.id !== id));
  return ativo;
}
// Anotações são salvas sem avisar as telas, para não interromper a digitação.
export function atualizarIdeia(id, mudancas) {
  const silencioso = Object.keys(mudancas).every((k) => k === 'nota');
  gravarIdeias(ideias().map((i) => (i.id === id ? { ...i, ...mudancas, nota: String(mudancas.nota ?? i.nota).slice(0, LIMITE_NOTA) } : i)), silencioso);
}

export const notificarMudanca = (chave) => window.dispatchEvent(new CustomEvent(EVENTO, { detail: { chave } }));

export const aoMudar = (fn) => window.addEventListener(EVENTO, (e) => fn(e.detail));
