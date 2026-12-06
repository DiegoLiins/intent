// Configuração central do INTENT. Este arquivo é público: não coloque segredos aqui.
export const CONFIG = Object.freeze({
  nome: 'INTENT',
  slogan: 'Transformar intenção em ação.',
  versao: '0.1.0',

  // 'demo' = interpretação local; 'conectado' = IA externa (disponível quando api.url estiver preenchida).
  modoPadrao: 'demo',

  dados: Object.freeze({
    restaurantes: 'data/restaurants.json',
    destinos: 'data/destinations.json',
  }),

  // Futura API externa de IA (desenvolvida pelo proprietário do projeto).
  api: Object.freeze({
    url: '',            // URL HTTPS do endpoint. Vazio = modo conectado indisponível.
    timeoutMs: 15000,   // tempo máximo de espera por resposta
    versaoContrato: '1',
    maxCaracteres: 500, // limite do texto enviado
  }),

  storage: Object.freeze({
    chave: 'intent.v1',
  }),

  comparacaoMax: 3,

  // Motor de recomendação. Pesos relativos: só entram no cálculo os critérios que o usuário informou.
  recomendacao: Object.freeze({
    pesos: Object.freeze({
      restaurantes: Object.freeze({ category: 30, price: 20, location: 20, occasion: 15, additional_preferences: 15 }),
      destinos: Object.freeze({ destination_type: 25, country: 20, budget: 20, duration: 15, travel_style: 15, additional_preferences: 5 }),
    }),
    pontuacaoMinima: 60, // abaixo disso o registro não é considerado compatível
    maxResultados: 6,
    maxProximos: 3,      // exibidos quando nenhum registro atinge a pontuação mínima
    notaBemAvaliado: 4.5,
  }),
});
