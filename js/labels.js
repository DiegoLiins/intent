// Rótulos legíveis para os valores usados nos dados.
const ROTULOS = {
  italiana: 'Italiana', japonesa: 'Japonesa', brasileira: 'Brasileira', 'frutos-do-mar': 'Frutos do mar',
  vegetariana: 'Vegetariana', mexicana: 'Mexicana', francesa: 'Francesa', cafeteria: 'Cafeteria',
  hamburgueria: 'Hamburgueria', arabe: 'Árabe',
  'america-do-sul': 'América do Sul', 'america-do-norte': 'América do Norte', europa: 'Europa', asia: 'Ásia', africa: 'África',
};
export const rotulo = (valor) => ROTULOS[valor] || String(valor ?? '');
