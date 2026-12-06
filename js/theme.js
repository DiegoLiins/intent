// Modo claro e escuro: botão no cabeçalho, escolha salva no navegador e, sem escolha, o tema do sistema.
import { obter, salvar } from './storage.js';

const CORES_BARRA = { claro: '#003048', escuro: '#041621' };
const sistema = matchMedia('(prefers-color-scheme: dark)');
const salvo = () => { const t = obter('tema', null); return t === 'claro' || t === 'escuro' ? t : null; };
export const temaAtual = () => salvo() || (sistema.matches ? 'escuro' : 'claro');

function aplicar(tema) {
  document.documentElement.setAttribute('data-tema', tema);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', CORES_BARRA[tema]);
  const botao = document.querySelector('.tema-botao');
  if (!botao) return;
  const escuro = tema === 'escuro';
  const rotulo = escuro ? 'Ativar modo claro' : 'Ativar modo escuro';
  botao.setAttribute('aria-pressed', String(escuro));
  botao.setAttribute('aria-label', rotulo);
  botao.setAttribute('title', rotulo);
}

export function iniciarTema() {
  aplicar(temaAtual());
  document.querySelector('.tema-botao')?.addEventListener('click', () => {
    const novo = temaAtual() === 'escuro' ? 'claro' : 'escuro';
    salvar('tema', novo);
    aplicar(novo);
  });
  sistema.addEventListener('change', () => { if (!salvo()) aplicar(temaAtual()); });
  window.addEventListener('storage', () => aplicar(temaAtual()));
}
