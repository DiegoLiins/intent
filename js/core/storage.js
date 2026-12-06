import { CONFIG } from '../config.js';

let memoria = {};

function disponivel() {
  try {
    const k = '__intent_teste__';
    localStorage.setItem(k, k);
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

const temStorage = disponivel();

export function ler() {
  if (!temStorage) return { ...memoria };
  try {
    const bruto = localStorage.getItem(CONFIG.chaveStorage);
    const dados = bruto ? JSON.parse(bruto) : {};
    return dados && typeof dados === 'object' && !Array.isArray(dados) ? dados : {};
  } catch {
    return {};
  }
}

export function gravar(dados) {
  memoria = { ...dados };
  if (!temStorage) return false;
  try {
    localStorage.setItem(CONFIG.chaveStorage, JSON.stringify(dados));
    return true;
  } catch {
    return false;
  }
}

export function limpar() {
  memoria = {};
  if (!temStorage) return;
  try { localStorage.removeItem(CONFIG.chaveStorage); } catch { /* sem acesso */ }
}

export const armazenamentoDisponivel = temStorage;
