# Outras IAs no EditClau: onde a integração parou

Resumo para continuar o trabalho em outro PC (22/12/2026). Vale só na versão de testes; no oficial, só o Claude mexe.

## As etapas

1. **Versão de testes separada:** feita (`versao-testes.md`).
2. **Diário de bordo:** feito (`diario.md`).
3. **Manual único:** feito (`manual.md`).
4. **Um motor por vez:** em andamento, só o Codex foi testado. Falta abrir a IA pelo EditClau com o pedido pronto e a ficha do que cada uma sabe fazer.

## O que o teste do Codex mostrou

Codex CLI 0.179.0, conta ChatGPT gratuita, Windows sem administrador. Pedido: "EditClau: aplique a rodada r2 do REVISAO.json deste projeto.", com uma nota de uma linha só.

```
codex exec --json --skip-git-repo-check -s workspace-write -c 'windows.sandbox="mxc"' "<pedido>" < /dev/null
```

- **Resultado:** 8 rodadas; em 2 a mudança saiu certa. Em nenhuma a nota foi respondida no `REVISAO.json`. **Não está pronto para projeto de verdade.**
- **Na caixa isolada dele:** lê o manual, grava no projeto, não grava no programa e não tem rede nem localhost. O navegador do HyperFrames não abre lá: `quadros.js` e `qualidade.js` avisam e saem na hora.
- **Leitura curta:** ele escolhe quanto ler de cada comando. Numa rodada pediu os cinco guias juntos e viu 200 de 35 mil tokens; desistiu dizendo não ter acesso, sem ter tentado gravar. Por isso o `diario.js abrir` agora mostra um passo a passo curto.
- **Depois do passo a passo (3 rodadas):** uma leu tudo e parou sem editar; uma editou certo, mas não respondeu a nota nem fechou o diário; uma parou porque os quadros do "antes" não abriram.

## Próximos passos

1. O aviso do `quadros.js antes` deve dizer com clareza que o "antes" é dispensado na caixa isolada e que é para seguir com a mudança.
2. Encurtar o que a IA precisa ler numa nota simples (manual e skills somam cerca de 35 mil tokens).
3. Repetir pelo menos 3 rodadas e só aceitar o motor quando todas mudarem só o pedido, responderem a nota e fecharem o diário.
4. Conferir se o plano gratuito usa o conteúdo para treino **antes** de abrir projeto de cliente.
5. Quem confere os quadros é o editor ou o Claude. Não afrouxar a proteção da IA para isso.
6. Candidato seguinte: Copilot CLI (tem plano gratuito e lê o `AGENTS.md`).
