# INTENT

> Transformar intenção em ação.

Plataforma web de restaurantes e viagens: a pessoa escreve o que deseja em linguagem natural e o INTENT organiza opções compatíveis.

**Estado atual:** MVP auditado (Prompt 10). Todas as telas funcionam no modo local; o agente de IA fica desligado até o proprietário informar a URL do webhook. Relatório: [docs/auditoria.md](docs/auditoria.md).

## Executar localmente

O app usa módulos JavaScript e carrega arquivos JSON. Por isso, ele **não funciona** abrindo o `index.html` com dois cliques (`file://`). Ele precisa de um servidor local.

1. Abra o terminal na pasta do projeto.
2. Rode o servidor:
   - Windows: `python -m http.server 8080`
   - macOS/Linux: `python3 -m http.server 8080`
3. Acesse http://localhost:8080.
4. Para parar o servidor, use `Ctrl + C`.

Qualquer servidor estático funciona, como a extensão Live Server do VS Code. Não há build nem dependências.

Testes no navegador, com o servidor rodando: http://localhost:8080/tests/motor.html, http://localhost:8080/tests/api.html e http://localhost:8080/tests/mapa.html.

Versões publicadas (atualizadas a cada push na `main`):
- GitHub Pages: https://diegoliins.github.io/intent/
- Render: https://intent-9yqw.onrender.com

Guia para editar, publicar e integrar serviços: [docs/guia-manutencao.md](docs/guia-manutencao.md). Como o site funciona, funcionalidades e limites: [docs/funcionamento.md](docs/funcionamento.md).  Como desligar tudo sem cobranças: [docs/desligamento.md](docs/desligamento.md).  Documentação geral (tudo sobre o site): [docs/documentacao-geral.md](docs/documentacao-geral.md).

## Estrutura

```
index.html              casca da aplicação (cabeçalho, <main id="app">, rodapé)
css/
  global.css            paleta, tokens e estilos base
  components.css        componentes reutilizáveis (cabeçalho, navegação, avisos)
  home.css              página inicial
  restaurants.css       área de restaurantes
  travel.css            área de viagens
  map.css               página Mapa
  responsive.css        ajustes por tamanho de tela
js/
  app.js                ponto de entrada: registra rotas e inicia o app
  config.js             configuração central (dados, API, storage, limites)
  router.js             roteamento por hash (#/rota), compatível com GitHub Pages
  data.js               acesso aos dados para todos os módulos (carrega, valida e guarda em cache)
  storage.js            leitura e gravação seguras no localStorage
  theme-boot.js         aplica o tema salvo antes da primeira pintura (evita piscar)
  theme.js              botão de modo claro/escuro e preferência salva
  map.js                página Mapa (Leaflet, destinos e lugares reais)
  places.js             lugares reais do OpenStreetMap (API Overpass): consulta, validação e servidores reserva
  api.js                configuração da futura API externa de IA
  ui.js                 componentes visuais reutilizáveis (ícones, cabeçalhos, estados, botões)
  labels.js             vocabulário dos dados (valores aceitos e rótulos)
  schema.js             validação dos registros dos JSON
  selections.js         favoritos e comparação salvos no navegador
  cards.js              cartões, avaliação, preço, orçamento e botões de ação
  listing.js            campos de filtro e controle compartilhado das listagens
  ideas.js              ideias de viagem (etapas e anotações)
  text.js               normalização de texto (sem dependência da interface)
  interpreter.js        interpretação local por regras e palavras-chave
  matcher.js            pontuação de compatibilidade e justificativas
  search.js             fachada do motor: escolhe agente externo ou interpretação local
  api.js                cliente do agente externo (POST, timeout, validação, adaptação do contrato)
  personalization.js    personalização local: histórico, interações, avaliações e cálculo das afinidades
  preferences.js        página de Preferências
tests/
  motor.html            testes do motor, executados no navegador
  api.html              testes do cliente da API (sem conexão externa)
  mapa.html             testes dos lugares reais (fetch substituído, sem rede)
docs/
  api-contrato.md       contrato provisório, configuração, CORS e segurança
  auditoria.md          relatório da auditoria final
  guia-manutencao.md    como editar pela IDE, publicar (GitHub Pages e Render), conectar n8n ou Make e integrar mapas
  funcionamento.md      como o site funciona, funcionalidades e limites
  desligamento.md       como desligar Render, Aiven, n8n e Gemini sem cobranças
  documentacao-geral.md documentação geral: história, arquitetura, dados, telas, IA, testes, publicação e limites
render.yaml             Blueprint do Render (Static Site, sem build)
  intent.js             página inicial e interpretação da intenção
  restaurants.js        área de restaurantes
  travel.js             área de viagens
  recommendations.js    cálculo de recomendações e compatibilidade
  comparison.js         comparação de opções
  favorites.js          favoritos
data/
  restaurants.json      restaurantes fictícios
  destinations.json     destinos reais com dados indicativos
assets/
  images/logo.png       logo
  images/restaurants/   ilustrações SVG dos restaurantes
  images/destinations/  ilustrações SVG dos destinos
  icons/                favicon e ícone para celular
```

