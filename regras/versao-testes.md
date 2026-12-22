# Versão de testes do EditClau

O EditClau tem duas versões no mesmo repositório do GitHub (22/12/2026):

| | Oficial | Testes |
|---|---|---|
| Ramo | `main` | `testes` |
| Porta | 4000 | 4001 |
| Quem recebe | todos os PCs, pelo *Atualizar aplicativo* | só o PC que tem a pasta de testes |

- **O que liga o modo testes:** `"testes": true` e `"port": 4001` no `editclau.config.json` da pasta de testes (arquivo de cada PC, não vai para o GitHub). Sem isso, o mesmo código é o oficial, igual a sempre.
- **Perfil próprio:** regras, skills, banco visual e projetos da versão de testes são cópias em `perfil-testes/` (fora do GitHub). O servidor de testes não grava em `~/.claude`, não mexe em atalhos, na janela nem no painel do Premiere e não desinstala nada.
- **O que é compartilhado:** as ferramentas de `%LOCALAPPDATA%\EditClau\ferramentas` (FFmpeg, Python, EffectCraft…) e a pasta de sessões do Claude, que o servidor só lê.
- **Regras certas na sessão:** o Claude sempre lê o `~/.claude/CLAUDE.md` do PC, que aponta para a pasta oficial. Por isso, no modo testes, o pedido e o `CLAUDE.md` do projeto mandam seguir o `MANUAL.md` da pasta de testes (`regras/manual.md`). Sessão aberta direto no programa, sem projeto: diga nela que o trabalho é na pasta de testes.
- **Trava ao publicar:** o `publicar.js` só envia a versão de testes para `testes` e a oficial para `main`, e para se a pasta estiver no ramo errado.
- **Levar para o oficial:** só com o "sim" do editor, depois de testado: junte `testes` em `main` na pasta oficial e publique com `/publicar-editclau`.
- **Quem mexe no programa:** a manutenção, os testes e a publicação do oficial são sempre do Claude. Outra IA de código trabalha nos projetos de vídeo, nunca no programa oficial.
- **Copiar um projeto para testar:** copie a pasta para `perfil-testes/Projetos/` e troque nos `.json` dela (`REVISAO.json`, `MONTAGEM.json`) o caminho do original pelo da cópia, e tire `exportacao`/`aprovacao`: esses arquivos guardam a pasta completa, e sem a troca a IA editaria o projeto original.
