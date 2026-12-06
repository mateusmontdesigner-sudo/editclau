---
name: publicar-editclau
description: Publicar o EditClau no GitHub, revisando antes. Revisar o programa do EditClau e publicar no GitHub em seguida, sem perguntar (acionar o comando já é o sim do editor; só não publica se a revisão achar bloqueio). Lê o que mudou desde a última publicação (de todas as sessões), confere se cada mudança está completa e registrada, roda as conferências do publicar (sintaxe, antivírus, dados pessoais, sessão mexendo), religa o servidor, abre as telas mexidas, publica e mostra o relatório. Use quando o editor pedir /publicar-editclau (antes /revisar-editclau), "publica o EditClau", "revisa o EditClau", "revisa e publica", "sobe para o GitHub", "confere antes de subir a atualização" ou parecido. Não use para revisar vídeo, arte ou projeto (isso é a revisão de notas, regras/revisao.md).
---

# Revisar e publicar o EditClau — ferramenta da equipe

Esta skill é instalada e atualizada pelo servidor do EditClau (cópia de `EditClau/ferramentas/publicar-editclau/`). Não edite aqui: edite no EditClau, que ele recopia ao ligar. Regras de código: `EditClau/regras/codigo.md` (leia antes, como em qualquer mexida no código).

O botão *Publicar* da Configuração só **empacota e envia**: ele roda o `publicar.js`, que confere sintaxe, antivírus, dados pessoais e sessão mexendo, junta **tudo** o que mudou na pasta (de todas as sessões) e manda. Esta skill faz a **revisão antes**: o que mudou faz sentido, está completo e funciona na tela. Ela publica pelo mesmo `publicar.js`. **Acionar o comando já é o sim do editor:** revise e publique em seguida, sem perguntar. Só não publique quando a revisão achar um **bloqueio** (abaixo).

Argumento opcional: `só revisar` → revisa, mostra o relatório e não publica.

**Bloqueio** (não publica; mostre o motivo e pergunte se quer que você resolva):
- sessão do Claude ainda trabalhando no EditClau;
- qualquer `✖` do `publicar.js` (sintaxe, antivírus, dado pessoal, conflito com outro PC);
- servidor que não liga ou tela mexida com erro novo no console;
- mudança pela metade (a tela chama o que não existe, função chamada sem definição);
- arquivo que não devia ir (teste, rascunho, dado do PC, algo pessoal), até o editor dizer o que fazer com ele.

O resto (fim de linha trocado, função sem uso, registro faltando, nota de estilo) **não** bloqueia: registro faltando você mesmo escreve em `regras/codigo.md` antes de publicar; o resto vai como ponto pequeno no relatório.

A pasta do EditClau é a que o CLAUDE.md global cita na seção "EditClau: regras da equipe" (abaixo, `<EditClau>`). Responda sempre em português do Brasil. Avise o editor na hora, numa linha, qualquer falha ou demora.

## 0. Pode publicar daqui?

- Sem `<EditClau>/.git`: este PC não está ligado ao GitHub. Revise mesmo assim, mas no fim diga que publicar precisa de *Configuração → Ligar ao GitHub* (ou `node publicar.js --ligar dono/nome`).
- Sessões ainda trabalhando: carregue `mcp__ccd_session_mgmt__list_sessions` (ToolSearch) e veja as com `isRunning: true` e `cwd` no EditClau ou na pasta de trabalho do editor. Se houver, **pare** e diga quais são: publicar agora levaria o trabalho delas pela metade. Sem a ferramenta, o passo 3 (`publicar.js --teste`) faz a mesma conferência pelos registros das sessões.

## 1. O que vai subir

```bash
cd "<EditClau>" && git fetch -q origin && git status -sb | head -1 && git status --short
git diff --stat -w --ignore-cr-at-eol HEAD
git ls-files --others --exclude-standard
```

- **Fim de linha:** um arquivo com milhares de linhas mudadas e poucas com `-w --ignore-cr-at-eol` é só troca de CRLF↔LF (conte com `tr -cd '\r' | wc -c` no antes e no agora). Diga isso no relatório; não é problema.
- **Outro PC publicou** (`git status -sb` mostra `behind`): o `publicar.js` traz sozinho o que só o outro PC mexeu. Se os dois mexeram no mesmo arquivo, ele para e diz quais; junte as duas versões (`git show origin/main:<arquivo>`) antes de seguir.
- **Arquivo que não devia ir:** rascunho, teste (`zz-*`, `teste-*`), saída de script, `.bak`, dado de um PC (vai no `LOCAIS` do `server.js` e no `.gitignore`), algo pessoal do editor (vai no "Meu perfil", nunca no programa). Liste e pergunte antes de apagar.

## 2. Ler cada mudança

Leia a diferença de verdade de cada arquivo (`git diff -w --ignore-cr-at-eol HEAD -- <arquivo>`) e o começo de cada arquivo novo. Agrupe por **mudança** (uma função nova costuma tocar servidor + tela + regra), não por arquivo. Para cada uma, confira:

