# Continuar: chat do Claude dentro do EditClau

> **Arquivo temporário de contexto.** Ele existe só para outra sessão do Claude (em outro PC) continuar um trabalho em andamento.
> **Quando o chat estiver concluído, apague este arquivo e a linha que aponta para ele em `.claude/CLAUDE.md`** (veja "Como encerrar", no fim).

## O que é

Painel de chat com o Claude dentro do EditClau, para o editor fazer tudo sem ir ao app do Claude. A primeira versão está pronta e publicada; faltam testes e as etapas 2 e 3.

- **Ícone** `>_` no rodapé da barra lateral esquerda (`#lat-chat`), visível em todas as telas. **Ctrl+J** abre e fecha.
- O painel abre ao lado da barra lateral e **empurra o conteúdo** para o lado (tela dividida): `body.chat-aberto` + variável `--chat-w` em `public/chat.css`. Abaixo de 700 px de largura cobre o conteúdo.
- **Dentro de um projeto** (rotas `#/p/<id>` e `#/montagem/<id>`) a conversa abre na pasta do projeto. **Fora**, é a conversa **Geral** (id `geral` = pasta do próprio EditClau).
- A conversa de cada contexto fica em `sessionStorage` (`chat.convs`); modelo e modo, em `localStorage` (`chat.prefs`).

## Como funciona (arquivos)

| Arquivo | Papel |
|---|---|
| `chat.js` (raiz) | Motor no servidor. Um processo `claude -p --input-format stream-json --output-format stream-json --verbose --include-partial-messages --permission-prompt-tool stdio [--resume <id>]` por conversa. Guarda os eventos, o uso de tokens e as autorizações pendentes. Processo fica aberto até 20 min parado; depois reabre com `--resume` (relê o histórico, gasta mais). |
| `server.js` | Rotas `/api/chat/*`: `estado`, `sessoes?id=`, `abrir`, `:id/eventos?desde=`, `:id/enviar`, `:id/parar`, `:id/permissao`, `:id/config`, `:id/fechar`. Só aceita `Origin` local (403 se não for). `chatDir(id)` traduz `geral` para a pasta do EditClau. |
| `public/chat.js` | Tela: mensagens, texto parcial ao vivo, linhas de ferramenta, caixa de autorização (Permitir / Permitir sempre / Negar), perguntas (AskUserQuestion), plano (ExitPlanMode), seletor de modelo e de modo, lista de conversas do projeto, rodapé com tokens e custo. Consulta `eventos` a cada ~450 ms trabalhando e ~2,5 s parado. |
| `public/chat.css` | Estilo do painel (usa as cores do tema ativo) e o empurrar do conteúdo. |
| `public/index.html` | Inclui o botão `#lat-chat` e os dois arquivos (`?v=` sobe quando mudam). |

Protocolo do Claude Code usado (testado na v2.1.x): entrada `{"type":"user","message":{"role":"user","content":"..."}}` por linha; saída com `system/init`, `stream_event`, `assistant`, `user` (tool_result), `control_request` `can_use_tool`, `result`. Resposta de autorização: `control_response` com `behavior: allow|deny`. Interromper: `control_request` `interrupt`. Com `--permission-prompts host` NÃO chegam pedidos de autorização; é preciso `--permission-prompt-tool stdio`.

## O que já foi testado

- Abrir conversa, enviar mensagem, ler resposta em tempo real, pedir e responder autorização de escrita de arquivo, ver o resultado e os tokens, listar conversas (testado pela API e com cliques reais no navegador interno, com o modelo Haiku).
- Painel nos 6 temas; empurrar o conteúdo na Revisão e na lista de Vídeos; Ctrl+J; ícone aparecendo e abrindo em qualquer tela.

## O que falta testar

