# Contrato da API de IA externa (v1)

O INTENT envia o texto do usuário para uma API externa (por exemplo, um webhook do n8n com um modelo de linguagem) e recebe de volta uma **interpretação estruturada**. A IA não inventa restaurantes ou destinos: ela devolve critérios e, se quiser, IDs do catálogo local. O frontend aplica isso aos dados de `data/`.

## Configuração no site

Em `js/config.js`:

```js
api: {
  url: 'https://seu-n8n.exemplo.com/webhook/intent', // vazio = modo conectado indisponível
  timeoutMs: 15000,
  versaoContrato: '1',
  maxCaracteres: 500,
  enviarCatalogo: true,
}
```

- A URL precisa ser **HTTPS**. Exceção: `http://localhost` quando o site também roda em `http://localhost`, para testes.
- Não coloque chaves ou segredos no site: tudo em `js/` é público. A chave do modelo fica só no n8n.
- Depois de preencher a URL, o modo "Conectado à IA" fica disponível em **Preferências**.

## Requisição

`POST {url}` com `Content-Type: application/json`:

```json
{
  "versao": "1",
  "texto": "Quero um restaurante italiano barato para jantar",
  "idioma": "pt-BR",
  "contexto": {
    "dominios": ["restaurantes", "viagens"],
    "vocabulario": {
      "restaurantes": {
        "categoria": ["italiana", "japonesa", "brasileira", "frutos-do-mar", "vegetariana", "mexicana", "francesa", "cafeteria", "hamburgueria", "arabe"],
        "refeicao": ["cafe", "almoco", "jantar"],
        "tags": ["romantico", "familia", "ao-ar-livre", "vegetariano"],
        "preco": [1, 2, 3, 4]
      },
      "viagens": {
        "tipo": ["praia", "cultura", "natureza", "gastronomia", "aventura"],
        "clima": ["quente", "temperado", "frio"],
        "regiao": ["america-do-sul", "america-do-norte", "europa", "asia", "africa"],
        "custo": [1, 2, 3, 4]
      }
    },
    "catalogo": [
      { "id": "forno-fiamma", "tipo": "restaurante", "resumo": "Italiana · $$ · almoco/jantar · romantico, familia" },
      { "id": "kyoto", "tipo": "destino", "resumo": "Kyoto (Japão) · cultura, gastronomia · clima temperado · custo $$$ · 6 dias" }
    ]
  }
}
```

`catalogo` vai em todas as requisições enquanto `enviarCatalogo` for `true`.

## Resposta esperada (HTTP 200)

```json
{
  "versao": "1",
  "dominio": "restaurantes",
  "criterios": { "categoria": ["italiana"], "precoMax": 2, "refeicao": ["jantar"] },
  "resumo": "Restaurante italiano, preço acessível, para jantar.",
  "recomendacoes": [ { "id": "forno-fiamma", "motivo": "Massas artesanais e preço $$" } ],
  "confianca": 0.86
}
```

| Campo | Obrigatório | Regras |
| --- | --- | --- |
| `versao` | sim | Exatamente `"1"`. |
| `dominio` | sim | `"restaurantes"`, `"viagens"` ou `"indefinido"`. |
| `criterios` | não | Só valores do `vocabulario`. Restaurantes: `categoria[]`, `refeicao[]`, `tags[]`, `precoMax` e `precoMin` (1–4). Viagens: `tipo[]`, `clima[]`, `regiao[]`, `custoMax` e `custoMin` (1–4), `diasMax` (1–60). |
| `resumo` | não | Texto curto (até 300 caracteres). Se vier vazio, o site gera um. |
| `recomendacoes` | não | Até 10 itens `{ id, motivo }`. Só IDs que existem no `catalogo` do domínio. `motivo` com até 160 caracteres. |
| `confianca` | não | Número de 0 a 1. |

O site descarta valores fora do vocabulário, IDs desconhecidos e campos extras. Todo texto é exibido como texto, nunca como HTML.

## Erros e fallback

Em qualquer um destes casos o site mostra um aviso e usa o interpretador local (modo demonstrativo):

- sem conexão ou CORS bloqueado;
- sem resposta dentro de `timeoutMs`;
- HTTP diferente de 2xx;
- corpo que não é JSON;
- `versao` ou `dominio` inválidos.

O usuário pode cancelar a busca enquanto espera; uma nova busca cancela a anterior.

## O que configurar no n8n (responsabilidade do proprietário)

- Webhook `POST` com URL HTTPS que responda no formato acima.
- CORS: responder ao pré-voo `OPTIONS` e enviar `Access-Control-Allow-Origin: https://diegoliins.github.io`, `Access-Control-Allow-Methods: POST, OPTIONS` e `Access-Control-Allow-Headers: Content-Type, Accept`.
- Limitar o tamanho de `texto` (o site já corta em 500 caracteres) e, se possível, a quantidade de requisições, porque a URL fica visível no site público.
