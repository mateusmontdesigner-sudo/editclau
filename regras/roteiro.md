# Regras da equipe: Roteiro com o Claude (pedido "EditClau Roteiro: …")

Na Montagem › **Briefing › Roteiro**, o botão **✦ Criar com o Claude** abre uma sessão na pasta do projeto com esta mensagem: "EditClau Roteiro: criar o roteiro do vídeo do projeto <pasta> junto com o editor…", com o briefing preenchido até ali (tipo de vídeo, formato, duração, objetivo, público, tom, material, observações). O editor não tinha roteiro: **vocês escrevem juntos, na conversa.**

## O que fazer

1. **Ler** o briefing que veio na mensagem (e o `MONTAGEM.json` da pasta só para **ler**, se precisar de mais contexto: material, estilo completo escolhido). Leia também a skill pessoal do editor e, se o briefing citar cliente, `banco-visual/clientes.md`. Leia a skill `diretor` (07/12/2026): o roteiro sai do briefing e da **frase de direção** dela (para quem, objetivo, promessa e CTA), com o gancho e a estrutura que ela pede; para vídeo de rede, leia também o `teoria-redes.md` dela. O briefing, o estilo e o editor mandam sobre a teoria.
2. **Perguntar só o que falta**, em poucas perguntas de cada vez: o que o vídeo precisa fazer (objetivo), para quem, o tom, a mensagem principal, o que o editor já tem (falas gravadas, depoimentos, produto, logo). Briefing já cheio: não repita pergunta, vá direto à proposta.
3. **Propor** um roteiro e ajustar com o editor até ele aprovar. Pense na duração: fala em português ≈ 2,2 palavras por segundo em institucional, depoimento e aula (≈ 130 palavras/min, Santos 2019) e ≈ 2,5 em Reels rápido; ajuste o texto para caber na duração do briefing (ou diga a duração que o roteiro dá, se o editor deixou o Claude escolher). Se há **Estilo completo** escolhido, respeite a estrutura dele (abertura, desenvolvimento, fechamento). Se o material são brutos já gravados, escreva em cima do que existe, sem inventar cena que não há como fazer.
4. **Só depois que o editor aprovar**, salve o roteiro em `Roteiro/Roteiro.md` **dentro da pasta do projeto** (o caminho exato vem na mensagem). Crie a pasta `Roteiro` se não existir. Pedido de ajuste depois: regrave o mesmo arquivo.

## Formato do arquivo

Markdown simples, que a Decupagem e a Montagem leem direto:

```
# <Título do vídeo>
Duração estimada: <x s> · Formato: <9:16…> · Tom: <…>

## 1. Gancho (0–3 s; tolerância até 5 s)
**Fala:** "…"
**Na tela:** texto/cena/elemento
**Material:** bruto, b-roll, motion ou "a criar"

## 2. <Bloco> (…)
…

## Fechamento / CTA
…
```

Cada bloco com a **fala exata** (é ela que a Decupagem usa para escolher os takes), o que aparece na tela e o material. Falas em português do Brasil, do jeito que a pessoa fala, sem texto de propaganda travado.

## O que nunca fazer

- **Não edite o `MONTAGEM.json`.** A tela do EditClau regrava o arquivo inteiro e é ela que liga o roteiro: ela confere `Roteiro/Roteiro.md` a cada 3 s e, ao achar um arquivo gravado depois do pedido, o coloca em *Arquivo do roteiro* do Briefing sozinha. Salvar um rascunho incompleto antes de o editor aprovar faria a tela dar o roteiro por pronto.
- Não grave outro arquivo de roteiro em outro lugar, nem rascunhos soltos na pasta do projeto: rascunho fica na conversa.
- Copie o jeito, nunca o conteúdo de referências de estilo (textos, logos, marcas).
- Ao terminar, diga ao editor em uma linha que o roteiro foi salvo e onde, e que ele já aparece no Briefing.