Ajustes em relação à estrutura sugerida, para evitar duplicação: `js/data.js` (carregador de JSON único), `js/ui.js`, `js/cards.js` e `js/listing.js` (componentes compartilhados por Restaurantes e Viagens), `js/labels.js`, `js/schema.js`, `js/selections.js`, `js/favorites.js` e `js/ideas.js`.

## Telas

| Rota | Tela |
| --- | --- |
| `#/` | Início |
| `#/restaurantes` | Restaurantes |
| `#/restaurantes/:id` | Detalhe do restaurante |
| `#/viagens` | Viagens |
| `#/viagens/:id` | Detalhe do destino |
| `#/resultados?q=...` | Resultados |
| `#/favoritos` | Favoritos |
| `#/comparar` | Comparar |
| `#/mapa` | Mapa: destinos e lugares reais por perto (`?destino=id` ou `?ponto=minha`) |

Única biblioteca externa: o Leaflet 1.9.4 do mapa, em arquivos locais em `assets/vendor/leaflet/` (licença BSD-2). A fonte é a do sistema (SF Pro no Apple, Segoe UI no Windows) e os ícones são SVG próprios.

## Configuração

Tudo fica em `js/config.js`:

- `dados`: caminhos dos arquivos JSON.
- `api.url`: endereço HTTPS da futura API de IA. Deixe vazio enquanto ela não existir; nesse caso o app usa o modo demonstrativo.
- `api.timeoutMs`, `api.maxCaracteres`, `api.versaoContrato`: limites da comunicação com a API.
- `storage.chave`: chave usada no localStorage.

Esse arquivo é público. Não coloque chaves nem senhas nele.

## Restaurantes

- **Listagem:** cartões com imagem, nome, categoria, preço, avaliação demonstrativa, bairro, metrô e descrição resumida.
- **Pesquisa e filtros combináveis:** nome (sem diferenciar acentos), categoria, faixa de preço, bairro e distância do metrô. Os filtros ficam na URL, então o link pode ser compartilhado e o "voltar" do navegador mantém a seleção.
- **Ordenação:** melhor nota (padrão), mais avaliados, menor ou maior preço e nome.
- **Detalhes** (`#/restaurantes/<id>`): todos os campos do JSON.
- **Favoritos e comparação:** salvos no `localStorage`. A comparação aceita até `CONFIG.comparacaoMax` (3) restaurantes e destaca o menor preço, a maior nota e o metrô mais próximo.
- Não há reservas, pedidos ou pagamentos.

## Viagens

- **Listagem:** cartões com imagem, nome, país, região, descrição, categoria e orçamento estimado.
- **Pesquisa e filtros combináveis:** nome ou país (sem diferenciar acentos), categoria, orçamento, região e mês da viagem. Ordenação por nome, orçamento ou duração. Os filtros também ficam na URL.
- **Detalhes** (`#/viagens/<id>`): descrição, atrações, orçamento, melhor época (com os meses destacados), duração, clima e características.
- **Favoritos e comparação:** iguais aos dos restaurantes; a comparação de destinos mostra orçamento, categoria, duração, características e melhor época.
- **Ideias de viagem** (`#/ideias`): destinos organizados em "Quero conhecer", "Planejando" e "Já visitei", com anotações de até 300 caracteres e a soma do orçamento demonstrativo dos destinos em planejamento.
- Não há reservas, passagens ou pagamentos.

## Motor de pesquisa e recomendação

O motor não depende da interface e só recomenda registros que existem nos JSON. O resultado é sempre o mesmo para o mesmo texto.

1. **Interpretação** (`js/interpreter.js`): o texto vira uma solicitação estruturada, com `intent` (`restaurant_search`, `travel_search`, `general_search` ou `clarification_required`) e `filters`:
   - `restaurant`: `category`, `price` (`min`/`max` de 1 a 4), `location` (`neighborhoods`, `near_metro`), `occasion`, `additional_preferences`.
   - `travel`: `destination_type`, `country` (`names`, `regions`), `budget` (`min_level`, `max_level`, `max_value` em R$), `duration` (`min`/`max` em dias), `travel_style`, `additional_preferences` (inclui `clima-*` e `mes-1` a `mes-12`).
