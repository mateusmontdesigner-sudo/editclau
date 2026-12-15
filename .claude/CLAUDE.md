# EditClau — contexto técnico para o Claude

> Este arquivo é lido automaticamente em qualquer sessão aberta nesta pasta.
> As **regras de fluxo** (prévia, cor, corte de fala, exportação, antivírus) estão no CLAUDE.md global do usuário.
> Aqui fica só o mapa técnico do projeto.

> **Trabalho em andamento: chat do Claude dentro do EditClau.** Antes de mexer no chat (`chat.js`, `public/chat.js`, `public/chat.css`, rotas `/api/chat/*`), leia `CONTINUAR-CHAT.md` na raiz: ele diz o que já está pronto, o que falta testar e os próximos passos. Quando o chat for concluído e aprovado, siga a seção "Como encerrar" dele: apagar o arquivo, este parágrafo e qualquer resto no instalador.

---

## O que é o EditClau

Servidor Node.js local (porta 4000) + SPA em `public/` para revisar vídeos frame a frame. Projetos são pastas HyperFrames (`index.html` com `data-composition-id`); o Remotion saiu do fluxo em 08/11/2026. O servidor roda escondido (sem janela) pelo `EditClau.vbs`; para reiniciá-lo use `Parar EditClau.vbs` + `explorer.exe "<EditClau>\Religar EditClau.vbs"` (por fora do app do Claude) — nunca abra `node server.js` numa janela.

---

## Arquivos principais

| Arquivo | Função |
|---|---|
| `server.js` | Servidor HTTP (sem Express); toda a lógica de rotas, render, sessões do Claude, exportação |
| `public/app.js` | SPA: tela Projetos, tela Revisão, timeline, player |
| `public/app.css` | Estilos; variáveis CSS: `--c1` (roxo), `--bg`, `--fg`, `--borda`, etc. |
| `public/ajuda.js` | Overlay de ajuda com tabela de atalhos |
| `exportar.js` | Exporta faixas separadas (Premiere/CapCut); lê `data-faixa` no HTML |
| `previa.js` | Renderiza prévia e substitui `renders/editclau/previa.mp4` |
| `storyboard.js` | Gera o storyboard (PNGs leves, 1 fps) em `storyboard/sN/` — obrigatório antes do render em HF |
| `quadros.js` | Extrai quadros para comparação antes/depois de uma nota (o "depois" termina rodando o `limpeza.js`) |
| `limpeza.js` | Gravação limpa: acusa grão, vinheta, véu, blend, HUD, `data-color-grading` e shaders por cima da filmagem fora do trecho do efeito (análise do código, sem render; sai 1 se houver problema; `--json`) |
| `instalador/` | Kit de instalação: `Instalar EditClau.cmd` (Node/FFmpeg pelo winget, cópia, npm, atalhos), `instalar.js`, `atalhos.vbs`; o .zip sai em Configuração → Gerar instalador e a abertura segue no assistente `public/bemvindo.js` (`#/bem-vindo`) |
| `qualidade.js` | Qualidade medida (`editor-base/qualidade.md`): tempo/linhas/caracteres por segundo dos blocos de texto, margens e áreas seguras com a composição rodando (sem render), contraste e texto vazando pelo `hyperframes check`, áudio da prévia, tela preta e imagem parada na prévia e gravação limpa (`--rapido` pula o contraste; `--json`; sai 1 se houver erro). |
| `github.js` / `publicar.js` | Atualizar pelo GitHub (baixa o zip do commit mais novo; o servidor aplica em *Configuração → Atualizar aplicativo*) e publicar o programa limpo no GitHub (`node publicar.js "o que mudou"`, confere nomes, marcas e e-mails antes do push) |
| `audiocheck.js` | Mede áudio da prévia (LUFS, pico, silêncios) → `renders/editclau/audio.json` |
| `faixas.js` / `faixas-core.js` | Lê o HTML do projeto e mapeia faixas para a timeline |
| `editclau.config.json` | Configuração local: `roots` (pastas monitoradas), `port`, `editor`, `banco`, `avulsos`, `repositorio` (GitHub de onde se atualiza) |
| `pessoal/` | Extensões pessoais do editor deste PC (ex.: avisar um app dele quando um render começa/termina); carregadas pelo `server.js` ao ligar. Fora do GitHub; vão só no "Meu perfil" |
| `receitas.json` | Receitas de montagem pré-definidas |

