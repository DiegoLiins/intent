# Integração com o agente de IA externo

O agente de IA do INTENT é desenvolvido e mantido pelo proprietário do projeto, no n8n. O frontend só envia a intenção do usuário, valida a resposta e usa os filtros recebidos no motor de recomendações local. Nenhum restaurante ou destino vem da IA: as recomendações saem sempre de `data/*.json`.

> **Contrato provisório (v1).** Os formatos abaixo são um ponto de partida e devem ser alinhados com o agente antes da ativação.

## 1. Configuração

Toda a configuração fica em `js/config.js`, no bloco `ia`:

| Chave | Valor publicado | Descrição |
| --- | --- | --- |
| `N8N_WEBHOOK_URL` | `''` (vazio) | URL de **produção** do webhook. Precisa usar HTTPS (HTTP só é aceito para `localhost`) e não pode conter usuário ou senha. |
| `ENABLE_AI` | `false` | Liga ou desliga o uso do agente. |
| `REQUEST_TIMEOUT` | `15000` | Tempo máximo de espera, em milissegundos. |
| `AI_MODE` | `'local'` | `'local'`: só a interpretação local. `'remote'`: usa o agente e, se ele falhar, a interpretação local. |
| `maxCaracteres` | `500` | Tamanho máximo da mensagem enviada. |
| `maxRespostaBytes` | `100000` | Respostas maiores são recusadas. |

O agente só é chamado quando **as três condições** são verdadeiras: `ENABLE_AI` é `true`, `AI_MODE` é `'remote'` e `N8N_WEBHOOK_URL` é uma URL válida. Caso contrário, nenhuma requisição é feita.

### Como ativar quando a URL estiver disponível

1. No n8n, copie a **Production URL** do webhook (não a Test URL).
2. Edite `js/config.js`:
   ```js
   ia: Object.freeze({
     N8N_WEBHOOK_URL: 'https://SEU-ENDERECO-N8N/webhook/SEU-CAMINHO',
     ENABLE_AI: true,
     REQUEST_TIMEOUT: 15000,
     AI_MODE: 'remote',
     ...
   }),
   ```
3. Libere o CORS no webhook (seção 5).
4. Teste localmente (`python -m http.server 8080`) e confira, em Resultados, o texto "Interpretado pelo agente de IA do INTENT".
5. Faça commit e push. O GitHub Pages publica em 1 a 2 minutos.

Para desligar, volte `ENABLE_AI` para `false` ou `AI_MODE` para `'local'`.

## 2. Requisição

`POST N8N_WEBHOOK_URL`, com os cabeçalhos `Content-Type: application/json` e `Accept: application/json`, sem cookies (`credentials: 'omit'`) e sem seguir redirecionamentos.

```json
{
  "message": "Quero encontrar um restaurante italiano barato para jantar.",
  "context": {
    "area": "restaurants",
    "preferences": {}
  }
}
```

- `message`: texto do usuário, sem espaços nas pontas, com no máximo 500 caracteres.
- `context.area`: `restaurants`, `travel` ou `general`. É uma pista calculada pela interpretação local; o agente pode ignorá-la.
- `context.preferences`: resumo das preferências locais do usuário (IA adaptativa). Vai `{}` quando a personalização está desligada ou ainda não há sinais suficientes. Campos possíveis, todos opcionais:
  ```json
  {
    "restaurants": { "preferred_categories": ["italiano"], "preferred_price": ["moderado"], "avoided_categories": ["mexicano"] },
    "travel": { "preferred_destination_types": ["praia"], "preferred_budget": ["economico"], "avoided_destination_types": [] },
    "recent_searches": ["pizza barata", "praia no Brasil"]
  }
  ```
  Usa os mesmos valores dos filtros (tabela abaixo). No máximo 3 categorias, 2 preços e 5 pesquisas recentes. Não inclui favoritos, nomes ou dados pessoais. O que o usuário escreveu tem prioridade sobre essas preferências.
- `context.session_id` (opcional): identificador aleatório da aba do navegador (`sessionStorage`), para a memória de conversa do agente. Some quando a aba é fechada.

## 3. Resposta esperada

HTTP 200 com JSON:

```json
{
  "success": true,
  "intent": "restaurant_search",
  "filters": {
    "category": "italiano",
    "price": "economico",
    "location": null,
    "occasion": "jantar",
    "additional_preferences": []
  },
  "message": "Encontrei opções compatíveis."
}
```

| Campo | Regra |
| --- | --- |
| `success` | Obrigatório, booleano. `false` faz o site usar a interpretação local. |
| `intent` | Obrigatório: `restaurant_search`, `travel_search`, `general_search` ou `clarification_required`. |
| `filters` | Objeto (ou ausente). Campos planos, como no exemplo. Em `general_search`, também aceita `{ "restaurant": {...}, "travel": {...} }`. |
| `message` | Texto opcional, exibido ao usuário (até 500 caracteres, sempre como texto, nunca como HTML). Em `clarification_required`, é a pergunta. |
| `suggestions` | Opcional, só em `clarification_required`: até 5 frases de exemplo. |

Campos não listados são ignorados.

### Valores aceitos em `filters`

Strings podem vir com ou sem acento e em maiúsculas. Cada campo aceita um valor ou uma lista.

**Restaurantes**