2. **Pontuação** (`js/matcher.js`): cada critério informado vale de 0 a 1 (há acertos parciais, como preço um nível acima) e é multiplicado pelo peso de `CONFIG.recomendacao.pesos`. A pontuação é a soma dividida pelos pesos **dos critérios informados**, então o que o usuário não pediu não penaliza. Registros abaixo de `pontuacaoMinima` (60) não entram; se nenhum atingir, aparecem os mais próximos, com aviso.
3. **Resultado:** registros, pontuação (0–100), justificativa, filtros identificados, critérios atendidos e não atendidos.

Para filtros vindos da futura API, use `recomendarComFiltros(solicitacao)` de `js/search.js`: os valores são validados contra o vocabulário de `js/labels.js` e os inválidos são descartados com aviso.

**Testes:** com o servidor local rodando, abra `http://localhost:8080/tests/motor.html`.

## Agente de IA externo

O agente é desenvolvido pelo proprietário no n8n. O site só se comunica com ele por `js/api.js`:

1. O usuário envia uma intenção.
2. Se `CONFIG.ia.ENABLE_AI` é `true`, `AI_MODE` é `'remote'` e `N8N_WEBHOOK_URL` é válida, o site envia um `POST` com `{ message, context }`.
3. A resposta é validada e os filtros são convertidos para o motor de recomendações local.
4. Em qualquer falha (tempo esgotado, rede, CORS, HTTP, JSON ou contrato inválido) ou cancelamento, o site usa a interpretação local e avisa o usuário.

Publicado com `N8N_WEBHOOK_URL: ''` e `ENABLE_AI: false`, ou seja, sem conexão. Para ativar, veja [docs/api-contrato.md](docs/api-contrato.md).

## Mapa e lugares reais

A página Mapa mostra os destinos (dados demonstrativos) e busca lugares reais ao redor de um destino, da sua localização ou do centro do mapa, no OpenStreetMap (API Overpass, sem chave). Os lugares reais têm selo próprio e não são salvos. Filtros de cozinha, vegano/vegetariano, aberto agora, ao ar livre, acessível, Wi-Fi, pets e delivery, com o motivo de cada lugar combinar e prioridade para as cozinhas que você mais escolhe. Na busca, frases com "perto de mim" levam ao mapa já filtrado. Configuração no bloco `mapa` de `js/config.js`; detalhes na seção 5 de `docs/guia-manutencao.md`. Testes: `/tests/mapa.html`.

## Modo claro e escuro

O botão de sol/lua no cabeçalho alterna entre os temas. A escolha fica salva no `localStorage` (campo `tema`); sem escolha, o site segue o tema do sistema. As cores dos dois temas ficam em `css/global.css` (`:root` e `:root[data-tema="escuro"]`).

## Personalização

Opcional e guardada só no `localStorage`; não há banco de dados, login nem Machine Learning treinado.

- **Sinais:** favoritos (+3), "Mais assim" (+3), "Não me interessa" (−3), destino salvo nas ideias (+2), item adicionado à comparação (+1) e categoria ou preço citados em pesquisas (+1). Visualizar um item não conta.
- **Recência:** sinais com data perdem metade do peso a cada 14 dias.
- **Efeito:** nos Resultados, a ordem recebe até +8 pontos pela categoria e +4 pela faixa de preço preferidas, +5 para itens marcados "Mais assim" e −40 para "Não me interessa". A pontuação de compatibilidade exibida não muda, e itens incompatíveis não entram por causa da personalização. Tudo é configurável em `CONFIG.personalizacao`.
- **Preferências** (`#/preferencias`): liga e desliga a personalização e mostra as categorias e faixas de preço estimadas, as avaliações, o histórico recente e os favoritos. Permite apagar as preferências ou todos os dados locais.
- Funciona igual com ou sem o agente externo.

## Dados

Arquivos JSON no formato `{ "_meta": { ... }, "itens": [ ... ] }`. Não há banco de dados.

**`data/restaurants.json`:** 21 restaurantes **fictícios**, 3 por categoria: italiano, japonês, brasileiro, mexicano, hamburgueria, pizzaria e comida saudável. Ficam na "Cidade Exemplo", com bairros e estações de metrô inventados.

