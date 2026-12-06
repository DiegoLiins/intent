// Vocabulário dos dados: valores aceitos em cada campo e seus rótulos legíveis.
// Usado pela validação dos JSON, pelos filtros e pela exibição.
export const VOCABULARIO = Object.freeze({
  restaurantes: Object.freeze({
    categoria: { italiano: 'Italiano', japones: 'Japonês', brasileiro: 'Brasileiro', mexicano: 'Mexicano', hamburgueria: 'Hamburgueria', pizzaria: 'Pizzaria', saudavel: 'Comida saudável' },
    refeicoes: { cafe: 'Café da manhã', almoco: 'Almoço', jantar: 'Jantar' },
    caracteristicas: {
      romantico: 'Romântico', familia: 'Para família', grupos: 'Bom para grupos', vegetariano: 'Opções vegetarianas', vegano: 'Opções veganas',
      'ao-ar-livre': 'Ao ar livre', 'pet-friendly': 'Aceita pets', acessivel: 'Acessível', rapido: 'Atendimento rápido', delivery: 'Delivery',
      'musica-ao-vivo': 'Música ao vivo',
    },
    proximidade: { 'muito-perto': 'Muito perto do metrô', perto: 'Perto do metrô', distante: 'Longe do metrô', 'sem-estacao': 'Sem metrô próximo' },
    preco: { 1: '$', 2: '$$', 3: '$$$', 4: '$$$$' },
  }),
  destinos: Object.freeze({
    categoria: { praia: 'Praia', natureza: 'Natureza', cidade: 'Grande cidade', historico: 'Histórico', romantico: 'Romântico', aventura: 'Aventura' },
    clima: { quente: 'Quente', temperado: 'Temperado', frio: 'Frio' },
    regiao: { 'america-do-sul': 'América do Sul', 'america-do-norte': 'América do Norte', europa: 'Europa', asia: 'Ásia', africa: 'África', oceania: 'Oceania' },
    caracteristicas: {
      mergulho: 'Mergulho', natureza: 'Natureza', romantico: 'Romântico', 'vida-noturna': 'Vida noturna', familia: 'Para família', gastronomia: 'Gastronomia',
      trilhas: 'Trilhas', aventura: 'Aventura', inverno: 'Inverno e neve', fotografia: 'Fotografia', cachoeiras: 'Cachoeiras', museus: 'Museus',
      compras: 'Compras', cultura: 'Cultura', tecnologia: 'Tecnologia', historia: 'História', teatro: 'Teatro', arquitetura: 'Arquitetura',
      jardins: 'Jardins', praia: 'Praia', vinhos: 'Vinhos', 'esportes-radicais': 'Esportes radicais',
    },
    orcamento: { 1: 'Econômico', 2: 'Moderado', 3: 'Alto', 4: 'Luxo' },
  }),
});

const TODOS = Object.assign({}, ...Object.values(VOCABULARIO).flatMap((d) => Object.values(d)));

export const valores = (dominio, campo) => Object.keys(VOCABULARIO[dominio]?.[campo] || {});
export const rotulo = (valor, dominio, campo) =>
  (dominio && campo ? VOCABULARIO[dominio]?.[campo]?.[valor] : undefined) ?? TODOS[valor] ?? String(valor ?? '');
