import { documentPlainText } from '@wordora/document-model'
import { describe, expect, it } from 'vitest'
import { importMarkdown, importPlainText } from './index'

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
})
