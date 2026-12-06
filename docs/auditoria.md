# Auditoria final do INTENT (Prompt 10)

Data: 06/12/2026. Versão auditada: branch `main`, publicada em https://diegoliins.github.io/intent/.

**Resultado:** todas as funcionalidades principais funcionam. Foram encontrados 4 problemas, todos corrigidos. Os testes com o webhook real do n8n estão **pendentes**, porque a URL ainda não foi fornecida. A integração foi validada apenas com respostas simuladas, identificadas abaixo.

## 1. Como a auditoria foi feita

| Tipo | Ferramenta | Onde |
| --- | --- | --- |
| Testes do motor e da personalização | `tests/motor.html` (32 casos) | servidor local e site publicado |
| Testes do cliente da API | `tests/api.html` (18 casos, `fetch` substituído por respostas de teste) | servidor local e site publicado |
| Roteiro de interface e cenários obrigatórios | Navegador Chromium automatizado (Playwright), fora do repositório | servidor local e site publicado |
| Integração de ponta a ponta | **Servidor de teste local que simula o webhook**, em uma cópia do projeto não versionada | apenas na máquina de testes |

Nenhum resultado de integração com o n8n real foi produzido ou presumido.

## 2. Problemas encontrados e correções

| # | Problema | Gravidade | Correção |
| --- | --- | --- | --- |
| 1 | "Restaurante japonês intermediário" não reconhecia "intermediário" como faixa de preço: o pedido virava só "Japonês". | Média (cenário obrigatório) | A interpretação local reconhece `intermediário`, `moderado`, `preço médio` e `nem caro nem barato` (\$\$ a \$\$\$ para restaurantes; moderado a alto para viagens). Teste adicionado. |
| 2 | A página "não encontrada" não tinha título principal (`h1`), ao contrário das demais telas. | Baixa (acessibilidade) | A página ganhou cabeçalho com `h1` "Página não encontrada". |
| 3 | O site não tinha Content Security Policy. | Média (segurança) | `index.html` ganhou CSP: scripts, estilos, imagens e fontes só do próprio site, e conexões só ao próprio site, a HTTPS e a `localhost` (para o webhook). Sem `object`, sem `base` externo e com `form-action 'self'`. Nenhuma violação nas telas testadas. |
| 4 | A mensagem de falha de rede tinha parênteses duplicados no aviso exibido. | Baixa (texto) | Mensagem reescrita. |

## 3. Testes aprovados

### Interface

| Verificação | Resultado |
| --- | --- |
| 12 telas (Início, Restaurantes, detalhe, Viagens, detalhe, Ideias, Favoritos, Comparar, Preferências, Resultados, esclarecimento e 404) em 320, 390, 768, 1024 e 1440 px | Sem rolagem horizontal, um `h1` por tela, nenhuma imagem quebrada, todas com `alt` |
| Identidade visual | Paleta azul e dourada e logo preservadas em todas as telas; capturas revisadas em 390 e 1440 px |
| Navegação | Menu completo acima de 960 px; abaixo, botão de menu que abre, fecha com Esc e fecha ao navegar |
| Teclado | O primeiro Tab leva a "Pular para o conteúdo"; foco visível em links, botões e campos |
| Título da aba | Muda por tela (ex.: "Sakura Kaze · INTENT") |
| Estado de carregamento | Indicador visível com os dados atrasados artificialmente em 1,5 s |
| Erro de dados | JSON indisponível mostra mensagem e "Tentar novamente" |
| Estados vazios | Favoritos, Comparar, Ideias, filtros sem resultado e Resultados sem texto |
| Console | Sem erros nem avisos durante todos os roteiros |
| Alvos de toque no celular | Mínimo de 40 px |

### Funcionalidades

| Área | Verificado |
| --- | --- |
| Pesquisa e filtros | Busca por nome ou país sem acentos, filtros combináveis, ordenação, filtros na URL mantidos ao recarregar, "Limpar filtros" |
| Restaurantes e Viagens | 21 restaurantes e 18 destinos, cartões, detalhes com todos os campos, ID inexistente |
| Favoritos | Favoritar e desfavoritar com aviso; persistência após recarregar |
| Comparações | 3 restaurantes e 3 destinos; 4º bloqueado com aviso; remover e limpar; destaque do melhor valor |
| Ideias de viagem | Adicionar, mudar etapa, anotações salvas, remover, persistência |
| Histórico e personalização | Histórico registrado; favoritos e "Mais assim" priorizam; "Não me interessa" afasta; visualizar não conta; desligar restaura a ordem; apagar tudo; dados corrompidos ignorados |
| Interpretação local | 4 tipos de intenção, pontuação, justificativas, critérios não atendidos, resultados determinísticos, sem inventar registros |
| Integração com API | Ver a seção seguinte |

### Integração (respostas simuladas)

