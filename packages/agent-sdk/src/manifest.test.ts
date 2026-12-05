import { describe, expect, it } from 'vitest'
import { parseAgentManifest } from './index'

const valid = {
  id: 'example.writer',
  name: 'Writer',
  description: 'Rewrites a selection.',
  version: '0.1.0',
  permissions: ['selection:read', 'text:replace'],
  connector: { kind: 'rest', endpoint: 'https://example.com/agent' },
}

describe('agent manifests', () => {
  it('accepts a typed manifest and rejects credential fields', () => {
    expect(parseAgentManifest(valid).connector).toEqual({ kind: 'rest', endpoint: 'https://example.com/agent' })
    expect(() => parseAgentManifest({ ...valid, apiKey: 'sk-secret' })).toThrow()
    expect(() => parseAgentManifest({ ...valid, connector: { kind: 'rest', endpoint: 'not a url' } })).toThrow()
  })
})
