import { createDocument, paragraph, px, type WordoraDocument } from '@wordora/document-model'
import { createFixedMeasurer, sectionGeometry } from '@wordora/document-layout'
import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { exportPdf } from './index'

function lined(count: number): WordoraDocument {
  const document = createDocument('PDF')
  document.styles = document.styles.map((style) =>
    style.id === 'normal'
      ? { ...style, paragraph: { ...style.paragraph, lineSpacing: { rule: 'exact', value: px(20) }, spaceBefore: px(0), spaceAfter: px(0) } }
      : style,
  )
  document.sections[0]!.blocks = Array.from({ length: count }, (_, index) => paragraph(`Line ${index}`, { styleId: 'normal' }, { id: `p${index}` }))
  document.sections[0]!.properties.pageNumbers.enabled = true
  return document
}

describe('pdf engine', () => {
  it('writes one PDF page per laid-out page', async () => {
    const document = lined(1)
    const geometry = sectionGeometry(document.sections[0]!.properties)
    const perPage = Math.floor(geometry.contentHeight / 20)
    document.sections[0]!.blocks = Array.from({ length: perPage + 3 }, (_, index) => paragraph(`Line ${index}`, { styleId: 'normal' }, { id: `p${index}` }))
    const exported = await exportPdf(document, createFixedMeasurer(10))
    expect(exported.data.slice(0, 5)).toEqual(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))
    const loaded = await PDFDocument.load(exported.data)
    expect(loaded.getPageCount()).toBe(exported.layout.pages.length)
    expect(loaded.getPageCount()).toBe(2)
  })
})
