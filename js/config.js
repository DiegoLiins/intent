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
});
