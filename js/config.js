// Configuração central do INTENT. Este arquivo é público: não coloque segredos aqui.
export const CONFIG = Object.freeze({
  nome: 'INTENT',
  slogan: 'Transformar intenção em ação.',
  versao: '0.1.0',

  dados: Object.freeze({
    restaurantes: 'data/restaurants.json',
    destinos: 'data/destinations.json',
  }),

  // Integração com o agente de IA externo (n8n), mantido pelo proprietário do projeto.
  // Instruções e contrato: docs/api-contrato.md. Este arquivo é público: nunca coloque chaves ou senhas aqui.
  ia: Object.freeze({
    N8N_WEBHOOK_URL: '',     // URL do webhook de produção, fornecida pelo proprietário. Vazia = IA indisponível.
    ENABLE_AI: false,        // liga ou desliga o uso do agente externo
    REQUEST_TIMEOUT: 15000,  // tempo máximo de espera pela resposta, em milissegundos
    AI_MODE: 'local',        // 'local' = só interpretação local; 'remote' = agente externo, com a local como reserva
    maxCaracteres: 500,      // limite do texto enviado
    maxRespostaBytes: 100000, // respostas maiores são recusadas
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
