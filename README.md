# Clone do WhatsApp Web para apresentações

React 19 + Vite. Visual copiado do WhatsApp Web (tema escuro, papel de parede original, ícones, medidas e animações).

## Rodar

```powershell
npm install
npm run dev
```

Abra http://localhost:5173 (ou a porta que o Vite mostrar).

## Como usar na apresentação

O app começa vazio, sem contato, conversas, roteiro ou regras. Abra as Configurações (engrenagem ou Ctrl+,) e preencha pelo menos o **Nome do contato** para a conversa aparecer. Para ver tudo funcionando de uma vez, use **Importar / exportar > Carregar cenário de exemplo**. **Limpar tudo** volta ao estado vazio.

1. Clique na engrenagem (canto inferior esquerdo) ou aperte **Ctrl + ,** para configurar:
   - **Perfis e aparência**: seu nome/foto, o contato (nome, foto, recado, online ou "visto por último"), tema claro/escuro e velocidades.
   - **Histórico**: mensagens que já aparecem quando a conversa abre (quem mandou, há quantos dias, horário, tipo).
   - **Roteiro**: o que acontece ao vivo, em ordem. Falas do contato acontecem sozinhas ("digitando..." / "gravando áudio..."); as suas você faz na hora.
   - **Respostas inteligentes**: regras por palavra-chave e, opcionalmente, IA (Claude) quando o roteiro acaba.
   - **Outras conversas**: a lista de conversas de enfeite à esquerda.
   - **Importar / exportar**: salve o cenário num arquivo `.json` e carregue depois.
2. Abra a conversa principal. As primeiras falas do contato começam sozinhas.

Telas do WhatsApp que funcionam durante a apresentação:

- **Sua foto (canto inferior esquerdo)**: abre as Configurações do WhatsApp; **Perfil** permite trocar foto, recado e nome ali mesmo (fica salvo).
- **Tela de carregamento**: ao abrir ou recarregar a página (F5) aparece a tela do WhatsApp com o logo, a barra verde e "Protegida com a criptografia de ponta a ponta", por cerca de 4 segundos, como no real. Dá para desligar em Configurações > Perfis e aparência.
- **Responder**: no menu de uma mensagem. A citação aparece em cima do campo (Esc cancela) e depois dentro da bolha; clicar nela leva até a original. Para o contato responder citando a sua última mensagem, marque **responder citando** na fala dele, na aba Roteiro.
- **Conta verificada pela Meta**: em Perfis e aparência > Contato. No lugar do "online" aparece o nome da empresa com o selo azul e "Conta comercial" (o "digitando..." continua aparecendo); Dados do contato passa a usar o layout de conta comercial: @usuário, categoria, Compartilhar, descrição, site, "Recado e número de telefone" e "Denunciar empresa". Preencha esses campos logo abaixo da opção.
- **Favoritar**: no menu de uma mensagem (setinha da bolha). A estrela aparece ao lado do horário. A lista completa fica em **⋮ > Mensagens favoritas** (na lista de conversas) e a de cada contato em **Dados do contato > Mensagens favoritas**; clicar num item leva até a mensagem.

### Atalhos

| Tecla | O que faz |
| --- | --- |
| **Tab** | digita sozinho a sua próxima fala do roteiro (ou envia a foto/áudio/documento do roteiro) |
| **Enter** | envia (Shift+Enter quebra linha) |
| **Ctrl + Shift + A** | reproduz a conversa inteira sozinha (de novo para parar) |
| **Ctrl + ,** | abre/fecha a configuração |
| **Ctrl + Shift + R** | reinicia a conversa do zero |
| **Page Down** (ou **F8**, ou "avançar" do passador de slides) | a próxima fala do contato acontece agora; durante o "digitando...", entrega a mensagem na hora |
| **F9** | pausa / retoma a simulação (o "digitando..." congela) |

### Controle do apresentador e realismo

Em **Configurações > Perfis e aparência**:

- **Ritmo humano** (ligado por padrão): os tempos variam um pouco a cada fala, o contato às vezes para de digitar no meio e volta, e depois de 25 a 40 s sem conversa ele sai do online ("visto por último hoje às…"), voltando quando lê sua mensagem.
- **O contato só responde quando eu apertar Page Down**: cada fala do contato espera a tecla, sem depender dos tempos do roteiro. Para fazer isso só em algumas falas, marque **esperar Page Down** nelas, na aba Roteiro.
- **Sons de mensagem**: um "blup" ao receber com a conversa aberta, um som de notificação quando ela está fechada (ou a janela sem foco) e um som curto ao enviar. Conversas silenciadas não tocam. São sons parecidos com os do WhatsApp, gerados pelo navegador, não os originais.

