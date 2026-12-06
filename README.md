# INTENT

> Transformar intenção em ação.

Plataforma web de restaurantes e viagens: a pessoa escreve o que deseja em linguagem natural e o INTENT organiza opções compatíveis.

**Estado atual:** estrutura inicial (Prompt 02). As funcionalidades ainda não foram implementadas.

## Executar localmente

O app usa módulos JavaScript e carrega arquivos JSON. Por isso, ele **não funciona** abrindo o `index.html` com dois cliques (`file://`). Ele precisa de um servidor local.

1. Abra o terminal na pasta do projeto.
2. Rode o servidor:
   - Windows: `python -m http.server 8080`
   - macOS/Linux: `python3 -m http.server 8080`
3. Acesse http://localhost:8080.
4. Para parar o servidor, use `Ctrl + C`.

Qualquer servidor estático funciona, como a extensão Live Server do VS Code. Não há build nem dependências.

Versão publicada: https://diegoliins.github.io/intent/

## Estrutura

```
index.html              casca da aplicação (cabeçalho, <main id="app">, rodapé)
css/
  global.css            paleta, tokens e estilos base
  components.css        componentes reutilizáveis (cabeçalho, navegação, avisos)
  home.css              página inicial
  restaurants.css       área de restaurantes
  travel.css            área de viagens
  responsive.css        ajustes por tamanho de tela
js/
  app.js                ponto de entrada: registra rotas e inicia o app
  config.js             configuração central (dados, API, storage, limites)
  router.js             roteamento por hash (#/rota), compatível com GitHub Pages
  data.js               carregamento dos JSON com cache (compartilhado)
  storage.js            leitura e gravação seguras no localStorage
  api.js                configuração da futura API externa de IA
  intent.js             página inicial e interpretação da intenção
  restaurants.js        área de restaurantes
  travel.js             área de viagens
  recommendations.js    cálculo de recomendações e compatibilidade
  comparison.js         comparação de opções
data/
  restaurants.json      restaurantes fictícios
  destinations.json     destinos reais com dados indicativos
assets/
  images/logo.png       logo
  icons/                favicon e ícone para celular
```

Ajuste em relação à estrutura sugerida: entrou o `js/data.js`, para que `restaurants.js` e `travel.js` usem o mesmo carregador de JSON em vez de duplicar código.

## Configuração

Tudo fica em `js/config.js`:

- `dados`: caminhos dos arquivos JSON.
- `api.url`: endereço HTTPS da futura API de IA. Deixe vazio enquanto ela não existir; nesse caso o app usa o modo demonstrativo.
- `api.timeoutMs`, `api.maxCaracteres`, `api.versaoContrato`: limites da comunicação com a API.
- `storage.chave`: chave usada no localStorage.

Esse arquivo é público. Não coloque chaves nem senhas nele.

## Dados

- `data/restaurants.json`: restaurantes, endereços e avaliações **fictícios**.
- `data/destinations.json`: destinos reais, com custo, duração e época **apenas indicativos**.

Os dois arquivos têm a forma `{ "_meta": { ... }, "itens": [ ... ] }`, e cada item tem `"ficticio": true`.

## Paleta

| Cor | Hex | Uso |
| --- | --- | --- |
| Azul Claro | `#5B98B7` | Detalhes |
| Azul Principal | `#00669E` | Interface |
| Azul Escuro | `#003048` | Fundos |
| Dourado | `#E49F35` | Destaques |
| Dourado Claro | `#FCB84F` | Acentos |
