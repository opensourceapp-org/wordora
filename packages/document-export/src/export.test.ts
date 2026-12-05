import { createDocument, paragraph, textRun } from '@wordora/document-model'
import { describe, expect, it } from 'vitest'
import { exportHtml, exportMarkdown, exportPlainText } from './index'

describe('document export', () => {
  it('exports markdown, html, and plain text from the same document', () => {
    const document = createDocument('Notes')
    document.sections[0]!.blocks = [
      paragraph('Title', { styleId: 'heading1' }, { id: 'h' }),
      paragraph('', { styleId: 'normal' }, { id: 'p', inlines: [textRun('Careful ', { bold: true }), textRun('words', { italic: true })] }),
    ]
    expect(exportMarkdown(document).text).toContain('# Title')
    expect(exportMarkdown(document).text).toContain('**Careful **')
    expect(exportHtml(document).text).toContain('<h1')
    expect(exportHtml(document).text).toContain('<strong>Careful </strong>')
    expect(exportHtml(document).text).not.toContain('<script')
    expect(exportPlainText(document).text).toContain('Careful words')
  })
})