Um pontinho discreto na barra da esquerda (acima da engrenagem) mostra quando a simulação está pausada (âmbar) ou esperando o seu Page Down (cinza).

Clipe, emojis e microfone funcionam na interface (documento, foto, áudio e contato de exemplo; a gravação é simulada).

## Formatação das mensagens

Todas as mensagens (roteiro, histórico, IA e o que você digita) seguem a formatação do WhatsApp: `*negrito*`, `_itálico_`, `~tachado~`, ` ```monoespaçado``` `, `` `código` ``, listas com `- ` ou `1. `, citação com `> ` e parágrafos (linha em branco). Os marcadores só valem na borda das palavras, como no WhatsApp (`palavra*colada*` não vira negrito). Markdown comum é convertido: `**negrito**` vira negrito, `# Título` vira um título em negrito e `[texto](link)` vira "texto (link)".

## IA (opcional)

Ative em **Respostas inteligentes > IA** e escolha **Claude (Anthropic)** ou **Gemini (Google)**.

Com a IA ligada, ela **tem prioridade**: o Roteiro e as respostas por palavra-chave são ignorados, e o contato responde só com IA a partir da persona. As falas iniciais do roteiro não tocam e o Tab não preenche falas. Desligue a IA para voltar a usar o roteiro.

**Contexto:** abaixo da persona há um campo grande para colar o que a IA precisa saber: empresa, produtos e preços, FAQ, políticas, roteiro de atendimento. Também dá para carregar de um arquivo `.txt` ou `.md`. O contexto vai junto em cada resposta, tanto no Claude quanto no Gemini.

Credenciais (ficam só no servidor do Vite, nunca vão para o navegador). Crie `.env.local` na pasta do projeto e reinicie o `npm run dev`:

- **Claude:** rode `ant auth login`, ou coloque `ANTHROPIC_API_KEY=...` no `.env.local`.
- **Gemini:** coloque `GEMINI_API_KEY=...` no `.env.local` (chave criada no Google AI Studio). O modelo padrão é `gemini-3.5-flash-lite`; dá para trocar em "Modelo do Gemini" (ex.: `gemini-4-hydrogen`).

Sem credenciais, o contato só marca as mensagens como lidas, e o erro aparece em "Testar IA" e em "Último erro na conversa".

## Deploy no Netlify

O projeto já vem pronto para o Netlify: `netlify.toml` define o build (`npm run build`, pasta `dist`, Node 22), e a IA roda como uma Netlify Function em `netlify/functions/reply.mts`, no mesmo caminho `/api/reply` que o app usa no computador.

1. Suba o projeto (pelo Git ou arrastando a pasta no painel; com a CLI: `netlify deploy --prod`).
2. Em **Site configuration → Environment variables → Add a variable**, crie `GEMINI_API_KEY` com a sua chave do Google AI Studio (escopo incluindo **Functions**). Para usar o Claude, crie `ANTHROPIC_API_KEY`. Pela CLI: `netlify env:set GEMINI_API_KEY sua-chave`.
3. Faça um novo deploy: variáveis só valem nos deploys feitos depois de criadas.
4. No site publicado, abra Configurações > Respostas inteligentes, escolha Gemini e clique em **Testar IA**.

Cuidados:

- As chaves ficam só na função do Netlify, nunca vão para o navegador nem para o repositório. Não suba o `.env.local`.
- O site é público: quem tiver o link pode usar a IA, e o consumo cai na sua chave.
- Funções do Netlify têm tempo máximo de resposta. O Gemini Flash-Lite responde com folga; o Claude pode ficar perto do limite em respostas longas.
- O cenário configurado fica salvo no navegador de quem abre o site. Para levar o seu, use "Baixar cenário" e importe no navegador da apresentação.

## Diferenças conhecidas

- Emojis usam os do sistema (Windows), não o conjunto de imagens do WhatsApp.
- O tema claro foi aproximado; o escuro foi medido no WhatsApp Web real.