- **Completa:** o que a tela chama existe no servidor (rota, campo) e vice-versa; função chamada está definida (`grep` da definição); nada ficou pela metade (`TODO`, código comentado, função que perdeu o último uso; diga se é de propósito pelo registro).
- **Registrada:** entrada datada em `regras/codigo.md`; regra nova em `regras/` com linha na tabela do CLAUDE.md (o `modelos/claude-equipe.md` é gerado dele pelo publicar); ferramenta nova em `ferramentas.json` se precisa baixar algo.
- **Regras da equipe:** os `.js` não chamam `powershell`, `pwsh`, `rundll32`, `mshta`, `cscript`/`wscript`, `reg.exe`, `regsvr32`, `certutil`, `bitsadmin` (as exceções já testadas estão em `regras/codigo.md`); programa × perfil separados (nada de editor, cliente, marca ou caminho de um PC); nada que mexa na cor da filmagem ou ponha algo por cima da gravação fora do efeito pedido.
- **Coerência entre sessões:** duas sessões mexendo no mesmo arquivo podem ter desfeito uma à outra. Confira que o que cada registro do `codigo.md` descreve está mesmo no código.

## 3. Conferências automáticas

```bash
cd "<EditClau>" && node publicar.js --teste
```

Gera os modelos e confere, sem mexer no git: dados pessoais (nome do editor, usuário do Windows, marcas, e-mails), sintaxe de todo `.js` que muda, linhas novas que chamam programa vigiado pelo antivírus e sessão do Claude mexendo nos últimos 3 min (fora esta). Qualquer `✖` é bloqueio: mostre ao editor e não publique.

Confira também o que o `--teste` não cobre: `bash -n` nos `.sh` que mudam e JSON válido nos `.json` que mudam (`node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" <arquivo>`).

## 4. Funciona de verdade

1. Religue o servidor para carregar o código novo e confira que respondeu:
   ```bash
   wscript "<EditClau>/Parar EditClau.vbs" /silencioso
   explorer.exe "<EditClau>\Religar EditClau.vbs"   # caminho todo com \ ; sempre pelo explorer (por fora do app)
   ```
   Espere `http://localhost:4000/` responder 200 (até ~30 s). Se não responder, leia `editclau-erros.log` e pare: é bloqueio.
2. Chame as rotas `GET` que mudaram e veja que respondem 200 com os campos novos. Nunca chame rota que grava, apaga, aprova, exporta, renderiza ou gasta crédito.
3. Abra no navegador interno (`mcp__Claude_Browser__*`, só localhost) cada tela mexida e leia `read_console_messages` com `onlyErrors`. O erro "An unknown error occurred when fetching the script" é o registro do modo aplicativo (`sw.js`) no navegador interno: ignore se o `/sw.js` responde 200. Só olhe e navegue: não clique em nada que grava (Aprovar, Excluir, Exportar, Enviar, Começar projeto).
4. O que não der para abrir sem criar ou mudar dado (ex.: uma etapa da Montagem de projeto novo), confira pelo código e diga no relatório que não foi testado na tela.

## 5. Publicar (sem perguntar, se não houve bloqueio)

```bash
cd "<EditClau>" && node publicar.js "<título curto do que muda>

- <mudança 1, em uma linha, do ponto de vista do editor>
- <mudança 2>"
```

- A primeira linha da mensagem é o que a equipe vê no *Atualizar aplicativo*: escreva o que muda para quem usa, não o nome dos arquivos.
- `Nada novo para enviar`: alguém já publicou (o botão ou outra sessão). Veja com `git log -3` o que foi e confira que é a versão final dos arquivos (`git show HEAD:<arquivo>`).
- `✖`: mostre a mensagem e siga o que ela diz (o índice do git volta sozinho; nada foi enviado).
- Depois de enviar, confira que o GitHub está igual a este PC: `git fetch -q origin && git status -sb` sem `ahead`/`behind`, `git status --short` vazio, e `GET http://localhost:4000/api/config/github?forcar=1` com `atual: true`.

## 6. Relatório (depois de publicar)

Mostre ao editor, curto e em linguagem de quem edita vídeo:

- **Publicado:** o código da versão e a descrição que a equipe vai ver; ou, com bloqueio, **não publicado** e o motivo.
- **O que subiu** (ou iria subir): cada mudança numa linha (o que o editor ganha), com os arquivos.
- **O que conferi:** passos 1 a 4, com o resultado de cada um.
- **O que não testei** e por quê.
- **Pontos pequenos** que não impedem publicar (fim de linha, função sem uso, nota de estilo).
- **O que os outros PCs recebem** no próximo *Atualizar aplicativo* (avise se algum item do `ferramentas.json` vai baixar algo grande).

Com bloqueio, termine perguntando se quer que você resolva. Publicado (ou `só revisar`), termine sem pergunta.
