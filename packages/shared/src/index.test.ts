import { describe, expect, it } from 'vitest'
import { containsSecretField, countWords, escapeHtml, escapeXml, stripSecretQuery } from './index'

describe('shared', () => {
  it('escapes markup', () => {
    expect(escapeXml(`<a b="c">&`)).toBe('&lt;a b=&quot;c&quot;&gt;&amp;')
    expect(escapeHtml(`<b>`)).toBe('&lt;b&gt;')
  })

  it('counts words', () => {
    expect(countWords('  one   two three ')).toBe(3)
    expect(countWords('')).toBe(0)
  })

  it('finds secret fields and strips them from urls', () => {
    expect(containsSecretField({ connection: { apiKey: 'sk-test' } })).toBe(true)
    expect(containsSecretField({ name: 'Reviewer' })).toBe(false)
    const stripped = stripSecretQuery('https://agents.example/run?token=abc&x=1')
    expect(stripped.removed).toEqual(['token'])
    expect(stripped.endpoint).not.toContain('abc')
    expect(stripped.endpoint).toContain('x=1')
  })
})
