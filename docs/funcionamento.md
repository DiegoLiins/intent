# INTENT — Como o site funciona, funcionalidades e limites

> **Transformar intenção em ação.**
>
> Endereços: <https://intent-9yqw.onrender.com> e <https://diegoliins.github.io/intent/>
>
> Código: <https://github.com/DiegoLiins/intent>

## 1. O que é o INTENT

O INTENT é uma plataforma web de **restaurantes e viagens**. Em vez de preencher vários filtros, a pessoa escreve o que deseja em linguagem natural, por exemplo "japonês barato em Pinheiros" ou "passagem barata saindo de Recife para Roma em março". O site então interpreta o pedido, encontra as opções compatíveis, explica por que cada uma combina e permite simular a reserva ou a compra.

O site mistura três tipos de dado, e cada um é identificado na tela:

| Tipo | Exemplos | Selo na tela |
| --- | --- | --- |
| **Real** | 6.252 restaurantes do OpenStreetMap, lugares do Mapa, nomes e coordenadas dos destinos | "Real · OpenStreetMap" |
| **Demonstrativo** | 21 restaurantes inventados, orçamento, época e duração dos destinos | "Fictício" / "Demonstrativo" |
| **Simulação** | voos, companhias, hotéis, preços, descontos, pagamentos e reservas | "Simulação" |

## 2. Como funciona por dentro

### 2.1 Arquitetura

O INTENT é um **site estático** feito em HTML, CSS e JavaScript puro, sem frameworks, banco de dados ou servidor próprio. Ele é formado por quatro partes:

| Parte | Onde fica | Papel |
| --- | --- | --- |
| **Frontend** | `index.html`, `css/`, `js/` | Telas, navegação, filtros, motor de recomendação, simulações |
| **Dados** | `data/*.json`, `data/reais/*.json` | Restaurantes demonstrativos, destinos e restaurantes reais |
| **Agente de IA** | n8n Cloud + Google Gemini | Transforma a frase do usuário em filtros (JSON) |
| **Serviços públicos** | OpenStreetMap (tiles), Overpass API, Nominatim | Mapa e lugares reais ao vivo |

O mesmo código é publicado em dois lugares: no **GitHub Pages** e no **Render** (site estático). A navegação usa rotas com `#`, por exemplo `#/viagens/roma`, e por isso funciona em qualquer hospedagem estática.

### 2.2 Caminho de uma busca

1. A pessoa escreve o pedido na página inicial e clica em **Encontrar**.
2. O site envia ao webhook do n8n:
    - o texto, com no máximo 500 caracteres;
    - a área (restaurantes ou viagens);
    - um resumo das preferências, se a personalização estiver ligada;
    - um código de sessão aleatório, que identifica só a aba.
3. No n8n, o **AI Agent com Gemini** responde em JSON, com o tipo de intenção (`restaurant_search`, `travel_search`, `general_search` ou `clarification_required`) e os filtros (categoria, preço, bairro, ocasião, tipo de destino, país, orçamento, duração, mês etc.). O **Simple Memory** guarda os últimos 5 pedidos da aba, o que permite refinar a busca ("e mais barato?").
4. O site **valida** a resposta: descarta campos desconhecidos e valores fora da lista. Se o agente demorar mais de 15 s, der erro ou responder fora do formato, o site usa a **interpretação local por palavras-chave** e avisa na tela.
5. O **motor de recomendação** (local, em JavaScript) dá a cada item uma pontuação de compatibilidade com pesos configuráveis. Ele não penaliza critérios que o usuário não informou e mostra a justificativa e os critérios não atendidos.
6. Quando o pedido cita uma das 4 cidades ou um bairro delas, os **restaurantes reais** aparecem separados dos demonstrativos. Quando fala de passagem, hotel, reserva ou preço, aparece o atalho **Ver preços**, já com a origem e o mês do pedido.

### 2.3 Preços simulados

Os preços de voos, hotéis e mesas são calculados no navegador, em `js/booking.js`. São **determinísticos**: a mesma busca sempre mostra os mesmos preços. Eles variam conforme:

- **Distância** entre a origem e o destino.
- **Dia da semana:** terças e quartas são mais baratas; sextas e domingos, mais caros.
- **Antecedência:** comprar em cima da hora custa mais.
- **Alta temporada:** os meses da "melhor época" do destino são mais caros.
- **Escala:** voos com escala são mais baratos que os diretos.
- **Tarifa:** Básica, Clássica (+22%) ou Flex (+48%).
- **Mesa:** horários fora do pico têm de 10% a 30% de desconto.

