import { CONFIG } from '../config.js';

const cache = new Map();

async function carregar(nome) {
  if (!cache.has(nome)) {
    const promessa = fetch(`data/${nome}.json?v=${CONFIG.versaoApp}`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((json) => {
        if (!json || !Array.isArray(json.itens)) throw new Error('Formato inválido');
        return Object.freeze(json.itens.map((i) => Object.freeze(i)));
      })
      .catch((erro) => {
        cache.delete(nome);
        throw new Error(`Não foi possível carregar os dados de ${nome}. ${erro.message}`);
      });
    cache.set(nome, promessa);
  }
  return cache.get(nome);
}

export const restaurantes = () => carregar('restaurantes');
export const destinos = () => carregar('destinos');

export async function porId(tipo, id) {
  const lista = tipo === 'restaurantes' ? await restaurantes() : await destinos();
  return lista.find((i) => i.id === id) || null;
}

export async function catalogo() {
  const [r, d] = await Promise.all([restaurantes(), destinos()]);
  return { restaurantes: r, destinos: d };
}