> Todos os itens abaixo usaram **respostas simuladas**: o `fetch` substituído em `tests/api.html` ou um servidor de teste local que imita o webhook. **Não são testes com o n8n real.**

| Verificação | Resultado |
| --- | --- |
| Configuração publicada | `N8N_WEBHOOK_URL` vazia, `ENABLE_AI: false`, `AI_MODE: 'local'`; nenhuma requisição externa no site publicado |
| URL inválida, sem HTTPS ou com usuário e senha | Recusada, sem requisição |
| Requisição | `POST` com `Content-Type: application/json`, corpo `{ message, context: { area, preferences } }`, sem cookies |
| Resposta válida | Filtros convertidos e enviados ao motor local; exibido "Interpretado pelo agente de IA do INTENT" |
| Timeout | Reserva local após o tempo configurado (3 s na cópia de teste) |
| Cancelamento pelo usuário | Reserva local |
| HTTP 500, corpo que não é JSON, JSON fora do contrato, `success: false`, resposta acima de 100 KB | Reserva local com aviso |
| Indisponibilidade (servidor de teste desligado) | Reserva local: "Não foi possível conectar ao agente" |
| Valores desconhecidos vindos da IA | Descartados com aviso no console; só registros do catálogo são recomendados |
| CSP | Permite a conexão configurada, sem violações |

### Segurança

| Verificação | Resultado |
| --- | --- |
| Credenciais no frontend | Nenhuma chave, token ou senha no código, nos dados ou na documentação |
| Respostas externas | Validadas: só os campos do contrato, tamanho limitado, valores conferidos com o vocabulário |
| Entradas do usuário | Texto limitado a 500 caracteres; HTML na busca e no histórico salvo é exibido como texto (teste de injeção sem efeito) |
| localStorage | Acesso só por `js/storage.js`, tolerante a bloqueio e a dados corrompidos; guarda apenas favoritos, comparação, ideias e preferências, sem dados sensíveis |
| CORS | Documentado em `docs/api-contrato.md`: origem `https://diegoliins.github.io`, métodos `POST, OPTIONS` e cabeçalhos `Content-Type, Accept` |

### Cenários obrigatórios

| # | Cenário | Resultado |
| --- | --- | --- |
| 1 | Restaurante italiano econômico | Italiano · até \$\$ → Trattoria Nonna Lina (100%) |
| 2 | Restaurante japonês intermediário | Japonês · \$\$ a \$\$\$ → Sakura Kaze (100%) (após a correção 1) |
| 3 | Destino de praia econômico | Praia · até moderado → Algarve (100%) |
| 4 | Destino histórico | Cusco e Machu Picchu, Kyoto e Roma |
| 5 | Comparar três restaurantes | Tabela com 3 colunas e 6 critérios |
| 6 | Comparar três destinos | Tabela com 3 colunas e 5 critérios |
| 7 | Favoritar um estabelecimento | Botão marcado e aviso exibido |
| 8 | Atualizar a página | Favorito e comparação mantidos |
| 9 | API desconectada | Modo local na configuração publicada; reserva local com o servidor de teste desligado |
| 10 | Solicitação incompleta | "quero" pede esclarecimento com 3 sugestões; campo vazio mostra aviso |
| 11 | Sem resultados compatíveis | Aviso "Nenhuma opção atende bem…", os 3 mais próximos e os critérios não atendidos |
| 12 | Layout em celular | 1 coluna, menu funcional, sem rolagem horizontal, tabela de comparação com rolagem lateral |

## 4. Testes pendentes

| Teste | Motivo |
| --- | --- |
| Requisições ao webhook real do n8n | URL ainda não fornecida pelo proprietário |
| CORS real (preflight `OPTIONS`) | Depende do webhook real |
| Tempo de resposta real do agente e ajuste de `REQUEST_TIMEOUT` | Depende do agente |
| Alinhamento do contrato provisório (valores de `price`, `budget`, `location`) | Depende das respostas do agente |
| Indisponibilidade real do n8n | Depende do webhook real |
| Celulares físicos (iOS e Android) e leitores de tela | Testado apenas em navegador automatizado com largura de celular |

Para executar os pendentes, siga a seção 7 de [`api-contrato.md`](api-contrato.md).

## 5. Execução

```
python -m http.server 8080      (Windows)
python3 -m http.server 8080     (macOS/Linux)
```

- Aplicação: http://localhost:8080
- Testes do motor: http://localhost:8080/tests/motor.html
- Testes da API: http://localhost:8080/tests/api.html

O `index.html` não abre com dois cliques (`file://`), porque os módulos e os JSON precisam de servidor.

## 6. Configuração da API e contrato

As instruções de ativação, o contrato, os valores aceitos, a validação, o CORS e a segurança estão em [`api-contrato.md`](api-contrato.md). Em resumo: preencha `N8N_WEBHOOK_URL` em `js/config.js`, mude `ENABLE_AI` para `true` e `AI_MODE` para `'remote'`, libere o CORS no webhook e publique.
