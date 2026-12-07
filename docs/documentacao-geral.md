# INTENT — Documentação geral

> **Transformar intenção em ação.**
>
> Plataforma web de restaurantes e viagens em que a pessoa escreve o que deseja em linguagem natural e recebe opções organizadas, com justificativa, e pode simular a reserva ou a compra.
>
> Site: <https://intent-9yqw.onrender.com> e <https://diegoliins.github.io/intent/>. Código: <https://github.com/DiegoLiins/intent>

## Sumário

1. Visão geral
2. Histórico do projeto
3. Identidade visual
4. Tecnologias
5. Arquitetura
6. Estrutura de pastas e módulos
7. Dados
8. Telas e funcionalidades
9. Inteligência artificial
10. Motor de recomendação
11. Reservas, passagens e pagamento simulados
12. Mapa e lugares reais
13. Personalização e armazenamento local
14. Segurança e privacidade
15. Acessibilidade e responsividade
16. Testes e qualidade
17. Publicação
18. Manutenção
19. Limites conhecidos
20. Custos e desligamento
21. Documentos relacionados

## 1. Visão geral

**Problema.** Encontrar um restaurante ou planejar uma viagem costuma exigir muitos filtros, abas e comparações.

**Proposta.** No INTENT, a pessoa diz o que quer com as próprias palavras, por exemplo "jantar japonês romântico em Pinheiros" ou "praia barata no Brasil por 5 dias em janeiro". O site então:

1. entende o pedido, com um agente de IA ou com uma interpretação local;
2. procura nos dados as opções compatíveis;
3. explica por que cada opção combina e quais critérios não foram atendidos;
4. deixa favoritar, comparar e organizar ideias;
5. simula a reserva da mesa, a compra da passagem e do hotel e o pagamento, sempre mostrando primeiro a opção mais barata.

**Público.** Qualquer pessoa que queira decidir onde comer ou para onde viajar, no celular ou no computador.

**Natureza do projeto.** O INTENT é um projeto acadêmico, um MVP. Os dados reais e os fictícios são separados e identificados na tela, e nenhuma transação é real.

## 2. Histórico do projeto

| Etapa | O que foi feito |
| --- | --- |
| **Primeira versão** | MVP navegável em HTML, CSS e JavaScript |
| **Identidade** | Paleta azul e dourada e logo de bússola |
| **Publicação** | Repositório no GitHub, GitHub Pages e Render |
| **Recomeço por prompts** | O projeto foi refeito do zero, seguindo prompts numerados e mantendo a ideia, a paleta e a logo |
| **Prompt 01** | Planejamento técnico: arquitetura, módulos, riscos e plano |
| **Prompt 02** | Estrutura de pastas e configuração central |
| **Prompt 03** | Interface e identidade visual |
| **Prompt 04** | Dados demonstrativos em JSON |
| **Prompt 05** | Área de restaurantes |
| **Prompt 06** | Área de viagens |
| **Prompt 07** | Motor de pesquisa e recomendação |
| **Prompt 08** | Integração com um agente externo via API |
| **Prompt 09** | Personalização adaptativa local |
| **Prompt 10** | Auditoria final e correções |
| **Depois dos prompts** | Modo claro e escuro, Mapa com lugares reais (OpenStreetMap), agente Gemini no n8n Cloud, IA adaptativa com memória, 6.252 restaurantes reais em 4 cidades, reservas, passagens e pagamento simulados |

## 3. Identidade visual

**Nome e slogan:** INTENT, "Transformar intenção em ação".

**Logo:** bússola com avião, em `assets/images/logo.png`. O favicon e o ícone de celular ficam em `assets/icons/`.

**Paleta:**

| Cor | Código | Uso |
| --- | --- | --- |
| Azul claro | `#5B98B7` | Detalhes |
| Azul principal | `#00669E` | Interface, botões, links |
| Azul escuro | `#003048` | Fundos, cabeçalho, rodapé |
| Dourado | `#E49F35` | Destaques |
| Dourado claro | `#FCB84F` | Acentos |

**Estilo:** minimalista, moderno e tecnológico, com espaçamentos generosos, tipografia legível, animações discretas e os modos claro e escuro.

