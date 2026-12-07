// Configuração central do INTENT. Este arquivo é público: não coloque segredos aqui.
export const CONFIG = Object.freeze({
  nome: 'INTENT',
  slogan: 'Transformar intenção em ação.',
  versao: '0.1.0',

  dados: Object.freeze({
    restaurantes: 'data/restaurants.json',
    destinos: 'data/destinations.json',
    reais: Object.freeze({ indice: 'data/reais/indice.json', pasta: 'data/reais/' }), // restaurantes reais (OpenStreetMap)
  }),

  // Integração com o agente de IA externo (n8n), mantido pelo proprietário do projeto.
  // Instruções e contrato: docs/api-contrato.md. Este arquivo é público: nunca coloque chaves ou senhas aqui.
  ia: Object.freeze({
    N8N_WEBHOOK_URL: 'https://intentsystem.app.n8n.cloud/webhook/intent', // URL do webhook de produção, fornecida pelo proprietário. Vazia = IA indisponível.
    ENABLE_AI: true,         // liga ou desliga o uso do agente externo
    REQUEST_TIMEOUT: 15000,  // tempo máximo de espera pela resposta, em milissegundos
    AI_MODE: 'remote',       // 'local' = só interpretação local; 'remote' = agente externo, com a local como reserva
    maxCaracteres: 500,      // limite do texto enviado
    maxRespostaBytes: 100000, // respostas maiores são recusadas
  }),

  // Personalização demonstrativa: regras simples sobre as ações do usuário, guardadas só no navegador.
  // Não é um modelo de Machine Learning. Pesos positivos aproximam; negativos afastam.
  personalizacao: Object.freeze({
    pesos: Object.freeze({ favorito: 3, gostei: 3, naoGostei: -3, ideia: 2, comparar: 1, pesquisa: 1 }),
    meiaVidaDias: 14,        // sinais com data perdem metade do peso a cada 14 dias (preferências recentes pesam mais)
    minimoSinais: 2,         // abaixo disso, a categoria ou faixa ainda não influencia a ordem
    bonusCategoria: 8,       // pontos máximos somados à ordenação pela categoria preferida
    bonusPreco: 4,           // pontos máximos pela faixa de preço ou orçamento preferido
    bonusAprovado: 5,        // item marcado como "Mais assim"
    penalidadeRejeitado: 40, // item marcado como "Não me interessa"
    maxHistorico: 20,
    maxInteracoes: 200,
  }),

  // Mapa (Leaflet + OpenStreetMap) e lugares reais ao redor de um ponto (API Overpass do OpenStreetMap, sem chave).
  // Os lugares reais são consultados direto do navegador; nenhum dado é salvo. Guia: docs/guia-manutencao.md.
  mapa: Object.freeze({
    TILE_URL: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    TILE_ATRIBUICAO: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    ENABLE_REAL_PLACES: true,  // liga ou desliga a busca de lugares reais
    OVERPASS_URLS: Object.freeze([ // tentados em ordem; se um falhar, o próximo é usado
      'https://overpass-api.de/api/interpreter',
      'https://overpass.private.coffee/api/interpreter',
      'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    ]),
    REQUEST_TIMEOUT: 20000,    // por servidor, em milissegundos
    maxRespostaBytes: 3000000,
    maxLugares: 60,
    raios: Object.freeze([500, 1000, 2000, 5000]),
    raioPadrao: 1000,
    tiposPadrao: Object.freeze(['restaurantes', 'atracoes']),
    centro: Object.freeze({ lat: 15, lng: -20 }),
    zoomInicial: 2,
    zoomDestino: 13,
    leafletJs: 'assets/vendor/leaflet/leaflet.js?v=1.9.4',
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
