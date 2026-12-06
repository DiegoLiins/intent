// Acesso aos dados demonstrativos para todos os módulos: carrega, valida e guarda em cache os arquivos JSON.
import { CONFIG } from './config.js';
import { validarDestino, validarRestaurante } from './schema.js';

const FONTES = {
  restaurantes: { caminho: CONFIG.dados.restaurantes, validar: validarRestaurante },
  destinos: { caminho: CONFIG.dados.destinos, validar: validarDestino },
};
const cache = new Map();

async function baixar(tipo) {
  const { caminho, validar } = FONTES[tipo];
  let json;
  try {
    const resposta = await fetch(caminho);
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    json = await resposta.json();
  } catch (erro) {
    throw new Error(`Não foi possível carregar ${caminho} (${erro.message}).`);
  }
  if (!json || !Array.isArray(json.itens)) throw new Error(`O arquivo ${caminho} não está no formato esperado.`);

  const ids = new Set();
  const itens = json.itens.filter((item, i) => {
    const problemas = item && typeof item === 'object' ? validar(item) : ['registro'];
    if (!problemas.length && ids.has(item.id)) problemas.push('id duplicado');
    if (problemas.length) {
      console.warn(`[INTENT] ${caminho}: registro ${item?.id ?? i} ignorado (${problemas.join(', ')}).`);
      return false;
    }
    ids.add(item.id);
    return true;
  });
  if (!itens.length) throw new Error(`O arquivo ${caminho} não tem registros válidos.`);
  return Object.freeze({ meta: Object.freeze(json._meta || {}), itens: Object.freeze(itens.map(Object.freeze)) });
}

export function carregar(tipo) {
  if (!FONTES[tipo]) return Promise.reject(new Error(`Tipo de dado desconhecido: ${tipo}`));
  if (!cache.has(tipo)) {
    cache.set(tipo, baixar(tipo).catch((erro) => { cache.delete(tipo); throw erro; }));
  }
  return cache.get(tipo);
}

export const carregarRestaurantes = () => carregar('restaurantes').then((d) => d.itens);
export const carregarDestinos = () => carregar('destinos').then((d) => d.itens);
export const metadados = (tipo) => carregar(tipo).then((d) => d.meta);
export const buscarPorId = async (tipo, id) => (await carregar(tipo)).itens.find((i) => i.id === id) || null;
export const carregarTudo = async () => {
  const [restaurantes, destinos] = await Promise.all([carregarRestaurantes(), carregarDestinos()]);
  return { restaurantes, destinos };
};