**Tokens:** cores, espaçamentos, raios e sombras são variáveis CSS definidas em `css/global.css`.

## 4. Tecnologias

| Tecnologia | Uso |
| --- | --- |
| **HTML5, CSS3, JavaScript ES6+** | Todo o site, com módulos nativos (`import`/`export`), sem frameworks e sem etapa de build |
| **JSON** | Dados dos restaurantes e destinos |
| **localStorage / sessionStorage** | Preferências, favoritos, reservas, sessão |
| **REST (HTTP POST + JSON)** | Comunicação com o agente de IA |
| **n8n Cloud + Google Gemini** | Agente que interpreta os pedidos |
| **Leaflet 1.9.4** (cópia local) | Mapa interativo |
| **OpenStreetMap** | Tiles do mapa e dados de restaurantes reais |
| **Overpass API e Nominatim** | Lugares reais ao vivo e busca de endereços |
| **Python + osmium** | Script que gera os arquivos de restaurantes reais |
| **GitHub Pages e Render** | Hospedagem estática |

Não há React, Vue ou Angular, nem banco de dados ou servidor próprio.

## 5. Arquitetura

O site tem três partes independentes:

| Parte | Responsabilidade |
| --- | --- |
| **A. Frontend** | Interface, navegação, filtros, motor de recomendação, simulações e personalização. Tudo roda no navegador. |
| **B. Dados** | Arquivos JSON locais: demonstrativos (`data/*.json`) e reais (`data/reais/*.json`). |
| **C. IA externa** | Workflow do n8n (Webhook → AI Agent com Gemini e Simple Memory → Code → Respond to Webhook), mantido pelo dono do projeto. |

**Navegação:** usa rotas com `#`, como `#/viagens/roma`. Por isso funciona em qualquer hospedagem estática, sem configuração no servidor.

**Busca:**

1. A pessoa envia o pedido.
2. O site tenta o agente de IA, com limite de 15 s.
3. Se o agente falhar, o site usa a interpretação local.
4. O site valida os filtros recebidos.
5. O motor local pontua os dados.
6. O site mostra os resultados com a justificativa.

## 6. Estrutura de pastas e módulos

```
intent/
├── index.html            página única, cabeçalho, menu e rodapé
├── render.yaml           configuração do Render (site estático)
├── assets/               logo, ícones e imagens ilustrativas
├── css/                  global, components, home, restaurants, travel, map, booking, responsive
├── data/                 restaurants.json, destinations.json e reais/ (4 cidades + índice)
├── js/                   módulos JavaScript (abaixo)
├── tests/                páginas de testes automáticos no navegador
├── scripts/              gerar-restaurantes-reais.py
└── docs/                 documentação
```

| Grupo | Módulos |
| --- | --- |
| **Base** | `app.js` (rotas e menu), `router.js` (rotas com `#`), `config.js` (configuração central), `ui.js` (componentes), `text.js`, `labels.js` (vocabulário), `storage.js` (armazenamento seguro), `theme.js` e `theme-boot.js` (tema) |
| **Dados** | `data.js` (carregamento e cache), `schema.js` (validação), `real.js` (restaurantes reais) |
| **Busca e IA** | `intent.js` (página inicial), `api.js` (cliente do agente), `interpreter.js` (interpretação local), `search.js` (fachada do motor), `matcher.js` (pontuação), `recommendations.js` (Resultados) |
| **Telas** | `restaurants.js`, `real-restaurants.js`, `travel.js`, `map.js`, `places.js`, `favorites.js`, `comparison.js`, `ideas.js`, `preferences.js`, `listing.js`, `cards.js` |
| **Personalização** | `personalization.js`, `selections.js` (favoritos e comparação) |
| **Simulações** | `booking.js` (preços, validações e reservas), `checkout.js` (telas de passagens, mesa, pagamento e comprovante) |

## 7. Dados

