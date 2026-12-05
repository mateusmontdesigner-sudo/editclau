export type Limite = { kind: string; percentUsed: number }

declare module 'claude-code' {
  interface PluginState {
    'session-sidebar': {
      nome: Shaped<string>
      limites: Shaped<Limite[]>
      contexto: Shaped<number>
    }
  }
}
