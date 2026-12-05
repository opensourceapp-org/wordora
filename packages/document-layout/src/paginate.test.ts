import { createDocument, inches, paragraph, px, type WordoraDocument } from '@wordora/document-model'
import { describe, expect, it } from 'vitest'
import { createFixedMeasurer } from './measure'
import { paginate, sectionGeometry } from './paginate'

function linedDocument(lines: string[], mutate?: (document: WordoraDocument) => void): WordoraDocument {
  const document = createDocument('Pagination')
  document.styles = document.styles.map((style) =>
    style.id === 'normal'
      ? {
          ...style,
          paragraph: {
            ...style.paragraph,
            lineSpacing: { rule: 'exact', value: px(20) },
            spaceBefore: px(0),
            spaceAfter: px(0),
          },
        }
      : style,
  )
  document.sections[0]!.blocks = lines.map((text, index) => paragraph(text, { styleId: 'normal' }, { id: `p${index}` }))
  mutate?.(document)
  return document
}

describe('pagination', () => {
  const measurer = createFixedMeasurer(10)

  it('keeps a short document on one page', () => {
    const laid = paginate(linedDocument(['Hello']), measurer)
    expect(laid.pages).toHaveLength(1)
    expect(laid.pages[0]?.items.some((item) => item.kind === 'line' && item.text === 'Hello')).toBe(true)
    expect(laid.hints).toHaveLength(0)
  })

  it('flows overflow onto the next page', () => {
    const geometry = sectionGeometry(linedDocument(['x']).sections[0]!.properties)
    const perPage = Math.floor(geometry.contentHeight / 20)
    const laid = paginate(linedDocument(Array.from({ length: perPage + 4 }, (_, index) => `Line ${index}`)), measurer)
    expect(laid.pages.length).toBe(2)
    expect(laid.hints[0]?.pageIndex).toBe(1)
    const second = laid.pages[1]?.items.filter((item) => item.kind === 'line' && item.layer === 'body')
    expect(second?.some((item) => item.kind === 'line' && item.text.startsWith('Line'))).toBe(true)
  })

  it('honours an explicit page break', () => {
    const document = linedDocument(['Before', 'After'])
    document.sections[0]!.blocks.splice(1, 0, { type: 'pageBreak', id: 'break' })
    const laid = paginate(document, measurer)
    expect(laid.pages).toHaveLength(2)
    expect(laid.pages[0]?.items.some((item) => item.kind === 'line' && item.text === 'After')).toBe(false)
    expect(laid.pages[1]?.items.some((item) => item.kind === 'line' && item.text === 'After')).toBe(true)
  })

  it('uses a different first-page header and numbers pages', () => {
    const document = linedDocument(['Body'])
    document.sections[0]!.blocks.push({ type: 'pageBreak', id: 'break' }, paragraph('Second', { styleId: 'normal' }, { id: 'second' }))
    const section = document.sections[0]!
    section.properties.differentFirstPage = true
    section.properties.pageNumbers.enabled = true
    section.properties.pageNumbers.format = 'lower-roman'
    section.firstHeader = { id: 'fh', blocks: [paragraph('First header', { styleId: 'normal' }, { id: 'fh-p' })] }
    section.header = { id: 'h', blocks: [paragraph('Running header', { styleId: 'normal' }, { id: 'h-p' })] }
    const laid = paginate(document, measurer)
    const firstHeader = laid.pages[0]?.items.find((item) => item.kind === 'line' && item.layer === 'header')
    const secondHeader = laid.pages[1]?.items.find((item) => item.kind === 'line' && item.layer === 'header')
    expect(firstHeader && firstHeader.kind === 'line' && firstHeader.text).toBe('First header')
    expect(secondHeader && secondHeader.kind === 'line' && secondHeader.text).toBe('Running header')
    expect(laid.pages[0]?.pageNumber?.text).toBe('i')
    expect(laid.pages[1]?.pageNumber?.text).toBe('ii')
  })

  it('wraps lines inside a narrower content box', () => {
    const document = linedDocument(['abcdefghij'])
    document.sections[0]!.properties.margins = {
      top: inches(1),
      bottom: inches(1),
      left: inches(4),
      right: inches(4),
      header: inches(0.5),
      footer: inches(0.5),
    }
    const laid = paginate(document, measurer)
    const lines = laid.pages[0]?.items.filter((item) => item.kind === 'line' && item.layer === 'body' && item.blockId === 'p0')
    expect(lines && lines.length).toBeGreaterThan(1)
  })

  it('repeats a table header on the next page', () => {
    const document = linedDocument([])
    const rows = [
      {
        id: 'header',
        header: true,
        cells: [{ id: 'h', blocks: [paragraph('Item', { styleId: 'normal' }, { id: 'hp' })], colSpan: 1, rowSpan: 1, properties: {} }],
      },
      ...Array.from({ length: 40 }, (_, index) => ({
        id: `r${index}`,
        header: false,
        cells: [{ id: `c${index}`, blocks: [paragraph(`Row ${index}`, { styleId: 'normal' }, { id: `cp${index}` })], colSpan: 1, rowSpan: 1, properties: {} }],
      })),
    ]
    document.sections[0]!.blocks = [
      {
        type: 'table',
        id: 'table',
        properties: { borders: true, headerRow: true },
        rows,
      },
    ]
    const laid = paginate(document, measurer)
    expect(laid.pages.length).toBeGreaterThan(1)
    const pageTwo = laid.pages[1]?.items.filter((item) => item.kind === 'line').map((item) => (item.kind === 'line' ? item.text : ''))
    expect(pageTwo).toContain('Item')
    expect(pageTwo?.some((text) => text.startsWith('Row'))).toBe(true)
  })

  it('moves an image that does not fit onto the next page', () => {
    const geometry = sectionGeometry(linedDocument(['x']).sections[0]!.properties)
    const lines = Math.floor((geometry.contentHeight - 100) / 20)
    const document = linedDocument(Array.from({ length: lines }, () => 'Line'))
    document.sections[0]!.blocks.push({
      type: 'image',
      id: 'img',
      src: 'data:image/png;base64,aaaa',
      alt: 'Chart of results',
      width: px(200),
      height: px(400),
      layout: 'topAndBottom',
      caption: 'Results',
    })
    const laid = paginate(document, measurer)
    expect(laid.pages.length).toBeGreaterThan(1)
    expect(laid.pages[0]?.items.some((item) => item.kind === 'image')).toBe(false)
    expect(laid.pages.at(-1)?.items.some((item) => item.kind === 'image' && item.alt === 'Chart of results')).toBe(true)
  })

  it('places a footnote on the page that references it', () => {
    const document = linedDocument([])
    document.sections[0]!.blocks = [
      paragraph('', { styleId: 'normal' }, {
        id: 'p0',
        inlines: [
          { type: 'text', id: 't', text: 'Claim', properties: {} },
          { type: 'footnoteRef', id: 'fr', noteId: 'n1' },
        ],
      }),
    ]
    document.footnotes = [{ id: 'n1', blocks: [paragraph('From the archive', { styleId: 'normal' }, { id: 'np' })] }]
    const laid = paginate(document, measurer)
    expect(laid.pages[0]?.footnotes.some((line) => line.text.includes('From the archive'))).toBe(true)
  })

  it('flows two columns before opening another page', () => {
    const geometry = sectionGeometry(linedDocument(['x']).sections[0]!.properties)
    const perPage = Math.floor(geometry.contentHeight / 20)
    const document = linedDocument(Array.from({ length: perPage + 4 }, (_, index) => `C${index}`))
    document.sections[0]!.properties.columns = { count: 2, gap: px(24), separator: false }
    const laid = paginate(document, measurer)
    expect(laid.pages).toHaveLength(1)
    const xs = laid.pages[0]?.items.filter((item) => item.kind === 'line' && item.layer === 'body').map((item) => item.x) ?? []
    expect(new Set(xs.map((value) => Math.round(value))).size).toBe(2)
  })

  it('carries a watermark onto the page', () => {
    const document = linedDocument(['Draft body'])
    document.sections[0]!.properties.watermark = { text: 'DRAFT' }
    document.sections[0]!.properties.pageBorder = true
    const laid = paginate(document, measurer)
    expect(laid.pages[0]?.watermark?.text).toBe('DRAFT')
    expect(laid.pages[0]?.pageBorder).toBe(true)
  })
})