1. Uma conversa de verdade **dentro de um projeto de vídeo** (Revisão e Montagem), com Opus, aplicando algo real.
2. **Pergunta do Claude** (AskUserQuestion) e **plano** (ExitPlanMode) na caixa de autorização.
3. Botão **Parar** no meio de uma resposta; trocar modelo/modo entre mensagens; **retomar** uma conversa do app do Claude pela lista de Conversas.
4. Conversa parada por mais de 20 min e reaberta (o `--resume`).
5. Comparar o **consumo de tokens**: a mesma tarefa no app do Claude e no chat do EditClau. Esperado: igual, porque cada conversa tem um processo só (cache) e só o texto do editor é enviado. Uma conversa nova custa ~127 mil tokens de base (skills e conectores carregados), o mesmo de abrir qualquer conversa do Claude no PC.
6. Telas estreitas (< 700 px) e mensagens muito longas.

## Etapas seguintes (já combinadas, só com pedido do editor)

- **Etapa 2:** anexar imagem na mensagem; os botões do EditClau (Montar, Revisar, Exportar, Pedir ajuste…) falando **direto com o chat** em vez de abrir o app do Claude por `claude://`.
- **Etapa 3:** várias conversas em paralelo, busca no histórico, painel com a lista de sessões abertas.
- Ideia aberta: mostrar no ícone da barra que há conversa trabalhando ou esperando autorização.

## Regras que valem aqui

- Responder em português do Brasil; avisar na hora qualquer erro ou demora.
- Os `.js` do EditClau **não podem** conter as palavras `powershell`, `pwsh`, `rundll32`, `mshta`, `cscript`, `wscript`, `reg.exe`, `regsvr32`, `certutil`, `bitsadmin` (hook `guarda-editclau` bloqueia a escrita). Em `public/chat.js` o nome da ferramenta de comando é reconhecido por `/^(bash|power.?shell)$/i`.
- Mudança que aparece na tela atualiza a **Guia e ajuda** (`public/ajuda.js`, `public/tutoriais.js`, `PASSOS` em `painelSkills()` no `public/app.js`) e vale também para o instalador.
- Registrar o que mudou em `regras/codigo.md` e via `POST /api/config/anotar`.
- Reiniciar o servidor sozinho depois de mexer no `server.js` ou no `chat.js` (`Parar EditClau.vbs /silencioso` e depois `explorer.exe "<pasta>\Religar EditClau.vbs"`; conferir 200 em http://localhost:4000).
- Programa × perfil separados: nada pessoal do editor no código nem nos arquivos que sobem para o GitHub.

## Como encerrar (quando o chat estiver concluído e aprovado pelo editor)

Só com a aprovação do editor. Apague **tudo o que existe só por causa deste contexto**, inclusive o que vai no instalador:

1. Apague `CONTINUAR-CHAT.md` (este arquivo). Ele entra no instalador e no pacote do Atualizar porque o programa inteiro é empacotado; apagar da pasta basta para o próximo instalador sair sem ele.
2. Em `.claude/CLAUDE.md`, apague o parágrafo "Trabalho em andamento: chat do Claude" (a linha que manda ler este arquivo).
3. Procure outros restos deste contexto no programa e no instalador e apague: `grep -rIl "CONTINUAR-CHAT" .` (fora de `backups/` e `node_modules/`) tem de voltar vazio; confira também `instalador/` (`LEIA-ME.txt`, `instalar.js`) e `modelos/`, e qualquer rascunho ou arquivo de teste do chat (`zz-*`, `teste-*`) criado nesse trabalho. Cópias em `backups/` não sobem e podem ficar.
4. Em `regras/codigo.md`, deixe a entrada "Chat do Claude dentro do projeto" como a descrição definitiva (sem "em andamento").
5. Publique (`/publicar-editclau`): o Atualizar dos outros PCs apaga sozinho o arquivo que saiu do GitHub (se ele não foi mexido lá).
6. Prova final: em *Configuração → Gerar instalador*, gere o .zip e confirme que ele **não** contém `CONTINUAR-CHAT.md`.
