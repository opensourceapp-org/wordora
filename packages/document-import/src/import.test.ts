import { documentPlainText } from '@wordora/document-model'
import { describe, expect, it } from 'vitest'
import { importByName, importHtml, importMarkdown, importPlainText } from './index'

describe('markdown and text import', () => {
  it('keeps headings, emphasis, lists, and reports a thematic break', () => {
    const imported = importMarkdown('# Plan\n\nA **bold** start.\n\n- First\n- Second\n\n---\n\n[Source](https://example.com)\n', 'Plan')
    const text = documentPlainText(imported.document)
    expect(text).toContain('Plan')
    expect(text).toContain('bold')
    expect(imported.document.sections[0]?.blocks.some((block) => block.type === 'paragraph' && block.properties.styleId === 'heading1')).toBe(true)
    expect(imported.document.sections[0]?.blocks.some((block) => block.type === 'paragraph' && block.numbering?.definitionId === 'bullet')).toBe(true)
    expect(imported.report.issues.some((issue) => issue.code === 'thematic-break')).toBe(true)
    expect(text).toContain('Source')
  })

  it('imports plain text line by line', () => {
    const imported = importPlainText('one\ntwo\n', 'Notes')
    expect(imported.document.sections[0]?.blocks).toHaveLength(2)
  })

  it('imports HTML headings and refuses a binary DOC or a PDF', () => {
    const html = importHtml('<h1>Title</h1><script>alert(1)</script><p>Careful words</p><li>One</li>', 'Page')
    expect(documentPlainText(html.document)).toContain('Title')
    expect(documentPlainText(html.document)).toContain('Careful words')
    expect(documentPlainText(html.document)).not.toContain('alert')
    expect(html.document.sections[0]?.blocks.some((block) => block.type === 'paragraph' && block.numbering?.definitionId === 'bullet')).toBe(true)
    expect(() => importByName('legacy.doc', new Uint8Array([0xd0, 0xcf]))).toThrow(/binary/i)
    expect(() => importByName('scan.pdf', new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toThrow(/PDF/i)
    expect(() => importByName('notes.rtf', '{\\rtf1 hi}')).toThrow(/RTF/i)
  })
})
