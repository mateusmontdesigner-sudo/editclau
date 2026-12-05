// Faixa de consumo do Claude (EditClau): acima do chat, o nome da sessão, o contexto e o limite de uso.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

const nome = atom({ plugin: 'session-sidebar', key: 'nome' } as const, '', { shape: 'nome-1' })
const limites = atom({ plugin: 'session-sidebar', key: 'limites' } as const, [], { shape: 'limites-1' })
const contexto = atom({ plugin: 'session-sidebar', key: 'contexto' } as const, 0, { shape: 'contexto-1' })

// O título fica no histórico da sessão (custom-title do app; ai-title quando é automático)
const LER_NOME =
  "const fs=require('fs');let c='',a='';for(const l of fs.readFileSync(process.argv[1],'utf8').split(String.fromCharCode(10))){" +
  "if(!/^.\"type\":\"(custom|ai)-title\"/.test(l))continue;try{const j=JSON.parse(l);c=j.customTitle||c;a=j.aiTitle||a}catch{}}" +
  'process.stdout.write(c||a)'

const label: Record<string, string> = { five_hour: '5h', seven_day: '7d' }
const cor = (pct: number) => (pct >= 85 ? '#e5484d' : pct >= 60 ? '#ff9f1c' : '#00b8a6')

async function lerNome($: EngineInterface) {
  try {
    const { transcriptPath } = await $.session.info()
    const r = await $.process.run(['node', '-e', LER_NOME, transcriptPath], { timeoutMs: 10000 })
    const titulo = r.stdout.trim()
    if (titulo) await update($, nome, () => titulo)
  } catch {
    // sem título ainda: a faixa mostra o nome da pasta
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    void lerNome($)
    $.clock.every(60000, () => void lerNome($))
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) void lerNome($)
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await update($, limites, () =>
      e.rateLimits.map(r => ({ kind: r.kind, percentUsed: r.percentUsed })),
    )
    await update($, contexto, () => e.context.percent ?? 0)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const lista = await read($, limites)
    const ctx = await read($, contexto)
    const cwd = await $.session.cwd()
    const titulo = (await read($, nome)) || cwd.split(/[\\/]/).filter(Boolean).pop() || ''
    return (
      <Box flexDirection="row">
        <Text bold color="#12b9f2">{titulo}</Text>
        <Text color={cor(ctx)}>{'  │  '}Contexto {Math.round(ctx)}%</Text>
        {lista.map(l => (
          <Text color={cor(l.percentUsed)}>
            {'  │  '}Limite {label[l.kind] ?? l.kind} {Math.round(l.percentUsed)}%
          </Text>
        ))}
      </Box>
    )
  })
}
