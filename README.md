# INTENT

> Transformar intenção em ação.

Aplicativo web de restaurantes e viagens: a pessoa escreve o que deseja em linguagem natural e o INTENT interpreta o pedido e organiza as opções compatíveis.

Site: https://diegoliins.github.io/intent/

## Funcionalidades

- **Início:** campo de intenção em linguagem natural, exemplos e acesso a Restaurantes e Viagens.
- **Resultados:** critérios interpretados (removíveis com um clique), resumo e opções com % de compatibilidade.
- **Restaurantes e Viagens:** busca, filtros, ordenação, só favoritos e páginas de detalhe.
- **Comparar:** até 3 restaurantes e 3 destinos lado a lado, com o melhor valor destacado.
- **Preferências:** tema claro/escuro, modo de interpretação, favoritos e limpeza dos dados locais.

## Modos de interpretação

- **Demonstrativo (padrão):** interpretador local por palavras-chave, sem internet.
- **Conectado à IA:** envia o texto para uma API externa (n8n + modelo de linguagem). Configure a URL em `js/config.js`; o contrato está em [docs/api-contrato.md](docs/api-contrato.md). Se a API falhar, o modo demonstrativo assume com aviso.

## Dados

- `data/restaurantes.json`: restaurantes, endereços e avaliações **fictícios**.
- `data/destinos.json`: destinos reais com custo, duração e época **apenas indicativos**.
- Favoritos, comparação e preferências ficam no `localStorage` do navegador (chave `intent.v1`).

## Executar localmente

Os dados e os módulos JavaScript não carregam abrindo o `index.html` com dois cliques (`file://`). Use um servidor local na pasta do projeto:

```
python3 -m http.server 8080
```

e acesse http://localhost:8080 (no Windows: `python -m http.server 8080`).

## Estrutura

```
index.html          casca da SPA
css/                tokens (paleta), base, layout, componentes, páginas
data/               JSON de demonstração
js/config.js        configuração (modo padrão, URL da API, timeout)
js/core/            roteador por hash, estado, localStorage, utilidades de DOM
js/services/        dados, interpretador local, cliente HTTP, contrato, matcher, serviço de intenção
js/components/      cards e elementos de interface reutilizáveis
js/pages/           uma página por tela
docs/               contrato da API externa
```

HTML5, CSS3 e JavaScript ES6+ com módulos nativos. Sem frameworks, sem build e sem banco de dados.

## Paleta

| Cor | Hex | Uso |
| --- | --- | --- |
| Azul Claro | `#5B98B7` | Detalhes |
| Azul Principal | `#00669E` | Interface |
| Azul Escuro | `#003048` | Fundos |
| Dourado | `#E49F35` | Destaques |
| Dourado Claro | `#FCB84F` | Acentos |
