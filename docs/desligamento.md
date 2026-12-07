# INTENT e CarbonTrace — Como desligar tudo sem cobranças

> Guia para depois da apresentação: o que está no ar, o que pode gerar cobrança e como suspender ou apagar cada serviço.
>
> Situação conferida em 07/12/2026.

## 1. Resumo

| Serviço | Projeto | Plano | Pode cobrar? |
| --- | --- | --- | --- |
| Render – `intent` (site estático) | INTENT | Gratuito | Não |
| Render – `carbontrace` (site estático) | CarbonTrace | Gratuito | Não |
| Render – `carbontrace-api` (web service) | CarbonTrace | Free | Não, enquanto continuar Free |
| Aiven – MySQL | CarbonTrace | Conferir no painel | Só se o plano não for "Free" |
| n8n Cloud (agente de IA) | INTENT | Teste de 14 dias | Só se houver cartão cadastrado |
| Google Gemini (AI Studio) | INTENT | Gratuito | Só se o faturamento do Google Cloud estiver ligado |
| GitHub Pages e repositórios | Ambos | Gratuito | Não |

**Regra geral:** um serviço só cobra se houver **plano pago ou cartão cadastrado**. Para ter certeza, desligue os serviços e depois remova os cartões.

## 2. Antes de desligar

1. **Guarde o código:** ele já está no GitHub, em `DiegoLiins/intent` e `DiegoLiins/carbontrace`. Para ter uma cópia local, use **Fetch origin** e depois **Pull origin** no GitHub Desktop.
2. **Guarde os dados do CarbonTrace:** se forem precisar do banco no futuro, façam um backup do MySQL antes de apagar. O banco é de outro integrante do grupo, então combinem com ele antes.
3. **Combine com o grupo:** decidam se os sites ficam no ar para a avaliação dos professores ou se podem ser desligados já.

## 3. Render (INTENT e CarbonTrace)

Painel: <https://dashboard.render.com>. Os três serviços ficam no workspace **My Workspace**:

| Serviço | Endereço |
| --- | --- |
| `intent` | https://intent-9yqw.onrender.com |
| `carbontrace` | https://carbontrace-m04h.onrender.com |
| `carbontrace-api` | https://carbontrace-api-flqf.onrender.com |

**Suspender**, que tira o serviço do ar mas permite religar depois:

1. Clique no serviço.
2. Vá em **Settings** e role até o fim da página.
3. Clique em **Suspend Service** e confirme.
4. Para religar, abra o serviço e clique em **Resume Service**.

**Apagar** (definitivo): no mesmo lugar, clique em **Delete Service**, digite o nome do serviço e confirme.

**Conferir a cobrança:**

1. Em **Workspace Settings → Billing**, confira se o plano é **Hobby** (gratuito) e se não há cartão cadastrado. Se houver, remova-o depois de desligar os serviços.
2. Em **Account Settings → API Keys**, apague as chaves de API usadas durante o projeto.

## 4. Aiven (MySQL do CarbonTrace)

Painel: <https://console.aiven.io>

1. Abra o projeto e clique no serviço **MySQL**.
2. Veja o plano na página do serviço. Se for "Free", não há cobrança.
3. Para parar, clique em **Power off service**, no menu de ações (⋮) ou no canto superior direito.
4. Para apagar de vez, use **Delete service**. Os dados se perdem, então façam o backup antes.
5. Em **Billing**, confira se não há cartão nem fatura em aberto. Remova o cartão, se houver.

> Sem o banco, a API do CarbonTrace deixa de funcionar. Desliguem os dois juntos.

## 5. n8n Cloud (agente de IA do INTENT)

Painel: <https://app.n8n.cloud>

1. Abra o workflow do INTENT e desligue a publicação: use **Unpublish** ou desligue o botão **Active**. O webhook `https://intentsystem.app.n8n.cloud/webhook/intent` deixa de responder.
2. Se houver outro workflow publicado (o do endereço `/webhook/c40fa541-…`), despublique-o também.
3. Abra **Manage → Billing / Plan**:
    - **Sem cartão cadastrado:** o teste termina sozinho, sem cobrança.
    - **Com cartão cadastrado:** cancele a assinatura **antes do fim do teste**.
4. Opcional: em **Credentials**, apague a credencial do Gemini.

> Com o n8n desligado, o INTENT continua funcionando com a interpretação local por palavras-chave e avisa na tela.

## 6. Google Gemini (chave de API)

1. Em <https://aistudio.google.com>, abra **API keys** e apague a chave usada no n8n (ícone de lixeira).
2. Em <https://console.cloud.google.com/billing>, confira se nenhum projeto tem faturamento ligado. No plano gratuito do AI Studio, não há cobrança sem faturamento ativo.

## 7. GitHub (opcional)

Não gera cobrança. Se quiser tirar o INTENT do ar também no GitHub Pages:

1. Abra o repositório `DiegoLiins/intent` e vá em **Settings → Pages**.
2. Em **Source**, escolha **None**.

Os repositórios podem continuar públicos como portfólio, ou ficar privados em **Settings → General → Danger Zone → Change visibility**.

## 8. Checklist final

- [ ] Backup do MySQL feito, ou dispensado com o dono do banco
- [ ] Render: `intent`, `carbontrace` e `carbontrace-api` suspensos ou apagados
- [ ] Render: plano Hobby, sem cartão e chaves de API apagadas
- [ ] Aiven: MySQL desligado ou apagado, sem cartão
- [ ] n8n Cloud: workflows despublicados, sem assinatura paga e sem cartão
- [ ] Google: chave do Gemini apagada e faturamento desligado
- [ ] GitHub Pages desligado (opcional)

## 9. Religar no futuro

| O que religar | Como |
| --- | --- |
| **Render** | **Resume Service** em cada serviço, ou recrie a partir do repositório (o INTENT tem `render.yaml`) |
| **Aiven** | **Power on**. Se o serviço foi apagado, crie outro, carregue o `database/oficial/carbontrace.sql` e atualize as variáveis da API no Render |
| **n8n** | Recrie ou reative o workflow (o passo a passo está em `docs/guia-manutencao.md`, seção 4) e atualize `N8N_WEBHOOK_URL` em `js/config.js` |
| **Gemini** | Gere uma nova chave no AI Studio e cadastre no n8n |