| Conjunto | Quantidade | Natureza | Campos principais |
| --- | --- | --- | --- |
| **Restaurantes demonstrativos** (`data/restaurants.json`) | 21 | Fictícios | categoria, preço (1–4), avaliação, nº de avaliações, endereço, bairro, metrô, horários, características, imagem |
| **Destinos** (`data/destinations.json`) | 18 | Lugares reais, números estimados | país, região, categoria, clima, orçamento, melhor época, duração, características, coordenadas |
| **Restaurantes reais** (`data/reais/`) | 6.252 | Reais (OpenStreetMap, ODbL) | nome, coordenadas, cozinha, endereço, bairro, horário, telefone, site, características |
| **Voos, hotéis e preços** | Gerados na hora | Simulação | calculados em `js/booking.js` |

**Restaurantes reais por cidade:**

| Cidade | Restaurantes | Bairros |
| --- | --- | --- |
| São Paulo | 3.036 | 367 |
| Rio de Janeiro | 2.097 | 195 |
| Recife | 437 | 73 |
| Belo Horizonte | 682 | 134 |

**Destinos:** Fernando de Noronha, Cancún, Algarve, Patagônia, Islândia, Chapada Diamantina, Nova York, Tóquio, Londres, Roma, Cusco, Kyoto, Paris, Santorini, Gramado, Queenstown, Cidade do Cabo e Bonito.

**Regras para os dados:**

- **Restaurantes reais:** nenhuma nota ou preço é inventado.
- **Bairro aproximado:** quando o lugar não informa o bairro, aparece o mais próximo, marcado como "região aproximada".
- **Registros inválidos:** são descartados ao carregar.
- **Atribuição:** o crédito "© colaboradores do OpenStreetMap" é sempre exibido.

## 8. Telas e funcionalidades

| Tela | Endereço | O que faz |
| --- | --- | --- |
| **Início** | `#/` | Campo de busca grande, sugestões de frases, acesso rápido a Restaurantes e Viagens, proposta de valor |
| **Resultados** | `#/resultados?q=…` | Filtros entendidos, origem da interpretação (IA ou local), restaurantes reais, itens demonstrativos com pontuação e justificativa, atalho "Ver preços" |
| **Restaurantes** | `#/restaurantes` | Busca por nome, filtros de categoria, preço, bairro e metrô, ordenação e detalhes |
| **Restaurantes reais** | `#/restaurantes-reais` | Filtros de cidade, nome, cozinha, bairro, características e "aberto agora", com 24 por página |
| **Detalhe do restaurante** | `#/restaurantes/:id` | Todas as informações, favoritar, comparar, "Mais assim"/"Não me interessa", Reservar mesa |
| **Reservar mesa** | `#/restaurantes/:id/reservar` | Data, pessoas e horário, com desconto fora do pico (simulado) |
| **Viagens** | `#/viagens` | Busca por nome ou país, filtros de categoria e orçamento |
| **Detalhe do destino** | `#/viagens/:id` | Descrição, época, duração, orçamento, clima, Passagens e hotéis |
| **Passagens e hotéis** | `#/viagens/:id/reservar` | Voos e hotéis do mais barato ao mais caro, calendário de preços, tarifas e resumo (simulado) |
| **Pagamento** | `#/pagamento` | Pix, cartão ou boleto, cupom e validação dos campos (simulado) |
| **Minhas reservas** | `#/reservas` | Lista com status "Confirmada" ou "Cancelada" |
| **Comprovante** | `#/reservas/:código` | Código, itens, titular, pagamento, impressão e cancelamento |
| **Mapa** | `#/mapa` | Destinos e lugares reais ao redor, com filtros de gosto |
| **Ideias** | `#/ideias` | Destinos em etapas (quero conhecer, planejando, já visitei), com anotações |
| **Favoritos** | `#/favoritos` | Restaurantes e destinos guardados |
| **Comparar** | `#/comparar` | Até 3 restaurantes e 3 destinos, lado a lado |
| **Preferências** | `#/preferencias` | O que o site aprendeu, histórico, ligar e desligar a personalização e apagar os dados |

Todas as telas têm estados de carregamento, de lista vazia e de erro. Nenhum botão é só decorativo.

## 9. Inteligência artificial

