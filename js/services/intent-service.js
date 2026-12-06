import { CONFIG } from '../config.js';
import * as store from '../core/store.js';
import * as dados from './data-service.js';
import { interpretar } from './local-interpreter.js';
import { postar, urlValida, ErroApi } from './api-client.js';
import { montarRequisicao, validarResposta } from './contract.js';
import { descrever } from './local-interpreter.js';

export const conectadoDisponivel = () => urlValida(CONFIG.api.url);

export function modoAtual() {
  return store.get().prefs.modo === 'conectado' && conectadoDisponivel() ? 'conectado' : 'demo';
}

// Retorna { texto, origem: 'ia' | 'demo', aviso, dominio, criterios, resumo, recomendacoes, confianca }
export async function buscar(texto, { signal } = {}) {
  const limpo = String(texto ?? '').trim().slice(0, CONFIG.api.maxCaracteres);
  if (!limpo) throw new ErroApi('formato', 'Escreva o que você procura.');
  const catalogo = await dados.catalogo();

  if (modoAtual() === 'conectado') {
    try {
      const json = await postar(CONFIG.api.url, montarRequisicao(limpo, catalogo), { timeoutMs: CONFIG.api.timeoutMs, signal });
      const r = validarResposta(json, catalogo);
      return { texto: limpo, origem: 'ia', aviso: '', ...r, resumo: r.resumo || descrever(r.dominio, r.criterios) };
    } catch (erro) {
      if (erro instanceof ErroApi && erro.tipo === 'cancelado') throw erro;
      const motivo = erro?.message || 'Erro desconhecido.';
      return { texto: limpo, origem: 'demo', aviso: `${motivo} Mostrando o resultado do modo demonstrativo.`, ...interpretar(limpo) };
    }
  }

  // Pequeno atraso para o estado de carregamento ser perceptível também no modo demonstrativo.
  await new Promise((ok, falha) => {
    const t = setTimeout(ok, 350);
    signal?.addEventListener('abort', () => { clearTimeout(t); falha(new ErroApi('cancelado', 'Busca cancelada.')); }, { once: true });
  });
  return { texto: limpo, origem: 'demo', aviso: '', ...interpretar(limpo) };
}
