export type Task = { content: string; status: 'pending' | 'in_progress' | 'completed' }
export type Editclau = {
  up: boolean
  isProject: boolean
  job: string
  isClaude: boolean
  pendentes: number
  total: number
  isApproved: boolean
}
export type Meter = {
  usd: number
  ctxPercent: number
  ctxTokens: number
  ctxWindow: number
  limits: { kind: string; percentUsed: number }[]
}

declare module 'claude-code' {
  interface PluginState {
    'session-sidebar': {
      tasks: Shaped<Task[]>
      meter: Shaped<Meter>
      stats: Shaped<{ turns: number; tools: number; startedAt: number }>
      now: Shaped<number>
      pc: Shaped<{ cpu: number; ram: number; disco: number }>
      editclau: Shaped<Editclau>
      trabalho: Shaped<{ fase: string; desde: number }>
      historico: Shaped<number[]>
    }
  }
}
