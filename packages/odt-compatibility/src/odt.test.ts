import { createDocument, paragraph, paragraphPlainText } from '@wordora/document-model'
import { describe, expect, it } from 'vitest'
import { exportOdt, importFlatOdt, importOdt } from './index'

describe('OpenDocument subset', () => {
  it('writes a document and reads the same headings and paragraphs back', () => {
    const document = createDocument('Note')
    document.sections[0]!.blocks = [
      paragraph('Introduction', { styleId: 'heading1' }),
      paragraph('Careful words.', { styleId: 'normal' }),
    ]
    const exported = exportOdt(document)
    expect(exported.report.format).toBe('odt')
    const imported = importOdt(exported.data, 'Note')
    const text = imported.document.sections[0]!.blocks.map((block) => (block.type === 'paragraph' ? paragraphPlainText(block) : '')).join('\n')
    expect(text).toContain('Introduction')
    expect(text).toContain('Careful words.')
    expect(imported.document.sections[0]?.blocks[0]).toMatchObject({ properties: { styleId: 'heading1' } })
  })

  it('reports a table in flat XML instead of dropping it silently', () => {
    const imported = importFlatOdt(`<?xml version="1.0"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">
  <office:body><office:text>
    <text:p>Visible</text:p>
    <table:table xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"><table:table-row/></table:table>
  </office:text></office:body>
</office:document-content>`)
    expect(imported.document.sections[0]?.blocks.some((block) => block.type === 'paragraph' && paragraphPlainText(block) === 'Visible')).toBe(true)
    expect(imported.report.issues.some((issue) => issue.code === 'odt-table')).toBe(true)
  })
})
