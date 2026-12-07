---
name: atualizar-editclau
description: Atualizar o programa do EditClau deste PC pela versão do GitHub, pelo Claude e sem erro. Lê o que vem, confere o que mudou só aqui, junta os conflitos arquivo por arquivo, aplica pelo próprio Atualizar aplicativo, religa e confere. Use quando o editor pedir /atualizar-editclau, "atualiza o EditClau", "puxa a versão do GitHub/da empresa", ou quando o Atualizar aplicativo acusar conflito ou erro. Não use para publicar (é o /publicar-editclau).
---

# Atualizar o EditClau pelo Claude — ferramenta da equipe

Instalada e atualizada pelo servidor do EditClau (cópia de `EditClau/ferramentas/atualizar-editclau/`). Não edite aqui: edite no EditClau. Antes de mexer em código (juntar conflito), leia `EditClau/regras/codigo.md`.

A pasta do EditClau é a que o CLAUDE.md global cita (abaixo, `<EditClau>`). Responda em português do Brasil; avise na hora qualquer falha ou demora. **Acionar o comando já é o sim do editor para atualizar.** Ele não é sim para publicar nada nem para descartar mudança feita neste PC. `só revisar` → faz os passos 1 e 2 e para.

## 1. O que vem

- Servidor ligado? `GET http://localhost:4000/api/config/github?forcar=1` (se não responder, religue com `explorer.exe "<EditClau>\Religar EditClau.vbs"`, nunca por `wscript` direto). Anote `local.sha` (base), `sha` (nova), `novidades`, `ferramentas` que faltam.
- `atual: true` e nenhuma ferramenta faltando: diga que já está na versão mais nova e pare.
- Sessões do Claude trabalhando no EditClau (`mcp__ccd_session_mgmt__list_sessions`, `isRunning` com `cwd` no EditClau): pare e diga quais são.
- Render ou exportação rodando: o servidor recusa; avise.

## 2. Revisar antes de aplicar

O repositório é público (`repo` da resposta). Leia a diferença entre a base e a nova: com `.git`, `git fetch -q origin` e `git diff <base> <nova>`; sem `.git`, `https://api.github.com/repos/<repo>/compare/<base>...<nova>`. Confira: o que cada mudança faz, `.js` novo com chamada vetada pelo antivírus, e mudança pela metade. Problema sério: **não aplique**, explique e pergunte.

Veja também se há mudança feita neste PC e não publicada: arquivo do programa diferente da base (com `.git`: `git diff <base>`). Compare também as seções `## EditClau` do CLAUDE.md global com `modelos/claude-equipe.md` da base: o que só existe aqui seria trocado pela atualização; guarde e reponha depois.

## 3. Aplicar

`POST http://localhost:4000/api/config/github` com corpo `{}`. Acompanhe por `GET …/api/config/github?estado=1` até `pronto`, `reiniciando`, `erro` ou `confirmar`.

O que mudou **só aqui** o EditClau mantém sozinho (`resultado.mantidos`). O que saiu do GitHub é apagado daqui, com cópia em `backups/` (`resultado.removidos`).

**`confirmar` (conflito):** `resultado.conflitos` lista os arquivos mudados nos dois lados. **Nunca confirme sem juntar.** Para cada um:

1. Pegue a base e a nova: `https://raw.githubusercontent.com/<repo>/<sha>/<arquivo>` (salve na pasta temporária da sessão).
2. Copie o daqui para `<EditClau>/backups/atualizar-<data>/`.
3. Junte em três vias: `git merge-file <daqui> <base> <nova>` (iguale o fim de linha antes). Sem git, junte lendo as duas diferenças.
4. Onde as duas mudaram a mesma linha, mantenha as duas intenções; se forem incompatíveis, pergunte ao editor (o PC da empresa costuma ser o mais novo, mas confirme).
5. `node --check` nos `.js`; JSON válido nos `.json`; nenhum marcador `<<<<<<<` sobrando.

Depois: `POST` com `{"confirmar": true, "manter": ["arquivo juntado", …]}`. Só os arquivos em `manter` ficam com a versão daqui; qualquer outro conflito vira a versão do GitHub.

**`erro`:** leia a mensagem e o `editclau-erros.log`, corrija a causa e tente de novo. Se o próprio Atualizar estiver quebrado e houver `.git`, mostre o problema antes de usar o git direto.

## 4. Conferir

- O servidor religou sozinho: espere `http://localhost:4000/` responder 200 (até ~60 s).
- `GET /api/config/github?forcar=1` com `atual: true`.
- Com `.git`: `git status --short` mostra só o que ficou mantido ou juntado.
- Abra no navegador interno as telas que a atualização mexeu e leia o console (o erro de `sw.js` é conhecido). Não clique em nada que grava.

## 5. Relatório

Curto, em linguagem de editor: versão antes e depois; o que veio; o que daqui foi mantido ou juntado (e que **ainda precisa ser publicado**, pelo `/publicar-editclau`); ferramentas baixadas ou que falharam; o que não foi testado. Termine com pergunta só se faltar uma decisão do editor.
