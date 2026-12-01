import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Meter, Task } from '../types'

const PANE = 'session-sidebar'

const tasks = atom({ plugin: 'session-sidebar', key: 'tasks' } as const, [], { shape: 'tasks-1' })
const meter = atom(
  { plugin: 'session-sidebar', key: 'meter' } as const,
  { usd: 0, ctxPercent: 0, ctxTokens: 0, ctxWindow: 0, limits: [] },
  { shape: 'meter-1' },
)
const stats = atom(
  { plugin: 'session-sidebar', key: 'stats' } as const,
  { turns: 0, tools: 0, startedAt: 0 },
  { shape: 'stats-1' },
)
// Uso do PC (-1 = sem leitura). Quem preenche é o hooks/maquina.tsx, que só existe neste PC.
const pc = atom(
  { plugin: 'session-sidebar', key: 'pc' } as const,
  { cpu: -1, ram: -1, disco: -1 },
  { shape: 'pc-1' },
)
// O que o Claude está fazendo agora: '' = parado
const trabalho = atom(
  { plugin: 'session-sidebar', key: 'trabalho' } as const,
  { fase: '', desde: 0 },
  { shape: 'trabalho-1' },
)

// Duração dos últimos turnos (ms): base da estimativa de tempo restante
const historico = atom(
  { plugin: 'session-sidebar', key: 'historico' } as const,
  [],
  { shape: 'historico-1' },
)
const PADRAO_MS = 60000

// Estado do EditClau (servidor local, porta 4000) para a pasta da sessão
const editclau = atom(
  { plugin: 'session-sidebar', key: 'editclau' } as const,
  {
    up: false,
    isProject: false,
    job: '',
    isClaude: false,
    pendentes: 0,
    total: 0,
    isApproved: false,
  },
  { shape: 'editclau-1' },
)
const EDITCLAU = 'http://localhost:4000'
const JOBS: Record<string, string> = {
  render: 'renderizando prévia',
  exportar: 'exportando',
  storyboard: 'gerando storyboard',
}
const norm = (p: string) => p.replace(/[\\\\/]+$/, '').toLowerCase()

const LER_PC =
  '$c=(Get-CimInstance Win32_Processor|Measure-Object LoadPercentage -Average).Average;' +
  '$o=Get-CimInstance Win32_OperatingSystem;' +
  '$r=[math]::Round(($o.TotalVisibleMemorySize-$o.FreePhysicalMemory)/$o.TotalVisibleMemorySize*100);' +
  "$d=Get-CimInstance Win32_LogicalDisk -Filter \"DeviceID='C:'\";" +
  '$k=[math]::Round(($d.Size-$d.FreeSpace)/$d.Size*100);"$c $r $k"'

const now = atom({ plugin: 'session-sidebar', key: 'now' } as const, 0, { shape: 'now-1' })

// Cores do EditClau (public/app.css)
const COR = { azul: '#12b9f2', roxo: '#8f4bff', ok: '#00b8a6', aviso: '#ff9f1c', erro: '#e5484d' }
const nivel = (pct: number) => (pct >= 85 ? COR.erro : pct >= 60 ? COR.aviso : COR.ok)

// Faixa por projeto: a primeira regra que casar com o caminho da sessão vence
const FAIXAS: { re: RegExp; nome: string; cor: string }[] = [
  { re: /edit[\s_-]*clau/i, nome: 'EditClau', cor: '#1b6cf2' },
]
const faixaDe = (cwd: string) =>
  FAIXAS.find(f => f.re.test(cwd)) ?? { nome: '', cor: '#ff9f1c' }

const bar = (pct: number, width = 18) => {
  const n = Math.max(0, Math.min(width, Math.round((pct / 100) * width)))
  return '█'.repeat(n) + '░'.repeat(width - n)
}
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const f = (n: number) => String(n).padStart(2, '0')
  return `${f(Math.floor(s / 3600))}:${f(Math.floor((s % 3600) / 60))}:${f(s % 60)}`
}
const label: Record<string, string> = { five_hour: 'Limite 5h', seven_day: 'Limite 7d' }

// Aplica as chamadas do plano do app (update_plan) ou do TodoWrite à lista.
const applyPlan = (list: Task[], e: any): Task[] => {
  if (Array.isArray(e.todos)) {
    return e.todos.map((t: any) => ({ content: t.content, status: t.status }))
  }
  let out = list
  if (Array.isArray(e.items)) {
    out = e.items.map((t: any) => ({ content: t.content, status: t.status ?? 'pending' }))
  }
  const mark = (i: number, status: Task['status']) => {
    if (out[i]) out = out.map((t, k) => (k === i ? { ...t, status } : t))
  }
  if (e.advance) {
    const cur = out.findIndex(t => t.status === 'in_progress')
    if (cur >= 0) mark(cur, 'completed')
    const next = out.findIndex(t => t.status === 'pending')
    if (next >= 0) mark(next, 'in_progress')
  }
  if (Array.isArray(e.done)) e.done.forEach((n: number) => mark(n - 1, 'completed'))
  if (typeof e.start === 'number') mark(e.start - 1, 'in_progress')
  return out
}