| Campo | Conteúdo |
| --- | --- |
| `id`, `nome`, `descricao` | identificação |
| `categoria` | `italiano`, `japones`, `brasileiro`, `mexicano`, `hamburgueria`, `pizzaria`, `saudavel` |
| `preco` | 1 a 4 (`$` a `$$$$`; faixas em `_meta.faixasPreco`) |
| `avaliacao`, `totalAvaliacoes` | nota de 0 a 5 e quantidade, ambas demonstrativas |
| `endereco`, `bairro`, `cidade` | endereço fictício |
| `metro` | `estacao`, `distanciaMetros`, `minutosAPe`, `proximidade` (`muito-perto`, `perto`, `distante`, `sem-estacao`) |
| `horarios` | lista de `{ dias, abre, fecha }` |
| `refeicoes` | `cafe`, `almoco`, `jantar` |
| `caracteristicas` | por exemplo `romantico`, `familia`, `vegetariano`, `ao-ar-livre`, `delivery` |
| `imagem`, `imagemDescricao` | ilustração local e texto alternativo |
| `ficticio` | sempre `true` |

**`data/reais/`:** restaurantes **reais** do OpenStreetMap em São Paulo, Rio de Janeiro, Recife e Belo Horizonte (um arquivo por cidade e o `indice.json` com os bairros). Aparecem na aba "Reais · OpenStreetMap" de Restaurantes e na seção "Restaurantes reais" dos Resultados, sempre separados dos fictícios. Não têm nota nem preço. Para atualizar, rode `scripts/gerar-restaurantes-reais.py` (instruções no início do arquivo e em `docs/guia-manutencao.md`, seção 5.4).

**`data/destinations.json`:** 18 destinos **reais**, 3 por categoria: praia, natureza, grande cidade, histórico, romântico e aventura. Orçamento, época e duração são **estimativas demonstrativas**.

| Campo | Conteúdo |
| --- | --- |
| `id`, `nome`, `pais`, `descricao` | identificação |
| `categoria` | `praia`, `natureza`, `cidade`, `historico`, `romantico`, `aventura` |
| `regiao`, `clima` | região do mundo; `quente`, `temperado` ou `frio` |
| `orcamento` | `nivel` de 1 a 4, `minimo` e `maximo` em BRL por pessoa, sem passagem aérea |
| `melhorEpoca` | `meses` (1–12) e `texto` |
| `duracao` | `minDias` e `maxDias` |
| `caracteristicas`, `atracoes` | listas |
| `imagem`, `imagemDescricao` | ilustração local e texto alternativo |
| `ficticio` | `false` (lugar real, dados indicativos) |

As imagens são ilustrações SVG próprias, guardadas no projeto, então não há links externos que possam quebrar. Ao carregar, `js/schema.js` valida cada registro com o vocabulário de `js/labels.js`. Registros inválidos ou com ID repetido são ignorados, com aviso no console. Os módulos acessam os dados por `js/data.js`: `carregarRestaurantes()`, `carregarDestinos()`, `carregarTudo()`, `buscarPorId(tipo, id)` e `metadados(tipo)`.

## Reservas, passagens e pagamento (simulados)

Tudo é **fictício** e fica só no navegador: companhias, voos, hotéis, preços, descontos, Pix, boleto e cartão.
- **Passagens e hotéis** (`#/viagens/:id/reservar`): origem (SP, Rio, BH, Recife, Brasília), datas e passageiros; voos e hotéis do mais barato ao mais caro, selos "Mais barato"/"Mais rápido" e calendário dos dias mais baratos. Preços calculados em `js/booking.js` (distância, dia da semana, antecedência e alta temporada).
- **Mesa** (`#/restaurantes/:id/reservar`): só nos restaurantes demonstrativos, com descontos fictícios fora do horário de pico. Os restaurantes reais não têm reserva.
- **Pagamento** (`#/pagamento`): Pix (5% de desconto), cartão (até 10×; teste com 4111 1111 1111 1111) ou boleto; cupom fictício `INTENT10`. Só os 4 últimos dígitos do cartão são guardados.
- **Minhas reservas** (`#/reservas`): comprovante com código, impressão e cancelamento.
- **Testes:** `tests/reservas.html`.

## Paleta

| Cor | Hex | Uso |
| --- | --- | --- |
| Azul Claro | `#5B98B7` | Detalhes |
| Azul Principal | `#00669E` | Interface |
| Azul Escuro | `#003048` | Fundos |
| Dourado | `#E49F35` | Destaques |
| Dourado Claro | `#FCB84F` | Acentos |
