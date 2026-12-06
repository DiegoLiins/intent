// Vocabulário compartilhado entre interpretador local, contrato da API e interface.
export const VOCAB = Object.freeze({
  restaurantes: {
    categoria: {
      italiana: 'Italiana', japonesa: 'Japonesa', brasileira: 'Brasileira', 'frutos-do-mar': 'Frutos do mar',
      vegetariana: 'Vegetariana', mexicana: 'Mexicana', francesa: 'Francesa', cafeteria: 'Cafeteria',
      hamburgueria: 'Hamburgueria', arabe: 'Árabe',
    },
    refeicao: { cafe: 'Café da manhã', almoco: 'Almoço', jantar: 'Jantar' },
    tags: { romantico: 'Romântico', familia: 'Para família', 'ao-ar-livre': 'Ao ar livre', vegetariano: 'Opções vegetarianas' },
  },
  viagens: {
    tipo: { praia: 'Praia', cultura: 'Cultura', natureza: 'Natureza', gastronomia: 'Gastronomia', aventura: 'Aventura' },
    clima: { quente: 'Quente', temperado: 'Temperado', frio: 'Frio' },
    regiao: {
      'america-do-sul': 'América do Sul', 'america-do-norte': 'América do Norte e Central',
      europa: 'Europa', asia: 'Ásia', africa: 'África',
    },
  },
});

export const DOMINIOS = ['restaurantes', 'viagens', 'indefinido'];

export const precoTexto = (n) => '$'.repeat(Math.max(1, Math.min(4, Number(n) || 1)));

export function rotulo(dominio, campo, valor) {
  return VOCAB[dominio]?.[campo]?.[valor] ?? valor;
}
