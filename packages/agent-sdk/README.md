# Wordora agent SDK

Agents talk to a document through `AgentHost`. They never receive the editor, a live document object, or a credential.

```ts
import { defineAgent } from '@wordora/agent-sdk'

export const wordCountAgent = defineAgent({
  manifest: {
    id: 'example.word-count',
    name: 'Word count',
    description: 'Reports how long the active document is.',
    version: '1.0.0',
    permissions: ['document:read'],
    connector: { kind: 'builtin' },
  },
  async run(_input, host) {
    const text = await host.readDocumentText()
    const words = text.trim() ? text.trim().split(/\s+/).length : 0
    return { message: `${words} words.` }
  },
})
```

`host.propose(...)` records a change. Wordora shows it to the person and applies it only if they accept. A grant to propose is not a grant to edit.

Validate manifests with `parseAgentManifest`. The schema rejects secret fields. Remote `rest` and `mcp` connectors are described here and executed only by a host that keeps credentials outside the page.

See `docs/agent-contracts.md` for permissions and the runtime.
