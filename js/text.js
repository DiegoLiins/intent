// Utilitários de texto sem dependência da interface.
export const normalizar = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// Procura um padrão (já normalizado) como palavra ou expressão inteira. Retorna o trecho encontrado ou null.
export function encontrar(texto, padrao) {
  const m = new RegExp(`(?:^|[^a-z0-9$])(${padrao})(?=$|[^a-z0-9])`).exec(texto);
  return m ? m[1] : null;
}