### 2.4 Onde ficam os dados do usuário

Tudo fica **no navegador** (`localStorage`), sem login e sem servidor: favoritos, comparação, ideias, histórico, preferências, tema e reservas simuladas. O pedido em andamento e o código de sessão ficam no `sessionStorage` e somem ao fechar a aba. Se o armazenamento estiver bloqueado ou corrompido, o site continua funcionando em memória.

## 3. Funcionalidades

### 3.1 Busca e IA

- **Busca em linguagem natural** na página inicial, com sugestões de frases.
- **Interpretação pelo agente de IA** (Gemini no n8n), com a interpretação local como plano B automático.
- **Filtros identificados:** a tela de resultados mostra os filtros entendidos, a pontuação de cada item e o motivo da recomendação.
- **IA adaptativa:** um pedido vago usa os seus gostos, mas o que você escreve sempre vale mais.
- **Memória da conversa:** guarda os últimos 5 pedidos da aba.
- **Pedidos vagos:** o agente pede mais detalhes e o site sugere frases.

### 3.2 Restaurantes

- **Reais (OpenStreetMap):** São Paulo (3.036), Rio de Janeiro (2.097), Recife (437) e Belo Horizonte (682).
    - **Filtros:** cidade, nome, cozinha, bairro, características (vegano, Wi-Fi, acessível etc.) e "aberto agora".
    - **Dados:** endereço, horário, telefone e site, quando cadastrados.
- **Demonstrativos:** 21 restaurantes fictícios.
    - **Filtros:** busca por nome, categoria, preço, bairro e metrô, com ordenação por avaliação.
    - **Detalhes:** página completa de cada restaurante.
    - **Reserva de mesa simulada.**

### 3.3 Viagens

- **Destinos:** 18 destinos reais, com filtros de categoria, orçamento e busca por nome ou país.
- **Detalhes:** melhor época, duração, clima, características e orçamento estimado.
- **Ideias de viagem:** para organizar os destinos de interesse.
- **Passagens e hotéis simulados:**
    - **Busca:** origem (São Paulo, Rio, BH, Recife ou Brasília), ida, volta e até 9 passageiros.
    - **Voos:** de 4 companhias fictícias, diretos ou com escala. Podem ser ordenados por preço, duração ou horário, com os selos "Mais barato" e "Mais rápido".
    - **Calendário de preços:** mostra os dias mais baratos para ir e quanto você economiza.
    - **Hotéis:** 5 categorias, do hostel ao resort, do mais barato ao mais caro, com café da manhã e cancelamento grátis.
    - **Resumo:** o total é atualizado na hora.

### 3.4 Pagamento e reservas simulados

- **Formas de pagamento:**
    - **Pix:** QR Code fictício e 5% de desconto.
    - **Cartão de crédito:** até 10× sem juros. O cartão de teste é `4111 1111 1111 1111`.
    - **Boleto:** linha digitável fictícia.
- **Cupom fictício:** `INTENT10` dá 10% de desconto.
- **Validação dos campos:**
    - nome com sobrenome e e-mail;
    - CPF, com dígitos verificadores;
    - número do cartão, pelo algoritmo de Luhn;
    - validade e CVV.
- **Minhas reservas:** lista de viagens e mesas, com comprovante, código, impressão e cancelamento.
- **Mesa:** escolha de data, pessoas e horário. Alguns horários aparecem esgotados, e os que já passaram ficam bloqueados.

### 3.5 Mapa

- **Lugares reais por perto:** usa a sua localização, ou um endereço digitado, e consulta o OpenStreetMap ao vivo.
- **Filtros de gosto:** tipo de comida, vegano, ao ar livre, acessível etc., com o motivo de cada lugar combinar com o pedido.
- **Atalho na busca:** "perto de mim" abre o mapa já filtrado.

### 3.6 Organização e personalização

- **Favoritos:** de restaurantes e destinos.
- **Comparação:** de até 3 itens, lado a lado.
- **Preferências:**
    - **o que mostra:** cozinhas e faixas de preço preferidas, histórico e itens rejeitados;
    - **como aprende:** com favoritos, "Mais assim", "Não me interessa" e buscas. Ver um item não conta como gostar dele;
    - **controle:** a personalização pode ser desligada e todos os dados podem ser apagados.

### 3.7 Interface