**Workflow no n8n Cloud:**
```
Webhook (POST /webhook/intent) → AI Agent ─┬─ Google Gemini Chat Model
                                           └─ Simple Memory (5 mensagens por sessão)
                                → Code (transforma o texto em JSON) → Respond to Webhook
```

**O que o site envia:**
```json
{
  "message": "japonês barato em Pinheiros",
  "context": {
    "area": "restaurants",
    "preferences": { "cozinhas": ["japones"], "precos": ["economico"], "evitar": [], "recentes": [] },
    "session_id": "código aleatório da aba"
  }
}
```

**O que o agente devolve:**
```json
{
  "success": true,
  "intent": "restaurant_search",
  "filters": {
    "category": "japones",
    "price": "economico",
    "location": "Pinheiros",
    "occasion": null,
    "additional_preferences": []
  },
  "message": "Encontrei opções compatíveis."
}
```

**Regras da integração:**

- **Tipos de intenção:** `restaurant_search`, `travel_search`, `general_search` e `clarification_required`.
- **Validação:** o site confere cada campo antes de usar. Valores fora da lista são ignorados, e respostas maiores que 100 KB são recusadas.
- **Plano B:** sem resposta em 15 s, com erro ou com JSON inválido, o site usa a interpretação local e avisa na tela.
- **Adaptação ao usuário:**
    - o perfil só é enviado com a personalização ligada e quando há sinais suficientes;
    - o que a pessoa escreve vale mais que o perfil;
    - a memória permite refinar a busca ("e mais barato?").
- **Segurança da chave:** a chave do Gemini fica só no n8n. O site conhece apenas a URL do webhook.
- **Configuração:** fica em `js/config.js`, no bloco `ia` (`N8N_WEBHOOK_URL`, `ENABLE_AI`, `REQUEST_TIMEOUT`, `AI_MODE`).

## 10. Motor de recomendação

- **Interpretação local** (`interpreter.js`): reconhece palavras-chave, sinônimos e expressões como categoria, preço, bairro, ocasião, tipo de destino, país ou região, orçamento em reais, duração, mês e clima.
- **Pontuação** (`matcher.js`): cada critério informado tem um peso, configurável em `config.js`. Critérios que a pessoa não informou **não penalizam** o resultado.
- **Explicação:** cada resultado mostra a pontuação de compatibilidade, os critérios atendidos e os não atendidos.
- **Personalização:** o histórico local dá um pequeno bônus aos itens parecidos com o que a pessoa já aprovou.
- **Sem aleatoriedade:** a mesma busca sempre dá o mesmo resultado, e nenhum lugar é inventado.

## 11. Reservas, passagens e pagamento simulados

Tudo é marcado como **"Simulação"**. Nada é cobrado nem reservado de verdade.

**Passagens e hotéis**

- **Busca:** origem (São Paulo, Rio de Janeiro, Belo Horizonte, Recife ou Brasília), ida, volta e de 1 a 9 passageiros.
- **Voos:** 4 companhias fictícias, diretos ou com escala. Podem ser ordenados por preço, duração ou horário, com os selos **"Mais barato"** e **"Mais rápido"**.
- **Tarifas:**
    - **Básica:** só bagagem de mão;
    - **Clássica (+22%):** inclui bagagem de 23 kg e escolha de assento;
    - **Flex (+48%):** inclui bagagem, assento e cancelamento grátis.
- **Calendário:** mostra os 14 dias ao redor da data escolhida, destaca o dia mais barato e diz quanto se economiza.
- **Hotéis:** do hostel ao resort, do mais barato ao mais caro, com café da manhã e cancelamento grátis.
- **Preço:** calculado pela distância, pelo dia da semana, pela antecedência, pela alta temporada e pelas escalas. É determinístico: a mesma busca dá sempre o mesmo preço.

**Mesa**

- Disponível só para os restaurantes demonstrativos.
- Os horários vêm do funcionamento do restaurante. Alguns aparecem esgotados, e os que já passaram ficam bloqueados.
- Fora do horário de pico, o desconto é de 10% a 30%.

**Pagamento**

