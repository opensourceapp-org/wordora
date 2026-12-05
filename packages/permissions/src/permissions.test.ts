import { describe, expect, it } from 'vitest'
import { isConsequential, PermissionRegistry } from './index'

describe('permissions', () => {
  it('requires a grant and keeps document grants separate', () => {
    const registry = new PermissionRegistry()
    expect(registry.has('reviewer', 'doc-a', 'document:read')).toBe(false)
    registry.grant('reviewer', 'doc-a', ['document:read'])
    expect(registry.has('reviewer', 'doc-a', 'document:read')).toBe(true)
    expect(registry.has('reviewer', 'doc-b', 'document:read')).toBe(false)
    expect(isConsequential('document:read')).toBe(false)
    expect(isConsequential('text:replace')).toBe(true)
  })

  it('honours a session-wide grant', () => {
    const registry = new PermissionRegistry()
    registry.grant('clarity', '*', ['selection:read'])
    expect(registry.has('clarity', 'doc-a', 'selection:read')).toBe(true)
  })
})
