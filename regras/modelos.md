# Modelos: Sonnet no dia a dia, Haiku nos subagentes, Opus no EditClau

Configuração única por PC (o pacote do EditClau não leva o `settings.json` do Claude Code). A regra de trocar para o **Opus** nos pedidos do EditClau já vem no CLAUDE.md pelo Importar.

1. Abra `%USERPROFILE%\.claude\settings.json` (crie se não existir).
2. Acrescente estas duas chaves no objeto principal, sem apagar as que já existem (separe por vírgula):

```json
"model": "sonnet",
"env": {
  "CLAUDE_CODE_SUBAGENT_MODEL": "haiku"
}
```

Se já existir um bloco `"env"`, ponha só a linha `"CLAUDE_CODE_SUBAGENT_MODEL": "haiku"` dentro dele.

3. Abra uma sessão nova (a configuração só vale nas sessões novas).

Observações:

- Para o Claude fazer isso por você num PC novo, peça: "aplique `regras/modelos.md` no meu settings.json".
- Se o PC já usa outro modelo padrão (ex.: Opus), pode pular a chave `"model"`.
- A troca automática para Opus nos pedidos do EditClau depende da ferramenta de trocar modelo do app; se ela não existir, o Claude avisa para escolher o Opus no seletor.
