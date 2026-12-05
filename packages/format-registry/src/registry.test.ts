import { describe, expect, it } from 'vitest'
import { FORMATS, formatForFilename, refusalMessage } from './index'

describe('format registry', () => {
  it('recognises every required extension and refuses binary Word and PDF import', () => {
    expect(formatForFilename('Quarterly.DOCX')?.id).toBe('docx')
    expect(formatForFilename('notes.markdown')?.id).toBe('markdown')
    expect(formatForFilename('page.HTM')?.id).toBe('html')
    expect(formatForFilename('letter.wordora.json')?.id).toBe('wordora')
    expect(formatForFilename('legacy.doc')?.import).toBe('none')
    expect(formatForFilename('scan.pdf')?.import).toBe('none')
    expect(formatForFilename('scan.pdf')?.export).toBe('partial')
    expect(formatForFilename('book.epub')?.import).toBe('none')
    expect(FORMATS.map((format) => format.id)).toEqual(
      expect.arrayContaining(['doc', 'docx', 'docm', 'dotx', 'dotm', 'odt', 'ott', 'fodt', 'sxw', 'uot', 'rtf', 'txt', 'html', 'xml', 'markdown', 'epub', 'pdf', 'wordora']),
    )
  })

  it('does not describe an untested format as a finished round trip', () => {
    const doc = formatForFilename('old.doc')
    expect(doc?.roundTrip).not.toBe('subset')
    expect(refusalMessage(doc!)).toMatch(/binary/i)
    expect(FORMATS.find((format) => format.id === 'docx')?.roundTrip).toBe('subset')
  })
})