| Campo | Valores |
| --- | --- |
| `category` | `italiano`, `japones`, `brasileiro`, `mexicano`, `hamburgueria`, `pizzaria`, `saudavel` |
| `price` | `muito-barato`, `barato`, `economico`, `acessivel` (até \$\$), `moderado`, `medio` (\$\$ a \$\$\$), `caro`, `sofisticado` (\$\$\$ ou mais), `luxo` (\$\$\$\$); um número de 1 a 4 (máximo); ou `{ "min": 1, "max": 2 }` |
| `location` | `null`, nome de bairro do catálogo, texto com "metrô" (perto do metrô) ou `{ "neighborhoods": [...], "near_metro": "perto" \| "muito-perto" }` |
| `occasion` | `cafe`, `almoco`, `jantar`, `romantico`, `familia`, `grupos`, `rapido` |
| `additional_preferences` | `vegetariano`, `vegano`, `ao-ar-livre`, `pet-friendly`, `acessivel`, `delivery`, `musica-ao-vivo`, `romantico`, `familia`, `grupos`, `rapido`, `bem-avaliado` |

**Viagens**

| Campo | Valores |
| --- | --- |
| `destination_type` | `praia`, `natureza`, `cidade`, `historico`, `romantico`, `aventura` |
| `country` | Nome de país do catálogo (ex.: `Japão`), região (`europa`, `asia`, `america-do-sul`, `america-do-norte`, `africa`, `oceania`) ou `{ "names": [...], "regions": [...] }` |
| `budget` | `barato`, `economico`, `moderado`, `alto`, `luxo`; um número (valor máximo em R$ por pessoa); ou `{ "min_level", "max_level", "max_value" }` |
| `duration` | Número de dias, texto como `"5 dias"` ou `"fim de semana"`, ou `{ "min": 3, "max": 5 }` |
| `travel_style` | Características dos destinos (ex.: `cultura`, `gastronomia`, `aventura`, `romantico`, `mergulho`, `vida-noturna`) |
| `additional_preferences` | Características, `clima-quente`, `clima-temperado`, `clima-frio` e `mes-1` a `mes-12` |

A lista completa de características está em `js/labels.js`.

## 4. Validação e reserva local

O frontend **não confia** na resposta:

1. Só aceita JSON com no máximo 100 KB, com `success` booleano e `intent` conhecido.
2. Copia apenas os campos do contrato e limita o tamanho dos textos.
3. Converte os filtros e valida cada valor contra o vocabulário dos dados. Valores desconhecidos (outra categoria, bairro ou país fora do catálogo) são descartados, com aviso no console.
4. Envia os filtros ao motor local, que só recomenda registros existentes.

Em qualquer falha, o site usa a interpretação local e mostra um aviso ao usuário:

| Situação | Tipo de erro |
| --- | --- |
| Tempo esgotado (`REQUEST_TIMEOUT`) | `timeout` |
| Usuário clica em "Cancelar e usar a interpretação local" | `cancelado` |
| Sem rede, n8n fora do ar ou CORS bloqueado | `rede` |
| HTTP diferente de 2xx | `http` |
| Corpo que não é JSON | `json` |
| JSON fora do contrato | `contrato` |
| `success: false` | `agente` |

## 5. CORS necessário no webhook

O site roda em outro domínio, então o navegador envia antes uma requisição `OPTIONS` (preflight). O webhook precisa responder às duas:

```
Access-Control-Allow-Origin: https://diegoliins.github.io
Access-Control-Allow-Methods: POST, OPTIONS
Access-Control-Allow-Headers: Content-Type, Accept
Access-Control-Max-Age: 86400
```

- Use as origens exatas, sem barra no fim e sem caminho: `https://diegoliins.github.io` (GitHub Pages) e `https://intent-9yqw.onrender.com` (Render). Evite `*`.
- Para testes locais, acrescente `http://localhost:8080`.
- O `OPTIONS` deve responder com status 204 ou 200.

## 6. Segurança

- **A URL do webhook é pública:** qualquer pessoa pode lê-la no código do site. Por isso:
  - Não coloque chaves de LLM, tokens ou senhas no frontend. Elas ficam apenas nas credenciais do n8n.
  - Um "token" no cabeçalho também não protege, porque ele também ficaria visível no código.
  - Considere limitar a taxa de requisições e o tamanho da mensagem no próprio fluxo.
- **O agente não deve devolver dados pessoais.** O frontend exibe `message` apenas como texto.
- **O agente não precisa conhecer o catálogo.** Ele devolve critérios, e o site faz a busca nos JSON.

## 7. Testes

Com o servidor local rodando:

- `http://localhost:8080/tests/api.html`: testa o cliente da API com respostas simuladas **dentro da página de teste**. Nenhuma conexão externa é feita.
- `http://localhost:8080/tests/motor.html`: testa a interpretação local e o motor de recomendações.

Para testar o webhook real antes de ativar no site:

```bash
curl -i -X POST 'https://SEU-ENDERECO-N8N/webhook/SEU-CAMINHO' \
  -H 'Content-Type: application/json' -H 'Origin: https://diegoliins.github.io' \
  -d '{"message":"Quero encontrar um restaurante italiano barato para jantar.","context":{"area":"restaurants","preferences":{}}}'
```

A resposta deve trazer `Access-Control-Allow-Origin` e um JSON no formato da seção 3.
