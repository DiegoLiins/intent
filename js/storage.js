// Leitura e gravação seguras no localStorage (tolerante a bloqueio e dados corrompidos).
// Se o armazenamento estiver indisponível, os dados ficam só em memória até a página ser recarregada.
import { CONFIG } from './config.js';

let memoria = {};

function ler() {
  try {
    const dados = JSON.parse(localStorage.getItem(CONFIG.storage.chave) || '{}');
    return dados && typeof dados === 'object' && !Array.isArray(dados) ? dados : {};
  } catch {
    return { ...memoria };
  }
}

export function disponivel() {
  try {
    localStorage.setItem('intent.teste', '1');
    localStorage.removeItem('intent.teste');
    return true;
  } catch {
    return false;
  }
}

export function obter(chave, padrao = null) {
  const dados = ler();
  return Object.hasOwn(dados, chave) ? dados[chave] : padrao;
}

export function salvar(chave, valor) {
  const dados = { ...ler(), [chave]: valor };
  memoria = dados;
  try {
    localStorage.setItem(CONFIG.storage.chave, JSON.stringify(dados));
    return true;
  } catch {
    return false;
  }
}

export function limpar() {
  memoria = {};
  try { localStorage.removeItem(CONFIG.storage.chave); } catch { /* armazenamento indisponível */ }
}