---

## IDs de projeto

```js
const idOf  = (p) => Buffer.from(p).toString("base64url");  // caminho → id
const pathOf = (id) => Buffer.from(id, "base64url").toString("utf8");  // id → caminho
```

Todas as rotas `/api/projects/:id/…` recebem o `id` em base64url do caminho absoluto da pasta.

---

## Rotas da API (`server.js`)

### Projetos
| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/projects` | Lista todos os projetos (scanProjects) |
| POST | `/api/projects/novo` | Cria esqueleto de projeto (nome, grupo, formato) |
| GET | `/api/projects/:id` | Info do projeto (tipo, vídeos, rodadas, aprovação) |
| GET | `/api/projects/:id/review` | Lê `REVISAO.json` |
| PUT | `/api/projects/:id/review` | Grava `REVISAO.json` (trava otimista por `atualizado`) |
| POST | `/api/projects/:id/render` | Inicia render da prévia (HyperFrames) — bloqueado em HF se o storyboard não estiver aprovado (409 com `precisaStoryboard`) |
| GET | `/api/projects/:id/storyboard` | Lê `STORYBOARD.json` + mtime do `index.html` (só HyperFrames) |
| POST | `/api/projects/:id/storyboard` | Gera uma rodada nova (`sN`) de PNGs leves (1 fps, draft) em `storyboard/sN/` |
| PUT | `/api/projects/:id/storyboard` | Grava `STORYBOARD.json` (trava otimista por `atualizado`) |
| POST | `/api/projects/:id/exportar` | Exporta faixas separadas para Premiere/CapCut |
| GET | `/api/projects/:id/job` | Estado do job em andamento (render/exportar) |
| GET | `/api/projects/:id/faixas` | Faixas do projeto para a timeline |
| GET | `/api/projects/:id/waveform` | Picos de áudio de um arquivo |
| GET | `/api/projects/:id/videoinfo` | ffprobe de um arquivo |
| POST | `/api/projects/:id/studio` | Abre o HyperFrames preview |
| POST | `/api/projects/:id/claude` | Abre sessão do Claude nesta pasta |
| GET | `/api/projects/:id/sessions` | Sessões do Claude ligadas ao projeto |
| GET | `/api/projects/:id/claude-ativo` | Se o Claude está editando agora (< 90 s) |
| POST | `/api/projects/:id/ocultar` | Tira o card da lista |
| POST | `/api/projects/:id/lixeira` | Move projeto para `.lixeira-editclau` |

### EditClau Design (aba 🎨 Design)
Projetos de arte (carrossel, post, capa). Projeto = pasta com `BOARD.json`; raízes próprias em `CONFIG.rootsDesign`
(separadas das de vídeo). Rotas isoladas em `/api/design/*` — nenhuma rota de vídeo lê um projeto Design.

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/design/projects` | Lista os projetos de design |
| POST | `/api/design/novo` | Cria pasta + `BOARD.json` com o esquema base |
| POST | `/api/design/importar` | Pasta do picker vira projeto (`inspecionar: true` só consulta) |
| GET/PUT | `/api/design/projects/:id/board` | Lê/grava `BOARD.json` (trava otimista por `atualizado`) |
| POST | `/api/design/projects/:id/refs` | Sobe imagem (base64) para `referencias/<no>/`; `unico: true` troca a imagem do nó |
| DELETE | `/api/design/projects/:id/refs` | Remove a imagem do nó (`?no=&f=`) |
| POST | `/api/design/projects/:id/marcacoes` | Grava as imagens com o rabisco queimado em `referencias/marcacoes/` |
| POST | `/api/design/projects/:id/gerar` | Monta `pedido` no `BOARD.json` e abre o Claude (body `{no}`) — nó `saida`/`saidaUnica`, arte em SVG (`design/arte.js`) |
| POST | `/api/design/projects/:id/gerar-ia` | Monta `pedidoIA` no `BOARD.json` e abre o Claude — nó `ia`/`personagem`, imagem pelo Magnific (`regras/ia.md`) |
| POST | `/api/design/projects/:id/gerar-video` | Monta `pedidoVideo` no `BOARD.json` e abre o Claude — nó `video`, clipe pelo Magnific/Seedance (`regras/ia-video.md`) |
| GET | `/api/design/projects/:id/saida?no=` | PNGs já prontos na pasta do nó `saida`/`saidaUnica` (polling preenche os slots). As variações de `ia`/`personagem`/`video` NÃO passam por aqui: o Claude grava direto em `n.resultados` no `BOARD.json` e o cliente só compara o board (sem varrer pasta) |
| GET | `/api/design/projects/:id/media?f=` | Serve um arquivo da pasta do projeto |
| GET/POST/DELETE | `/api/design/pastas` | Raízes de design (`CONFIG.rootsDesign`) |

**Tipos de nó** (`board.nos[].tipo`): `referencia` (1 imagem), `texto` (HTML rico), `nota` (lembrete solto, sem
soquetes, com cor no texto), `ia`/`personagem` (prompt + galeria de variações por IA, pelo Magnific — `resultados`/`escolhida`,
ver `regras/ia.md`), `video` (igual a `ia`, mas gera 1 clipe por pedido com Seedance/Magnific — ver `regras/ia-video.md`),
`saidaUnica` (1 imagem composta em SVG) e `saida` (N slots — cada slot é uma saída individual com entrada e saída
próprias, para carrossel/sequência).

**Ligações**: `{de, para}`, onde o alvo é `"<noId>"` ou `"<noId>#<slotId>"`. Ao gerar, o servidor caminha o grafo
para trás a partir do nó pedido (e de cada slot dele) e junta só o que o alimenta — nós soltos não entram.

**Estrutura da pasta**
```
<projeto>/
  BOARD.json           ← nós, ligações, posições, rabiscos e os pedidos em andamento (pedido/pedidoIA/pedidoVideo)
  referencias/
    <noId>/            ← imagem de cada nó de referência
    marcacoes/         ← cópia com o rabisco do editor queimado (vai junto no pedido)
  slides/<noId>/       ← HTMLs que o Claude escreve (1.html, 2.html…) — nó saida/saidaUnica
  renders/editclau/
    <noId>/            ← PNGs gerados (1.png, 2.png…) — uma pasta por nó saida/saidaUnica
  assets/ia/<noId>/    ← variações de imagem por IA (nó ia/personagem) — ver regras/ia.md
  assets/video/<noId>/ ← clipes de vídeo por IA (nó video) — ver regras/ia-video.md
```

### Ao mexer no EditClau: atualize também a Guia e ajuda

Toda mudança que aparece na aba **Guia e ajuda** (tela nova, botão, fluxo, skill, regra ou ferramenta) atualiza a Guia na mesma mexida, sem o editor pedir:
`public/ajuda.js` (guia em texto), `public/tutoriais.js` (tutoriais passo a passo, com a `cena()` se a tela mudou muito) e
`PASSOS` em `painelSkills()` no `public/app.js` (*Como funciona*: skill, papel ou ferramenta nova ganha cartão no passo certo).
Nada da Guia afetado: diga isso na resposta.

### Ao terminar uma mexida no código: anote o que mudou

O painel **Atualizações** (botão ao lado do título na aba Início) mostra as mudanças feitas neste PC agrupadas em
sessões — arquivos salvos com menos de 40 min entre um e outro contam como uma só. Sem anotação, a descrição é
deduzida dos caminhos ("Mexida em interface, servidor"), o que diz pouco ao editor.

**Então, ao fechar um trabalho no código do EditClau, registre o que fez:**

```bash
curl -s -X POST http://localhost:4000/api/config/anotar -H "Content-Type: application/json" ^
  -d "{\"texto\":\"resumo numa frase\",\"itens\":[\"mudança 1\",\"mudança 2\"]}"
```

`texto` é o resumo em uma frase; `itens` são as mudanças, em linguagem de editor (o que ele vê na tela), não de
programador. As notas ficam em `atualizacoes-locais.json`, que é local (não viaja no pacote de exportação).

### Sessões do Claude
| Método | Rota | O que faz |
|---|---|---|
| POST | `/api/claude-ativos` | Body `{ids}`: devolve `{id: título}` dos projetos onde o Claude está ativo agora |
| GET | `/api/config/atualizacoes` | Histórico importado + mudanças locais agrupadas em sessões, com descrição |
| POST | `/api/config/anotar` | Body `{texto, itens}`: registra o que mudou na mexida atual |

### Configuração / importação
| Método | Rota |
|---|---|
| GET | `/api/config/exportar?escopo=perfil` (o `equipe` antigo hoje é o programa limpo do instalador) |
| GET/POST | `/api/config/editor` |
| POST | `/api/config/importar` |
| GET | `/api/navegar?dir=&tipo=video|zip|pasta` |
| GET/POST | `/api/lixeira` / `/api/lixeira/restaurar` |

---

## Funções-chave em `server.js`

```js
detectType(dir)          // → "hyperframes" | "video" | "montagem" | null
projectInfo(dir, type)   // info completa (rodadas, vídeos, aprovação, estado)
claudeAtivo(dir, base)   // → { ativo: bool, ha: ms, titulo: string|null }
claudeSessions(leve)     // lê ~/.claude/projects/**/*.jsonl (leve=true: incremental)
sessionsFor(dir, leve, base)  // sessões associadas à pasta (score ≥ 1000 = cwd exato)
scanProjects(force)      // varre as roots e avulsos, retorna lista com cache de 30 s
runJob(id, kind, cwd, args, cb)  // spawn com log, estado e callback ao terminar
trocarPrevia(dir)        // move PREVIA_TMP → renders/editclau/previa.mp4
readReview(dir)          // lê REVISAO.json; null se não existir
reiniciarServidor()      // mata o próprio processo; o EditClau.vbs sobe um novo em ~2 s
```

---

## Estrutura de um projeto HyperFrames

```
<projeto>/
  index.html           ← composição (data-composition-id obrigatório)
  assets/
    cortes/            ← vídeos originais (sem conversão)
    previa/            ← cópias leves para a prévia rápida (mesmo nome)
    audio/             ← trilha, SFX normalizados
  revisao-midia/       ← capturas e mídias das notas de revisão
  storyboard/          ← PNGs do esboço aprovado antes do render (1 fps, draft)
    s1/
      0001.png
      0002.png
      ...
  renders/
    editclau/
      previa.mp4       ← prévia atual (única; não crie outros arquivos aqui)
      audio.json       ← medição de áudio da prévia
  REVISAO.json         ← rodadas de revisão
  STORYBOARD.json      ← rodadas do storyboard (obrigatório em HF antes de renderizar)
  MONTAGEM.json        ← instruções de montagem (opcional)