- **Pix:** QR Code fictício e 5% de desconto.
- **Cartão:** até 10× sem juros. O cartão de teste é `4111 1111 1111 1111`.
- **Boleto:** linha digitável fictícia.
- **Cupom:** `INTENT10` dá 10% de desconto.
- **Validação dos campos:**
    - nome com sobrenome e e-mail;
    - CPF, com dígitos verificadores;
    - número do cartão, pelo algoritmo de Luhn;
    - validade e CVV.
- **Dados guardados:** do cartão, só os 4 últimos dígitos.

**Depois do pagamento:** o site gera um código de 6 caracteres e mostra o comprovante. A reserva entra em "Minhas reservas", de onde dá para imprimir ou cancelar.

## 12. Mapa e lugares reais

**Mapa**

- **Tecnologia:** Leaflet, com os tiles do OpenStreetMap.
- **Ponto de partida:** a sua localização, se você permitir, um endereço digitado ou um destino.
- **Lugares reais por perto:** consultados ao vivo na Overpass API. Se um servidor falhar, o site tenta outro.
- **Filtros de gosto:** cozinha, vegano ou vegetariano, aberto agora, ao ar livre, acessível, Wi-Fi, pets e delivery. Cada lugar mostra o motivo de combinar com o pedido.
- **Atalho na busca:** "perto de mim" abre o mapa já filtrado.

**Restaurantes reais nas 4 cidades**

- **Origem dos dados:** arquivos locais, gerados a partir dos extratos do OpenStreetMap (Geofabrik) pelo `scripts/gerar-restaurantes-reais.py`.
- **Na busca:** quando o pedido cita a cidade ou um bairro, por exemplo "japonês em Pinheiros", os Resultados mostram "Restaurantes reais em …".

## 13. Personalização e armazenamento local

**O que fica guardado:**

- histórico de pesquisas;
- favoritos e comparação;
- ideias de viagem;
- interações positivas ("Mais assim") e negativas ("Não me interessa");
- categorias e faixas de preço preferidas;
- tema;
- reservas simuladas.

**Regras:**

- **Visualizações não contam:** ver um item não conta como gostar dele.
- **Controle:** a personalização é opcional, pode ser desligada e todos os dados podem ser apagados em Preferências.
- **Estimativas:** os indicadores são estimativas demonstrativas. Não existe Machine Learning treinado.
- **Armazenamento seguro:** fica no `localStorage`, na chave `intent.v1`, e tolera bloqueio ou dados corrompidos, caindo para a memória.
- **Sessão:** o pedido em andamento e o código de sessão da IA ficam no `sessionStorage` e somem ao fechar a aba.

## 14. Segurança e privacidade

- **Sem segredos no site:** `js/config.js` é público. As chaves privadas, como a do Gemini, ficam no n8n.
- **Respostas externas:** são validadas e têm o tamanho limitado.
- **Proteção contra scripts:** todo texto exibido é escapado, então um `<script>` digitado não roda.
- **Entradas do usuário:** têm o tamanho limitado (500 caracteres na busca).
- **CORS:** o webhook aceita só as origens do site (GitHub Pages, Render e localhost).
- **Dados enviados à IA:** só o texto do pedido e um resumo das preferências. Dados do pagamento nunca saem do navegador.
- **Ponto de atenção:** a URL do webhook é visível, e alguém poderia usá-la para gastar as execuções do n8n.

## 15. Acessibilidade e responsividade

- **Responsividade:** o layout se adapta do celular (390 px) ao computador, sem rolagem horizontal, e o menu vira um painel no celular.
- **Teclado:** é possível navegar por todo o site com o foco visível, e há um link para pular para o conteúdo.
- **Leitores de tela:** rótulos em todos os campos, regiões `aria-live` para avisos e textos alternativos nas imagens.
- **Contraste e tema:** contraste adequado nos dois temas e respeito ao tema do sistema na primeira visita.
- **Impressão:** o comprovante pode ser impresso.

## 16. Testes e qualidade

**Testes automáticos** (rodam no navegador, sem conexões externas):

