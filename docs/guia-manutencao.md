# Guia de manutenção do INTENT

Este guia explica como editar e publicar o INTENT sozinho pela IDE, como conectar um agente de IA do **n8n** ou do **Make** e como integrar uma **API de mapa** com locais reais.

## 1. Abrir e rodar o projeto na IDE

**Ferramentas recomendadas (todas gratuitas):**
- [Visual Studio Code](https://code.visualstudio.com/), com a extensão **Live Server**.
- [GitHub Desktop](https://desktop.github.com/), para baixar e enviar alterações sem usar comandos.

**Primeira vez:**
1. No GitHub Desktop: **File → Clone repository** → `DiegoLiins/intent` → escolha uma pasta (ex.: `Documentos\GitHub\intent`).
2. No VS Code: **File → Open Folder** → a pasta clonada.
3. Clique com o botão direito em `index.html` → **Open with Live Server**. O site abre em `http://127.0.0.1:5500`.
   - Sem o Live Server: no terminal do VS Code, rode `python -m http.server 8080` e acesse `http://localhost:8080`.
   - Abrir o `index.html` com dois cliques **não funciona**, porque os módulos e os JSON precisam de servidor.

### Onde mudar cada coisa

| Quero mudar… | Arquivo |
| --- | --- |
| Cores, fontes e espaçamentos | `css/global.css` (variáveis no início; tema escuro em `:root[data-tema="escuro"]`) |
| Visual de botões, cartões e avisos | `css/components.css` |
| Página inicial (textos e sugestões) | `js/intent.js` e `css/home.css` |
| Restaurantes e destinos | `data/restaurants.json` e `data/destinations.json` |
| Imagens dos itens | `assets/images/restaurants/` e `assets/images/destinations/` |
| Nomes exibidos de categorias e características | `js/labels.js` |
| Palavras que a busca entende | `js/interpreter.js` |
| Pesos da compatibilidade e da personalização | `js/config.js` (`recomendacao` e `personalizacao`) |
| Agente de IA (URL e liga/desliga) | `js/config.js` (bloco `ia`) |
| Menu e rodapé | `index.html` |

**Ao adicionar um restaurante ou destino:** copie um registro existente do JSON, troque o `id` (único, sem espaços) e use só valores que existem em `js/labels.js`. Registros com valores inválidos são ignorados, com aviso no console do navegador (F12).

**Depois de editar CSS ou JS:** se o navegador mostrar a versão antiga, recarregue com `Ctrl + Shift + R`. Antes de publicar, aumente o número `?v=13` em todas as linhas de `index.html` (ex.: `?v=14`) para os visitantes receberem a versão nova.

**Testes:** com o servidor rodando, abra `/tests/motor.html` e `/tests/api.html`. Todos devem aparecer em verde.

## 2. Publicar alterações

1. No GitHub Desktop, escreva um resumo da mudança e clique em **Commit to main**.
2. Clique em **Push origin**.
3. Em 1 a 2 minutos, o site é atualizado no GitHub Pages (`https://diegoliins.github.io/intent/`) e no Render, se estiver configurado com publicação automática.

## 3. Publicar no Render

O INTENT já está publicado no Render em **https://intent-9yqw.onrender.com** (serviço `intent`, Static Site, publicação automática a cada push na `main`). As opções abaixo servem para recriar o serviço, se for preciso.

O projeto é um site estático: não precisa de build nem de servidor próprio.

### Opção A: pelo painel (manual)
1. Em https://dashboard.render.com, clique em **New → Static Site**.
2. Conecte o GitHub, se pedido, e escolha o repositório `DiegoLiins/intent`. Se ele não aparecer, clique em **Configure GitHub App** e dê acesso a esse repositório.
3. Preencha:
   - **Name:** `intent`
   - **Branch:** `main`
   - **Build Command:** deixe vazio (ou `echo ok`)
   - **Publish Directory:** `.`
4. Clique em **Create Static Site**. O endereço fica como `https://intent-xxxx.onrender.com`.

### Opção B: Blueprint
O arquivo `render.yaml` na raiz já descreve o site. No painel: **New → Blueprint** → escolha o repositório → **Apply**.

### Depois de publicar no Render
Acrescente o endereço do Render à lista de origens liberadas no CORS do agente (seção 4): `https://intent-9yqw.onrender.com`.

## 4. Conectar um agente de IA

O site já tem toda a comunicação pronta. O agente só precisa:
1. receber um `POST` em JSON;
2. transformar a frase em filtros;
3. devolver um JSON no formato combinado;
4. liberar o CORS para o endereço do site.

O contrato completo, com todos os valores aceitos, está em `docs/api-contrato.md`. A mensagem que o site envia é:

```json
{ "message": "Quero um restaurante italiano barato para jantar.",
  "context": { "area": "restaurants", "preferences": {} } }
```

A resposta que ele espera é:

```json
{ "success": true, "intent": "restaurant_search",
  "filters": { "category": "italiano", "price": "economico", "location": null,
               "occasion": "jantar", "additional_preferences": [] },
  "message": "Encontrei opções compatíveis." }
```

### 4.1 Instruções para o modelo de IA (vale para n8n e Make)

Use este texto como instrução de sistema (system prompt) do modelo:

```
Você interpreta pedidos de usuários do INTENT (restaurantes e viagens) e responde SOMENTE com um JSON válido, sem texto extra.
Formato: {"success": true, "intent": "...", "filters": {...}, "message": "..."}
intent: restaurant_search | travel_search | general_search | clarification_required.
Restaurantes: category (italiano, japones, brasileiro, mexicano, hamburgueria, pizzaria, saudavel), price (economico, moderado, caro, luxo), location (nome do bairro ou null), occasion (cafe, almoco, jantar, romantico, familia, grupos, rapido), additional_preferences (vegetariano, vegano, ao-ar-livre, pet-friendly, acessivel, delivery, musica-ao-vivo, bem-avaliado).
Viagens: destination_type (praia, natureza, cidade, historico, romantico, aventura), country (nome do país ou região: europa, asia, america-do-sul, america-do-norte, africa, oceania), budget (economico, moderado, alto, luxo, ou número em reais), duration (número de dias), travel_style (ex.: cultura, gastronomia, aventura, romantico, mergulho), additional_preferences (ex.: clima-quente, clima-frio, mes-1 a mes-12).
Use null ou [] quando o usuário não informar um critério. Nunca invente restaurantes ou destinos.
Se o pedido for vago, use intent "clarification_required" e faça uma pergunta curta em "message".
Preferências: a mensagem pode trazer "Preferências do usuário" (cozinhas e preços preferidos, o que ele evita, pesquisas recentes). O que o usuário escreveu sempre vale mais. Use as preferências só para preencher critérios que ele não informou, por exemplo em "onde jantar hoje?". Nunca sugira uma categoria que ele evita. Se usar uma preferência, diga isso em "message" (ex.: "Considerei que você costuma escolher italiano.").
Conversa: se o pedido for um ajuste do anterior ("e mais barato?", "agora japonês"), mantenha os filtros anteriores e altere só o que foi pedido.
```

### 4.2 n8n

1. Crie um workflow com o nó **Webhook**:
   - **HTTP Method:** `POST`
   - **Path:** por exemplo `intent`
   - **Respond:** `Using 'Respond to Webhook' Node`
   - Em **Options → Allowed Origins (CORS)**, informe as origens do site separadas por vírgula: `https://diegoliins.github.io,https://intent-9yqw.onrender.com,http://localhost:8080,http://127.0.0.1:5500`
2. Adicione um nó de IA, como **AI Agent** ou **OpenAI → Message a model**:
   - Credencial do provedor de IA **cadastrada no n8n**, nunca no site.
   - Instrução de sistema: o texto da seção 4.1.
   - Mensagem do usuário (modo **Expression**):
     ```
     Pedido: {{ $json.body.message }}
     Preferências do usuário: {{ JSON.stringify($json.body.context.preferences || {}) }}
     ```
   - **Memória (opcional):** ligue um nó **Simple Memory** em "Memory" do AI Agent, com **Session ID** = `Define below` → `{{ $json.body.context.session_id }}` e **Context Window Length** = `5`. Assim o agente entende ajustes como "e mais barato?". Cada aba do navegador tem um identificador aleatório próprio, que não identifica a pessoa.
   - Se houver a opção, peça saída em JSON (JSON mode ou Structured Output Parser).
3. Adicione o nó **Respond to Webhook**:
   - **Respond With:** `JSON`
   - **Response Body:** o JSON gerado pelo modelo. Se ele vier como texto, converta antes com `{{ JSON.parse($json.output) }}` ou com um nó **Code**.
4. **Ative** o workflow e copie a **Production URL** do nó Webhook (não a Test URL).
5. Teste fora do site:
   ```
   curl -i -X POST "SUA_PRODUCTION_URL" -H "Content-Type: application/json" -H "Origin: https://diegoliins.github.io" -d "{\"message\":\"restaurante italiano barato\",\"context\":{\"area\":\"restaurants\",\"preferences\":{}}}"
   ```
   A resposta deve ter `Access-Control-Allow-Origin` e o JSON do contrato.

> Os nomes dos nós e das opções podem mudar um pouco conforme a versão do n8n.

### 4.3 Make

1. Crie um cenário com **Webhooks → Custom webhook**. Copie o endereço gerado.
2. Adicione um módulo de IA, como **OpenAI → Create a Completion / Generate a response**:
   - Instrução de sistema: o texto da seção 4.1.
   - Mensagem do usuário: o campo `message` recebido pelo webhook.
   - Peça formato de resposta JSON, se a opção existir.
3. Adicione **Webhooks → Webhook response**:
   - **Status:** `200`
   - **Body:** o JSON gerado pela IA
   - **Custom headers:** `Content-Type: application/json` e `Access-Control-Allow-Origin: https://diegoliins.github.io` (ou a origem do Render)
4. Ative o cenário com **Scheduling → Immediately**.

**Atenção ao CORS no Make:** como o site envia JSON, o navegador faz antes uma requisição `OPTIONS` (preflight). Não testei se o webhook do Make responde a essa requisição com os cabeçalhos de CORS. Teste com:

```
curl -i -X OPTIONS "SUA_URL_DO_MAKE" -H "Origin: https://diegoliins.github.io" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type"
```

Se a resposta não trouxer `Access-Control-Allow-Origin`, o navegador bloqueia a chamada e o site usa a interpretação local. Nesse caso, há duas saídas: usar o n8n, que tem a opção de CORS no Webhook, ou colocar um intermediário pequeno (por exemplo, um Cloudflare Worker) que responda ao `OPTIONS` e repasse o `POST` ao Make.

### 4.4 Ligar o agente no site

Em `js/config.js`, preencha o bloco `ia`, faça commit e push:

```js
ia: Object.freeze({
  N8N_WEBHOOK_URL: 'https://SUA_URL_DO_WEBHOOK',  // vale também para a URL do Make
  ENABLE_AI: true,
  REQUEST_TIMEOUT: 15000,
  AI_MODE: 'remote',
  ...
}),
```

Na tela de Resultados deve aparecer "Interpretado pelo agente de IA do INTENT". Se aparecer o aviso de uso da interpretação local, o motivo é mostrado na tela e no console (F12).

**Segurança:** a URL do webhook fica visível no site. Nunca coloque chaves de IA no código. Elas ficam só nas credenciais do n8n ou do Make. Se possível, limite a quantidade de execuções por minuto no fluxo.

## 5. Mapa e locais reais

A página **Mapa** (`#/mapa`) já funciona, sem chave nenhuma:

- **Mapa:** Leaflet 1.9.4, em arquivos locais (`assets/vendor/leaflet/`), com o mapa do OpenStreetMap. No modo escuro, as cores do mapa são invertidas por CSS.
- **Destinos:** os 18 destinos aparecem com marcador dourado, pelas coordenadas do campo `coordenadas` de `data/destinations.json`. Os dados continuam demonstrativos.
- **Lugares reais ao redor:** restaurantes, cafés e padarias, bares, atrações e hospedagem, buscados no OpenStreetMap pela API Overpass ao redor de um destino, da localização do usuário (com permissão do navegador) ou do centro do mapa. Distâncias de 500 m a 5 km.
- **Do seu jeito:** filtros de cozinha (italiana, japonesa, pizza, saudável…), opção vegana ou vegetariana, aberto agora, mesas ao ar livre, acessível, Wi-Fi, aceita pets e delivery. Só aparecem os lugares que informam essas características no OpenStreetMap. Cada lugar mostra por que combina (por exemplo "Pizza · Opção vegana · Aberto agora").
- **Suas preferências:** com a personalização ligada, as cozinhas que você mais escolhe no INTENT aparecem primeiro, com o motivo "Você costuma escolher italiano".
- **Busca em linguagem natural:** frases com "perto de mim", "por perto" ou "aqui perto" (ex.: "pizza vegana perto de mim", "café com wi-fi aberto agora por perto") mostram nos Resultados o botão "Ver no mapa", que abre o mapa já filtrado na sua localização. A conversão fica em `consultaMapaDoTexto()`, em `js/places.js`.
- **Separação:** cada lugar real tem o selo "Lugar real · OpenStreetMap" e links para o OpenStreetMap e para a rota. Nada é misturado com os dados fictícios, e nada é salvo.
- **Atalhos:** o detalhe de cada destino tem o botão "Lugares reais por perto" (`#/mapa?destino=kyoto`) e a página de Restaurantes tem o link "Ver restaurantes reais perto de você" (`#/mapa?ponto=minha`).

### 5.1 Onde configurar

Em `js/config.js`, bloco `mapa`:

| Campo | Para que serve |
| --- | --- |
| `ENABLE_REAL_PLACES` | Liga ou desliga a busca de lugares reais |
| `OVERPASS_URLS` | Servidores Overpass, tentados em ordem; se um falhar, o próximo é usado |
| `REQUEST_TIMEOUT` | Tempo máximo por servidor, em milissegundos |
| `raios`, `raioPadrao`, `tiposPadrao`, `maxLugares` | Opções da busca |
| `TILE_URL`, `TILE_ATRIBUICAO` | Imagens do mapa e o crédito exigido pelo OpenStreetMap |

Os tipos de lugar (`TIPOS_LUGAR`), as cozinhas (`COZINHAS_INTENT`) e os filtros de gosto (`GOSTOS`), com as etiquetas do OpenStreetMap usadas em cada um, ficam no início de `js/places.js`. "Aberto agora" usa o relógio do aparelho e entende os horários mais comuns; horários em formatos raros contam como "sem horário".

### 5.2 Limites dos serviços gratuitos

- **Overpass:** os servidores públicos às vezes ficam lentos ou recusam pedidos em horários de pico. O site tenta o próximo servidor e, se todos falharem, mostra o aviso com o botão "Tentar novamente". Buscas repetidas usam um cache na memória da página.
- **Mapa do OpenStreetMap:** é gratuito para uso moderado, com o crédito visível. Se o site tiver muito tráfego, troque o `TILE_URL` por um provedor como MapTiler ou Stadia e libere o domínio dele em `img-src` na CSP do `index.html`.
- **Dados:** o OpenStreetMap é colaborativo. Não tem notas nem avaliações, e horários podem estar desatualizados.

### 5.3 Trocar ou somar outra fonte (Google Places, Foursquare)

Essas APIs exigem chave, que **não pode ficar no site**. O caminho é criar no n8n ou no Make um webhook que recebe o ponto e o raio, consulta a API com a chave guardada no fluxo e devolve a mesma estrutura que `normalizarLugares()` produz (`id`, `nome`, `tipo`, `rotulo`, `lat`, `lng`, `endereco`, `horario`, `site`, `fonte`). Depois, em `js/places.js`, troque a chamada ao Overpass por esse webhook. Mostre sempre a fonte no selo. Os termos do Google restringem exibir dados do Places em mapas que não sejam do Google.

### 5.4 Restaurantes reais de SP, Rio, Recife e BH

- **Onde estão:** `data/reais/` (um JSON por cidade e `indice.json`, com os bairros). A tela fica em `js/real-restaurants.js` e as regras de busca em `js/real.js`.
- **Na busca:** quando o texto (ou o agente de IA) cita uma das 4 cidades ou um bairro delas, os Resultados mostram "Restaurantes reais em …", filtrados por cozinha, bairro e características (vegano, ao ar livre, acessível, delivery, pets). Os fictícios continuam numa seção separada, com pontuação.
- **O que não existe no OpenStreetMap:** nota, número de avaliações e preço. Por isso os reais não têm pontuação. Quando o lugar não informa o bairro, o INTENT usa o bairro mais próximo cadastrado no mapa e mostra "(região aproximada)".
- **Atualizar os dados (uma vez por semestre basta):**
  1. `pip install osmium`
  2. Baixe `sudeste-latest.osm.pbf` e `nordeste-latest.osm.pbf` em download.geofabrik.de/south-america/brazil e salve como `sudeste.pbf` e `nordeste.pbf` numa pasta.
  3. Na mesma pasta, salve o contorno de cada cidade do Nominatim como `sao-paulo.json`, `rio-de-janeiro.json`, `recife.json` e `belo-horizonte.json`, por exemplo: `https://nominatim.openstreetmap.org/search?city=Recife&state=PE&country=Brazil&format=json&polygon_geojson=1&limit=1&polygon_threshold=0.0005`
  4. `python3 scripts/gerar-restaurantes-reais.py CAMINHO_DA_PASTA`, depois commit e Push.
- **Licença:** os dados são do OpenStreetMap (ODbL). Mantenha o crédito "© colaboradores do OpenStreetMap".

## 6. Lista rápida

- [ ] Projeto aberto no VS Code e rodando com o Live Server
- [ ] GitHub Desktop conectado ao `DiegoLiins/intent`
- [ ] Site no Render (painel ou Blueprint)
- [ ] Agente no n8n ou no Make respondendo no formato do contrato, com CORS liberado
- [ ] `js/config.js` com a URL do webhook, `ENABLE_AI: true` e `AI_MODE: 'remote'`
- [ ] Se usar mapa: Leaflet em `assets/vendor/`, CSP atualizada e chave da API de locais apenas no fluxo