```

### `STORYBOARD.json` — estrutura

Esboço aprovado antes de liberar o render em HyperFrames. 1 PNG por segundo em `storyboard/sN/`.

```jsonc
{
  "fps": 1,
  "atualizado": "ISO",
  "projeto": "/caminho/absoluto",
  "rodadas": [
    {
      "id": "s1",
      "status": "pendente" | "aprovada",
      "criada": "ISO",
      "aprovada": true,          // só quando todos os quadros são "ok"
      "aprovadaEm": "ISO",
      "htmlMtime": 1234567890,   // mtime do index.html no momento da aprovação; se mudar, OK expira
      "quadros": [
        { "id": "q001", "arquivo": "storyboard/s1/0001.png", "tempo": 0, "status": "pendente" | "ok" | "refazer", "nota": "...", "rabisco": [[[0.1,0.2],[0.3,0.4]], ...] }
      ]
    }
  ]
}
```

Regra: o render só libera quando a rodada mais recente tem `aprovada: true` **e** `htmlMtime` igual ao mtime atual do `index.html`. Se o HTML mudar depois, o OK expira. Rodada com algum `"refazer"` → `aprovada: false`, o Claude lê as notas e ajusta antes de gerar `s2`.

### `REVISAO.json` — estrutura

```jsonc
{
  "fps": 30,
  "atualizado": "ISO",   // carimbo de tempo; PUT verifica trava otimista
  "projeto": "/caminho/absoluto",
  "rodadas": [
    {
      "id": "r1",
      "status": "pendente" | "aplicada",
      "criada": "ISO",
      "notas": [
        {
          "id": "n1",
          "status": "pendente" | "feito",
          "resposta": "...",
          "tempo": 2.5,           // segundos no vídeo
          "marcacao": { "arquivo": "revisao-midia/rabisco.jpg" },  // opcional
          "texto": "descrição da nota"
        }
      ]
    }
  ],
  "aprovacao": {           // preenchido quando o editor aprova
    "status": "aprovada",
    "em": "ISO",
    "video": "renders/editclau/previa.mp4",
    "mtime": 1234567890,
    "exportado": { "em": "ISO", "arquivo": "/caminho/Entrega/video.mp4" }  // após exportar
  }
}
```

---

## `public/app.js` — funções principais da timeline

```js
setZoom(z, ancoraX)         // zoom horizontal (1–16); atualiza --tlz e #s-zoom
mudarAltura(dir, fator, valor) // escala das faixas (0.8–4.5); atualiza #s-alt
drawFaixas()                // redesenha faixas a partir de escalaFaixas / altFaixas
ehPinca(e)                  // detecta pinça do touchpad (ctrlKey + delta fracionado)
```

### Controles da timeline (barra superior)
- `#s-zoom` (range 0–1000) — zoom em escala log (0=1×, 1000=16×); dois cliques → zoom 1
- `#s-alt` (range 0–1000) — altura das faixas em escala log (0=0.8, 1000=4.5); dois cliques → 0.8