| Página | Testes | Cobertura |
| --- | --- | --- |
| `tests/motor.html` | 32 | Interpretação local e pontuação |
| `tests/api.html` | 20 | Agente: envio, validação, timeout, erros, CORS, plano B |
| `tests/mapa.html` | 24 | Mapa, filtros de gosto, servidores reserva, restaurantes reais |
| `tests/reservas.html` | 9 | Preços, calendário, hotéis, mesa, pagamento, cupom, origem e mês |

**Testes manuais realizados:**

- **Telas e larguras:** todas as telas a 1280 px e a 390 px, nos temas claro e escuro.
- **Agente real:** testado com poucos pedidos, incluindo memória e adaptação ao perfil.
- **Fluxos simulados:** fluxo completo de passagem com cartão e com Pix, e reserva de mesa com cancelamento.

A auditoria final está em `docs/auditoria.md`.

## 17. Publicação

| Onde | Endereço | Como atualiza |
| --- | --- | --- |
| **GitHub Pages** | https://diegoliins.github.io/intent/ | Automaticamente a cada push na `main` |
| **Render** (site estático) | https://intent-9yqw.onrender.com | Pelo botão **Manual Deploy** no painel, ou por um deploy disparado pela API |

**Cache:** os arquivos CSS e JS usam um número de versão (`?v=20`) para evitar cache antigo. Aumente esse número em `index.html` a cada atualização.

**Rodar no computador:**
```
cd INTENT-site
python -m http.server 8080
```
Depois abra http://localhost:8080. Não abra o `index.html` com dois cliques: os módulos precisam de um servidor.

## 18. Manutenção

| Tarefa | Onde |
| --- | --- |
| **Trocar textos ou cores** | `css/global.css` (tokens) e o módulo da tela |
| **Editar restaurantes e destinos demonstrativos** | `data/restaurants.json` e `data/destinations.json` (o schema valida ao carregar) |
| **Atualizar restaurantes reais** | `scripts/gerar-restaurantes-reais.py` (guia de manutenção, seção 5.4) |
| **Trocar o agente de IA** | `js/config.js`, bloco `ia`, e o guia de manutenção, seção 4 |
| **Mudar preços simulados, companhias, hotéis, cupom** | `js/booking.js` |
| **Pesos do motor** | `js/config.js` |
| **Ferramentas recomendadas** | VS Code com a extensão Live Server e GitHub Desktop |

## 19. Limites conhecidos

**Simulações**

- **Transações:** nada é emitido, reservado ou cobrado, e os preços não refletem o mercado.
- **Origens:** só 5 cidades.
- **Voos:** sempre de ida e volta, sem escolha de assento, sem bagagem extra e sem crianças.

**Dados**

- **Restaurantes reais:**
    - **notas e preço:** não existem;
    - **informações incompletas:** muitos lugares têm poucas informações cadastradas;
    - **cópia fixa:** os dados são de dezembro de 2026;
    - **só 4 cidades na busca:** nas outras, use o Mapa.
- **Destinos:** orçamento, época e duração são estimativas.
- **Serviços públicos:** o Overpass e o Nominatim podem ficar lentos ou fora do ar.

**IA**

- **Limite do Gemini:** o plano gratuito limita os pedidos por minuto.
- **Plano do n8n Cloud:** é um teste de 14 dias, com 1.000 execuções.
- **Interpretação local:** entende menos variações que o agente.

**Conta**

- **Sem login:** os dados ficam em um único navegador.
- **Webhook visível:** a URL do n8n aparece no código do site.

## 20. Custos e desligamento

Hoje tudo está em planos gratuitos: Render, GitHub Pages, teste do n8n Cloud e Gemini gratuito. O passo a passo para desligar cada serviço depois da apresentação, inclusive o CarbonTrace, está em `docs/desligamento.md`.

## 21. Documentos relacionados

| Documento | Conteúdo |
| --- | --- |
| `README.md` | Visão rápida e execução |
| `docs/funcionamento.md` | Como funciona, funcionalidades e limites (resumo) |
| `docs/guia-manutencao.md` | Execução, publicação, n8n/Make, mapa, atualização dos dados |
| `docs/api-contrato.md` | Contrato JSON com o agente de IA |
| `docs/auditoria.md` | Auditoria final (Prompt 10) |
| `docs/desligamento.md` | Como desligar tudo sem cobranças |
