// Configuração central do INTENT. Não coloque segredos aqui: este arquivo é público.
export const CONFIG = Object.freeze({
  versaoApp: '1.0.0',
  modoPadrao: 'demo', // 'demo' | 'conectado'
  api: Object.freeze({
    // URL HTTPS do webhook da IA externa (n8n). Vazia = modo conectado indisponível.
    url: '',
    timeoutMs: 15000,
    versaoContrato: '1',
    maxCaracteres: 500,
    enviarCatalogo: true,
  }),
  comparacaoMax: 3,
  chaveStorage: 'intent.v1',
});
