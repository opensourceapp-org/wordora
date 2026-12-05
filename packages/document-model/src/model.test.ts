import { describe, expect, it } from 'vitest'
import { applyOperations } from './operations'
import { createDocument, paragraph, textRun } from './factory'
import { applyTheme, resolveStyle, THEMES } from './styles'
import { documentPlainText, documentStatistics, paragraphPlainText } from './text'
import { parseWordoraDocument } from './validate'
import { lengthToPx, pt } from './length'

describe('document model', () => {
  it('creates a document with Normal and one section', () => {
    const document = createDocument('Notes')
    expect(document.schemaVersion).toBe(1)
    expect(document.metadata.title).toBe('Notes')
    expect(document.sections).toHaveLength(1)
    expect(document.styles.some((style) => style.id === 'heading1')).toBe(true)
    expect(document.sections[0]?.blocks[0]?.type).toBe('paragraph')
  })

  it('resolves style inheritance and lets direct formatting win', () => {
    const document = createDocument()
    const resolved = resolveStyle(document.styles, { styleId: 'heading1', alignment: 'center' }, { italic: true, fontSize: pt(18) })
    expect(resolved.bold).toBe(true)
    expect(resolved.italic).toBe(true)
    expect(resolved.alignment).toBe('center')
    expect(resolved.fontSizePx).toBeCloseTo(lengthToPx(pt(18)))
    expect(resolved.outlineLevel).toBe(0)
    const normal = resolveStyle(document.styles, { styleId: 'normal' })
    expect(resolved.fontSizePx).toBeGreaterThan(normal.fontSizePx)
  })

  it('applies a theme to heading styles only', () => {
    const document = createDocument()
    const themed = applyTheme(document, THEMES.find((theme) => theme.id === 'harbor')!)
    const heading = themed.styles.find((style) => style.id === 'heading2')
    expect(heading?.run.color).toBe('#1d4e89')
    expect(themed.theme.id).toBe('harbor')
  })

  it('replaces text without disturbing untouched formatting', () => {
    const document = createDocument()
    const block = paragraph('', { styleId: 'normal' }, {
      id: 'p1',
      inlines: [textRun('Hello ', { bold: true }, 'a'), textRun('world', {}, 'b')],
    })
    document.sections[0]!.blocks = [block]
    const result = applyOperations(document, [{ type: 'replace-text', blockId: 'p1', from: 6, to: 11, text: 'Wordora' }])
    const updated = result.document.sections[0]!.blocks[0]
    expect(updated?.type).toBe('paragraph')
    if (updated?.type !== 'paragraph') return
    expect(paragraphPlainText(updated)).toBe('Hello Wordora')
    expect(updated.inlines[0]).toMatchObject({ type: 'text', text: 'Hello ', properties: { bold: true } })
    expect(result.warnings).toEqual([])
  })

  it('warns when an edit removes a footnote reference', () => {
    const document = createDocument()
    document.footnotes.push({ id: 'n1', blocks: [paragraph('A note', { styleId: 'normal' }, { id: 'np' })] })
    document.sections[0]!.blocks = [
      paragraph('', { styleId: 'normal' }, {
        id: 'p1',
        inlines: [
          textRun('See', {}, 'a'),
          { type: 'footnoteRef', id: 'fr', noteId: 'n1' },
          textRun(' this', {}, 'b'),
        ],
      }),
    ]
    const result = applyOperations(document, [{ type: 'replace-text', blockId: 'p1', from: 0, to: 8, text: 'Gone' }])
    expect(result.warnings.some((warning) => warning.includes('footnote'))).toBe(true)
    const block = result.document.sections[0]!.blocks[0]
    expect(block?.type).toBe('paragraph')
    if (block?.type === 'paragraph') expect(paragraphPlainText(block)).toBe('Gone')
  })

  it('inserts a comment and counts words', () => {
    const document = createDocument()
    document.sections[0]!.blocks = [paragraph('One two three.', { styleId: 'normal' }, { id: 'p1' })]
    const result = applyOperations(document, [
      { type: 'add-comment', blockId: 'p1', quote: 'two', body: 'Check this.', author: 'Ada' },
    ])
    expect(result.document.comments).toHaveLength(1)
    expect(documentStatistics(result.document).words).toBe(3)
    expect(documentPlainText(result.document)).toContain('three')
  })

  it('round-trips through validation and rejects a random file', () => {
    const document = createDocument('Letter')
    expect(parseWordoraDocument(JSON.parse(JSON.stringify(document))).metadata.title).toBe('Letter')
    expect(() => parseWordoraDocument({ hello: 'world' })).toThrow(/not a Wordora document/)
    expect(() => parseWordoraDocument({ ...document, schemaVersion: 9 })).toThrow(/schema/)
  })
})
