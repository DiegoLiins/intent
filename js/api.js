// Configuração da futura API externa de IA.
// O cliente HTTP (envio, timeout, cancelamento e tratamento de erros) será implementado em etapa própria.
import { CONFIG } from './config.js';

export function apiConfigurada() {
  const { url } = CONFIG.api;
  if (!url) return false;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

export const configApi = () => CONFIG.api;