- **Responsividade:** funciona no celular e no computador.
- **Tema:** modo claro e escuro.
- **Acessibilidade:** navegação por teclado, foco visível e textos alternativos.
- **Identidade:** paleta azul e dourada, com a logo de bússola.

## 4. Limites

### 4.1 Simulações

- **Nada é real:** nenhuma passagem é emitida, nenhum hotel ou restaurante recebe reserva e nenhum valor é cobrado. Companhias, voos, hotéis, preços e descontos são inventados e não refletem o mercado.
- **Viagens:** a origem só pode ser uma de 5 cidades e os voos são sempre de ida e volta. Não há escolha de assento, bagagem extra ou crianças.
- **Restaurantes reais:** não têm reserva, para ninguém achar que reservou num lugar de verdade.

### 4.2 Dados

- **Restaurantes reais:**
    - **notas e preço:** não existem, porque o OpenStreetMap não tem esses dados;
    - **informações incompletas:** horário, telefone e características só aparecem quando alguém cadastrou;
    - **bairro aproximado:** alguns lugares não informam o bairro e mostram o mais próximo, marcado como "região aproximada".
- **Cópia fixa:** os dados reais são uma cópia de dezembro de 2026. Lugares que abrirem ou fecharem só aparecem depois de rodar o script de atualização (seção 5.4 do guia de manutenção).
- **Só 4 cidades na busca:** nas outras cidades, use o Mapa.
- **Destinos:** orçamento, duração e época são estimativas.
- **Mapa ao vivo:** depende de servidores públicos e gratuitos (Overpass, Nominatim), que podem ficar lentos ou fora do ar.

### 4.3 Inteligência artificial

- **Escopo:** o agente só **interpreta** o pedido. Ele não inventa lugares, e os resultados vêm sempre dos dados do site.
- **Limite do Gemini:** o plano gratuito limita os pedidos por minuto. Buscas muito seguidas caem na interpretação local.
- **Plano do n8n Cloud:** o teste gratuito dura 14 dias e permite 1.000 execuções. Depois disso, o site continua funcionando só com a interpretação local, até o webhook ser trocado em `js/config.js`.
- **Interpretação local:** funciona por palavras-chave, então entende menos variações que o agente.

### 4.4 Conta, privacidade e segurança

- **Sem login:** favoritos, preferências e reservas não passam para outro navegador ou aparelho, e se perdem se os dados do navegador forem apagados.
- **Dados enviados ao agente:** só o texto do pedido e um resumo das preferências, com a personalização ligada. Nome, CPF, e-mail e cartão nunca saem do navegador.
- **Dados guardados do pagamento:** do cartão, só os 4 últimos dígitos ficam no comprovante.
- **Webhook visível:** a URL do n8n aparece no código do site, então qualquer pessoa pode usá-la e gastar as execuções. A chave do Gemini fica só no n8n e não é exposta.

## 5. Mapa das telas

| Endereço | Tela |
| --- | --- |
| `#/` | Início e busca |
| `#/resultados?q=…` | Resultados da busca |
| `#/restaurantes` e `#/restaurantes/:id` | Restaurantes demonstrativos e detalhes |
| `#/restaurantes/:id/reservar` | Reserva de mesa (simulada) |
| `#/restaurantes-reais` | Restaurantes reais (OpenStreetMap) |
| `#/viagens` e `#/viagens/:id` | Destinos e detalhes |
| `#/viagens/:id/reservar` | Passagens e hotéis (simulados) |
| `#/pagamento` | Pagamento (simulado) |
| `#/reservas` e `#/reservas/:código` | Minhas reservas e comprovante |
| `#/mapa` | Mapa com lugares reais por perto |
| `#/ideias`, `#/favoritos`, `#/comparar`, `#/preferencias` | Organização e personalização |

## 6. Testes automáticos

Abra no navegador, com o site rodando:

| Página | Testes | O que cobrem |
| --- | --- | --- |
| `tests/motor.html` | 32 | Interpretação local e pontuação |
| `tests/api.html` | 20 | Conexão com o agente, validação, timeout e plano B |
| `tests/mapa.html` | 24 | Mapa, filtros de gosto, restaurantes reais |
| `tests/reservas.html` | 9 | Preços simulados, calendário, mesa, pagamento, origem e mês na busca |

Mais detalhes técnicos estão em `docs/guia-manutencao.md` (execução, publicação, n8n, atualização dos dados) e em `docs/api-contrato.md` (formato das mensagens com o agente).