### Atalhos da timeline
| Gesto | Efeito |
|---|---|
| Roda | desliza para os lados (zoom > 1) ou sobe/desce nas faixas |
| Alt + roda | zoom centrado no mouse |
| Shift + roda | altura das faixas |
| Pinça (touchpad) | zoom centrado no mouse |
| Ctrl + roda | nada (bloqueado para não conflitar com zoom da página) |

---

## Detecção de sessão ativa do Claude

`claudeAtivo(dir)` lê os `.jsonl` em `~/.claude/projects/` (incrementalmente), pontua cada sessão pelo `cwd` e marca como ativa se `updated` foi há menos de 90 s.

Na tela Projetos: `verClaude()` roda a cada 6 s, chama `POST /api/claude-ativos` com todos os ids e alterna a classe `claude-on` nos cards (borda roxa pulsando).

Na tela Revisão: `acompanharClaude()` roda a cada 5 s e alterna `.rv-head.claude-on` (borda pulsando no topo).

---

## Antivírus (Kaspersky — regra da equipe)

Os `.js` do EditClau **não podem chamar**: `powershell`, `pwsh`, `rundll32`, `mshta`, `cscript`/`wscript`, `reg.exe`, `regsvr32`, `certutil`, `bitsadmin`.

Liberados: `cmd.exe` com `npx`/`ffmpeg`/`ffprobe`, `%SystemRoot%\System32\tar.exe`, `explorer.exe`, `claude-desktop.exe`.

Para abrir pasta/arquivo na interface: use `escolherCaminho()` no `app.js` → `/api/navegar`. Para a lixeira: `paraLixeira()`.

---

## Comandos frequentes

`<EditClau>` é a pasta onde o EditClau está instalado neste PC (a que tem o `server.js`).

```bash
# Gerar o storyboard (obrigatório em HF antes do render)
node "<EditClau>/storyboard.js" "<pasta do projeto>"

# Publicar prévia de um projeto (só funciona com storyboard aprovado em HF)
node "<EditClau>/previa.js" "<pasta do projeto>"

# Ver quadros antes/depois de uma rodada
node "<EditClau>/quadros.js" "<pasta>" antes r1
node "<EditClau>/quadros.js" "<pasta>" depois r1

# Conferir se a gravação sai limpa (nada por cima da filmagem fora do trecho do efeito)
node "<EditClau>/limpeza.js" "<pasta>"

# Medir a qualidade (completa antes de entregar; o quadros.js … depois roda a --rapido)
node "<EditClau>/qualidade.js" "<pasta>"

# Checar áudio da prévia
node "<EditClau>/audiocheck.js" "<pasta>"

# Exportar faixas (Premiere)
node "<EditClau>/exportar.js" "<pasta>" premiere
```
