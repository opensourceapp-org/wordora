import { createDocument, paragraph, pt, textRun, type WordoraDocument } from '@wordora/document-model'
import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { exportDocx } from './writer'
import { importDocx } from './reader'
import { paragraphPlainText } from '@wordora/document-model'

const PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
  (char) => char.charCodeAt(0),
)

function sample(): WordoraDocument {
  const document = createDocument('Quarterly note')
  document.metadata.creator = 'Ada'
  document.sections[0]!.header = { id: 'h', blocks: [paragraph('Running header', { styleId: 'normal' }, { id: 'hp' })] }
  document.sections[0]!.blocks = [
    paragraph('Introduction', { styleId: 'heading1' }, { id: 'h1' }),
    paragraph('', { styleId: 'normal', alignment: 'justify' }, {
      id: 'p1',
      inlines: [textRun('Bold claim', { bold: true }), textRun(' and a link', {})],
    }),
    {
      type: 'paragraph',
      id: 'linkp',
      properties: { styleId: 'normal' },
      inlines: [
        {
          type: 'hyperlink',
          id: 'l1',
          href: 'https://example.com/source',
          children: [textRun('Source', {})],
        },
      ],
    },
    {
      type: 'table',
      id: 't1',
      properties: { borders: true, headerRow: true },
      rows: [
        {
          id: 'r0',
          header: true,
          cells: [{ id: 'c0', colSpan: 1, rowSpan: 1, properties: {}, blocks: [paragraph('Name', { styleId: 'normal' }, { id: 'n' })] }],
        },
        {
          id: 'r1',
          header: false,
          cells: [{ id: 'c1', colSpan: 1, rowSpan: 1, properties: {}, blocks: [paragraph('Ada', { styleId: 'normal' }, { id: 'a' })] }],
        },
      ],
    },
    {
      type: 'image',
      id: 'img',
      src: `data:image/png;base64,${btoa(String.fromCharCode(...PNG))}`,
      alt: 'Mark',
      layout: 'topAndBottom',
      width: pt(24),
      height: pt(24),
    },
  ]
  document.footnotes = [{ id: 'n1', blocks: [paragraph('Archive', { styleId: 'normal' })] }]
  const first = document.sections[0]!.blocks[1]
  if (first?.type === 'paragraph') {
    first.inlines.push({ type: 'footnoteRef', id: 'fr', noteId: 'n1' })
  }
  return document
}

describe('docx compatibility', () => {
  it('round-trips the supported subset and reports what it does not write', () => {
    const original = sample()
    original.sections[0]!.properties.watermark = { text: 'DRAFT' }
    const exported = exportDocx(original)
    expect(exported.report.issues.some((issue) => issue.code === 'watermark')).toBe(true)
    expect(exported.report.preserved).toEqual(expect.arrayContaining(['paragraphs', 'tables', 'images', 'hyperlinks', 'footnotes', 'headers']))
    const imported = importDocx(exported.data)
    const text = imported.document.sections.flatMap((section) => section.blocks.map((block) => (block.type === 'paragraph' || block.type === 'table' || block.type === 'image' ? block : null))).filter(Boolean)
    const paragraphs = imported.document.sections[0]!.blocks.filter((block) => block.type === 'paragraph')
    expect(paragraphs.map((block) => (block.type === 'paragraph' ? paragraphPlainText(block) : '')).join('\n')).toContain('Introduction')
    expect(paragraphs.map((block) => (block.type === 'paragraph' ? paragraphPlainText(block) : '')).join('\n')).toContain('Bold claim')
    const bold = paragraphs.find((block) => block.type === 'paragraph' && paragraphPlainText(block).includes('Bold claim'))
    expect(bold?.type === 'paragraph' && bold.inlines.some((inline) => inline.type === 'text' && inline.properties.bold)).toBe(true)
    expect(imported.document.sections[0]?.blocks.some((block) => block.type === 'paragraph' && block.properties.styleId === 'heading1')).toBe(true)
    expect(imported.document.sections[0]?.properties.page.paper).toBe('a4')
    const table = imported.document.sections[0]?.blocks.find((block) => block.type === 'table')
    expect(table?.type === 'table' && table.rows[1]?.cells[0]?.blocks.map((block) => (block.type === 'paragraph' ? paragraphPlainText(block) : '')).join('')).toContain('Ada')
    const link = imported.document.sections[0]?.blocks.find((block) => block.type === 'paragraph' && block.inlines.some((inline) => inline.type === 'hyperlink'))
    expect(link?.type === 'paragraph' && link.inlines.find((inline) => inline.type === 'hyperlink')).toMatchObject({ href: 'https://example.com/source' })
    expect(imported.document.sections[0]?.blocks.some((block) => block.type === 'image' && block.alt === 'Mark' && block.src.startsWith('data:image/png'))).toBe(true)
    expect(imported.document.footnotes[0]?.blocks.map((block) => paragraphPlainText(block)).join('')).toContain('Archive')
    expect(imported.document.sections[0]?.header.blocks.some((block) => block.type === 'paragraph' && paragraphPlainText(block) === 'Running header')).toBe(true)
    expect(imported.document.metadata.title).toBe('Quarterly note')
    expect(text.length).toBeGreaterThan(0)
  })

  it('reports an unsupported object and refuses macros and encryption', () => {
    const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>Visible</w:t><w:object><w:control/></w:object></w:r></w:p>
    <w:sectPr><w:pgSz w:w="12240" w:h="15840"/></w:sectPr>
  </w:body>
</w:document>`
    const packaged = zipSync({
      '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"></Types>'),
      'word/document.xml': strToU8(document),
      'word/vbaProject.bin': strToU8('not-executed'),
    })
    const imported = importDocx(packaged)
    expect(imported.document.sections[0]?.blocks.some((block) => block.type === 'paragraph' && paragraphPlainText(block) === 'Visible')).toBe(true)
    expect(imported.report.issues.some((issue) => issue.code === 'unsupported-object')).toBe(true)
    expect(imported.report.issues.some((issue) => issue.code === 'macro')).toBe(true)
    expect(imported.document.sections[0]?.properties.page.paper).toBe('letter')

    const encrypted = zipSync({ EncryptionInfo: strToU8('locked'), 'word/document.xml': strToU8('<w:document/>') })
    expect(() => importDocx(encrypted)).toThrow(/encrypted/i)
  })
})
