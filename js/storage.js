// Leitura e gravação seguras no localStorage (tolerante a bloqueio e dados corrompidos).
import { CONFIG } from './config.js';

function ler() {
  try {
    const dados = JSON.parse(localStorage.getItem(CONFIG.storage.chave) || '{}');
    return dados && typeof dados === 'object' && !Array.isArray(dados) ? dados : {};
  } catch {
    return {};
  }
}

export function obter(chave, padrao = null) {
  const dados = ler();
  return Object.hasOwn(dados, chave) ? dados[chave] : padrao;
}

export function salvar(chave, valor) {
  try {
    localStorage.setItem(CONFIG.storage.chave, JSON.stringify({ ...ler(), [chave]: valor }));
    return true;
  } catch {
    return false;
  }
}

export function limpar() {
  try { localStorage.removeItem(CONFIG.storage.chave); } catch { /* armazenamento indisponível */ }
}