export const register: Register = (on, options) => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'sidebar',
      description: 'Abre a barra lateral de progresso e consumo',
    })
    const t = await $.clock.now()
    await update($, stats, s => ({ ...s, startedAt: s.startedAt || t }))
    await update($, now, () => t)
    $.clock.every(1000, () => {
      void $.clock.now().then(v => update($, now, () => v))
    })
    // Medidas do PC: desligadas por padrão (abrem o PowerShell, que o antivírus da empresa pode estranhar)
    if (options.medidasPc) {
      let isReading = false
      const lerPc = async () => {
        if (isReading) return
        isReading = true
        try {
          const r = await $.process.run(['powershell', '-NoProfile', '-Command', LER_PC], {
            timeoutMs: 15000,
          })
          const [cpu, ram, disco] = r.stdout.trim().split(/\s+/).map(Number)
          if ([cpu, ram, disco].every(Number.isFinite)) {
            await update($, pc, () => ({ cpu, ram, disco }))
          }
        } catch {
          // sem leitura: a tag segue sem os números
        } finally {
          isReading = false
        }
      }
      void lerPc()
      $.clock.every(5000, () => void lerPc())
    }

    let isAsking = false
    const lerEditclau = async () => {
      if (isAsking) return
      isAsking = true
      try {
        const cwd = norm(await $.session.cwd())
        const lista = await $.http.fetch(`${EDITCLAU}/api/projects`)
        const projetos: any[] = JSON.parse(lista.text)
        const proj = projetos.find(p => cwd.startsWith(norm(String(p.dir))))
        let job = ''
        let isClaude = false
        if (proj) {
          const j = await $.http.fetch(`${EDITCLAU}/api/projects/${proj.id}/job`)
          const estado = JSON.parse(j.text)
          if (estado.state === 'rodando') job = JOBS[estado.kind] ?? String(estado.kind)
          const c = await $.http.fetch(`${EDITCLAU}/api/claude-ativos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: [proj.id] }),
          })
          isClaude = proj.id in JSON.parse(c.text)
        }
        await update($, editclau, () => ({
          up: true,
          isProject: Boolean(proj),
          job,
          isClaude,
          pendentes: proj?.review?.pendentes ?? 0,
          total: proj?.review?.notas ?? 0,
          isApproved: proj?.aprovacao?.status === 'aprovada',
        }))
      } catch {
        await update($, editclau, s => ({ ...s, up: false, isProject: false, job: '' }))
      } finally {
        isAsking = false
      }
    }
    void lerEditclau()
    $.clock.every(5000, () => void lerEditclau())
    void $.ui.open({ id: PANE, title: 'Sessão' })
    return next(e)
  })

  on('command.run', { command: 'sidebar' }, async $ => {
    await $.ui.open({ id: PANE, title: 'Sessão' })
    return { text: 'Barra lateral aberta.' }
  })

  on('session.measure', async ($, e, next) => {
    await update($, meter, () => ({
      usd: e.cost?.usd ?? 0,
      ctxPercent: e.context.percent ?? 0,
      ctxTokens: e.context.tokens ?? 0,
      ctxWindow: e.context.window,
      limits: e.rateLimits.map(r => ({ kind: r.kind, percentUsed: r.percentUsed })),
    }))
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      const t = await $.clock.now()
      await update($, stats, s => ({ ...s, turns: s.turns + 1 }))
      await update($, trabalho, () => ({ fase: 'preparando resposta', desde: t }))
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      const w = await read($, trabalho)
      const t = await $.clock.now()
      if (w.desde && e.reason === 'answer') {
        await update($, historico, h => [...h, t - w.desde].slice(-10))
      }
      await update($, trabalho, () => ({ fase: '', desde: 0 }))
    }
    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    await update($, stats, s => ({ ...s, tools: s.tools + 1 }))
    const name = String((e as any).tool)
    if (name === 'TodoWrite' || name.endsWith('update_plan')) {
      await update($, tasks, list => applyPlan(list, e))
    }
    if ((e as any).agentId !== undefined) return next(e)
    await update($, trabalho, w => ({ ...w, fase: `executando ${name}` }))
    const ran = await next(e)
    await update($, trabalho, w => (w.fase ? { ...w, fase: 'preparando resposta' } : w))
    return ran
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, tasks)
    const m = await read($, meter)
    const s = await read($, stats)
    const t = await read($, now)
    const done = list.filter(x => x.status === 'completed').length
    const pct = list.length ? Math.round((done / list.length) * 100) : 0

    return (
      <Box flexDirection="column">
        <Text bold color={COR.azul}>Tarefas {list.length ? `${done}/${list.length}` : ''}</Text>
        {list.length > 0 && (
          <Text color={COR.azul}>
            {bar(pct)} {pct}%
          </Text>
        )}
        {list.length === 0 && <Text dimColor>Nenhuma tarefa ainda.</Text>}
        {list.map(x => (
          <Text
            dimColor={x.status === 'completed'}
            bold={x.status === 'in_progress'}
            color={x.status === 'completed' ? COR.ok : x.status === 'in_progress' ? COR.azul : undefined}
          >
            {x.status === 'completed' ? '✔' : x.status === 'in_progress' ? '▶' : '○'} {x.content}
          </Text>
        ))}
        <Text> </Text>
        <Text bold color={COR.azul}>Consumo</Text>
        <Text color={COR.azul}>Custo: ${m.usd.toFixed(2)}</Text>
        <Text color={nivel(m.ctxPercent)}>
          Contexto: {bar(m.ctxPercent)} {Math.round(m.ctxPercent)}%
        </Text>
        <Text dimColor>
          {m.ctxTokens.toLocaleString('pt-BR')} / {m.ctxWindow.toLocaleString('pt-BR')} tokens
        </Text>
        {m.limits.map(l => (
          <Text color={nivel(l.percentUsed)}>
            {label[l.kind] ?? l.kind}: {bar(l.percentUsed, 12)} {Math.round(l.percentUsed)}%
          </Text>
        ))}
        <Text> </Text>
        <Text bold color={COR.azul}>Sessão</Text>
        <Text>Tempo: {s.startedAt && t ? clock(t - s.startedAt) : '--:--:--'}</Text>
        <Text>
          Turnos: {s.turns} · Ferramentas: {s.tools}
        </Text>
      </Box>
    )
  })

  // Suas mensagens em azul do EditClau; as respostas do Claude ficam como são
  // (colorir a resposta desfaz o markdown).
  on('ui.render', { component: 'UserMessage' }, ($, e, next) => {
    if (!e.props.isExpanded) return next(e)
    const { Text } = $.ui.resolve(e)
    return <Text color={COR.azul}>{e.props.text}</Text>
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const { Box, Text } = $.ui.resolve(e)
    const cwd = await $.session.cwd()
    const faixa = faixaDe(cwd)
    const uso = await read($, pc)
    const ec = await read($, editclau)
    const w = await read($, trabalho)
    const t = await read($, now)
    const hist = await read($, historico)
    const media = hist.length ? hist.reduce((x, y) => x + y, 0) / hist.length : PADRAO_MS
    const gasto = t && w.desde ? Math.max(0, t - w.desde) : 0
    // barra do "Respondendo": segue os passos do plano; sem plano, cai para o tempo estimado
    const plano = await read($, tasks)
    const feitos = plano.filter(x => x.status === 'completed').length
    const emCurso = plano.some(x => x.status === 'in_progress') ? 0.5 : 0
    const porTempo = Math.min(95, Math.round((gasto / media) * 100))
    const andamento = plano.length
      ? Math.min(95, Math.round(((feitos + emCurso) / plano.length) * 100))
      : porTempo
    const faltamPassos = plano.length - feitos
    const falta = Math.max(0, media - gasto)
    const isEditclau = faixa.nome === 'EditClau'
    const ecTexto = !ec.up
      ? 'EditClau desligado'
      : ec.job
        ? ec.job
        : ec.isClaude
          ? 'Claude editando'
          : 'EditClau parado'
    const medidas = [
      ['CPU', uso.cpu],
      ['RAM', uso.ram],
      ['Disco', uso.disco],
    ] as const
    const nome = faixa.nome || cwd.split(/[\\/]/).filter(Boolean).pop() || ''

    return (
      <Box flexDirection="row">
        <Text backgroundColor={faixa.cor} color="#ffffff" bold>
          {' '}
          {nome}{' '}
        </Text>
        {uso.cpu >= 0 &&
          medidas.map(([rotulo, valor]) => (
            <Text color={nivel(valor)}>
              {'  '}
              {rotulo} {valor}%
            </Text>
          ))}
        {w.fase && (
          <Box flexDirection="row">
            <Text color={COR.roxo} bold>
              {'  │ ● Respondendo '}
            </Text>
            <Text color={COR.azul}>{bar(andamento, 8)} {andamento}%</Text>
            <Text color={COR.roxo}>
              {' · '}
              {plano.length > 0
                ? faltamPassos > 0
                  ? `faltam ${faltamPassos} ${faltamPassos === 1 ? 'passo' : 'passos'}`
                  : 'quase lá'
                : falta > 0
                  ? `faltam ~${clock(falta).slice(3)}`
                  : 'quase lá'}
            </Text>
          </Box>
        )}
        {(isEditclau || ec.isProject) && (
          <Text color={!ec.up ? COR.erro : ec.job || ec.isClaude ? COR.azul : COR.ok}>
            {'  │ '}
            {ecTexto}
            {ec.isProject && ec.total > 0 ? ` · notas ${ec.pendentes}/${ec.total} pendentes` : ''}
            {ec.isApproved ? ' · aprovado' : ''}
          </Text>
        )}
      </Box>
    )
  })
}
