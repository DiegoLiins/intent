// Carregamento dos arquivos JSON, com cache. Compartilhado por restaurants.js e travel.js.
const cache = new Map();

export function carregarJSON(caminho) {
  if (!cache.has(caminho)) {
    const promessa = fetch(caminho)
      .then((resposta) => {
        if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
        return resposta.json();
      })
      .then((json) => {
        if (!json || !Array.isArray(json.itens)) throw new Error('formato inválido');
        return json.itens;
      })
      .catch((erro) => {
        cache.delete(caminho);
        throw new Error(`Não foi possível carregar ${caminho} (${erro.message}).`);
      });
    cache.set(caminho, promessa);
  }
  return cache.get(caminho);
}
