import { defineAgent, parseAgentManifest } from '@wordora/agent-sdk'
import { createDocument, documentPlainText, paragraph } from '@wordora/document-model'
import { useState } from 'react'
import { permissions, runtime } from '../session'

export function AgentsScreen() {
  const [message, setMessage] = useState('The sandbox runs the word-count agent against a sample document in this browser.')
  const [endpoint, setEndpoint] = useState('https://example.com/agent')
  const [name, setName] = useState('My agent')
  const [error, setError] = useState('')
  const [agents, setAgents] = useState(() => runtime.listAgents())

  return (
    <div className="min-h-0 flex-1 overflow-auto px-8 py-7">
      <h1 className="font-serif text-[26px] leading-tight tracking-tight" style={{ fontFamily: 'Georgia, serif' }}>AI agents</h1>
      <p className="mt-1 max-w-xl text-[13px] leading-6 text-muted">
        Built-in agents are rules that run on this device. Remote agents can be registered, and they run only on a host that keeps credentials out of the page.
      </p>
      <ul className="mt-6 divide-y divide-line">
        {agents.map((agent) => (
          <li key={agent.manifest.id} className="py-3">
            <div className="text-[14px] font-medium">{agent.manifest.name}</div>
            <p className="mt-1 max-w-2xl text-[13px] leading-5 text-muted">{agent.manifest.description}</p>
            <p className="mt-1 text-[12px] text-muted">
              {agent.manifest.connector.kind === 'builtin' ? 'On this device' : 'Requires the desktop or API host'} · {agent.manifest.permissions.join(', ')}
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-8 max-w-xl rounded-lg border border-line bg-sidebar p-4">
        <h2 className="text-[14px] font-medium">Developer sandbox</h2>
        <p className="mt-1 text-[13px] leading-5 text-muted">Runs the word-count example through the permission host. No network request is made.</p>
        <button
          className="btn-primary mt-3 h-8 rounded-md px-3 text-[13px]"
          onClick={() => {
            const sample = createDocument('Sample')
            sample.sections[0]!.blocks = [paragraph('Four words live here.', { styleId: 'normal' }, { id: 'p1' })]
            permissions.grant('wordora.word-count', sample.id, ['document:read'])
            void runtime.run({ agentId: 'wordora.word-count', document: sample, selection: null, prompt: '' }).then((result) => {
              setMessage(`${result.message} Audit entries this session: ${runtime.audit.length}. Sample text was “${documentPlainText(sample)}”.`)
            })
          }}
        >
          Run word count
        </button>
        <p className="mt-3 text-[13px] leading-5">{message}</p>
      </div>
      <form
        className="mt-6 max-w-xl"
        onSubmit={(event) => {
          event.preventDefault()
          setError('')
          try {
            const manifest = parseAgentManifest({
              id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom-agent',
              name,
              description: 'Registered by the user. Not executed in the browser.',
              version: '0.1.0',
              permissions: ['document:read'],
              connector: { kind: 'rest', endpoint },
            })
            runtime.register(
              defineAgent({
                manifest,
                run: async () => ({ message: 'This agent is not executed in the browser.' }),
              }),
            )
            setAgents(runtime.listAgents())
            setError('')
            setMessage(`${manifest.name} is registered as ${manifest.id} for this browser session. This page will not call ${endpoint}.`)
          } catch {
            setMessage('')
            setError('Enter a name and a full URL, such as https://example.com/agent.')
          }
        }}
      >
        <h2 className="text-[14px] font-medium">Register a remote agent</h2>
        <input className="field mt-2 h-8 w-full rounded-md border border-line px-2 text-[13px]" value={name} onChange={(event) => setName(event.target.value)} aria-label="Agent name" />
        <input className="field mt-2 h-8 w-full rounded-md border border-line px-2 text-[13px]" value={endpoint} onChange={(event) => setEndpoint(event.target.value)} aria-label="Endpoint" />
        <button className="mt-2 h-8 rounded-md bg-black/5 px-3 text-[13px]">Save manifest</button>
        {error ? <p className="mt-2 text-[13px] text-danger">{error}</p> : null}
      </form>
    </div>
  )
}
