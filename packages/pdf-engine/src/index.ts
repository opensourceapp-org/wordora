import type { LaidDocument, LaidLine, LaidPage, Measurer } from '@wordora/document-layout'
import { paginate } from '@wordora/document-layout'
import type { CompatibilityReport, WordoraDocument } from '@wordora/document-model'
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from 'pdf-lib'

export interface PdfExport {
  data: Uint8Array
  report: CompatibilityReport
  layout: LaidDocument
}

export async function exportPdf(document: WordoraDocument, measurer?: Measurer): Promise<PdfExport> {
  const layout = paginate(document, measurer)
  const pdf = await PDFDocument.create()
  const fonts = {
    times: await pdf.embedFont(StandardFonts.TimesRoman),
    timesBold: await pdf.embedFont(StandardFonts.TimesRomanBold),
    timesItalic: await pdf.embedFont(StandardFonts.TimesRomanItalic),
    helvetica: await pdf.embedFont(StandardFonts.Helvetica),
    helveticaBold: await pdf.embedFont(StandardFonts.HelveticaBold),
    courier: await pdf.embedFont(StandardFonts.Courier),
  }
  let replaced = false
  const note = () => {
    replaced = true
  }
  for (const laid of layout.pages) {
    const page = pdf.addPage([pxToPt(laid.width), pxToPt(laid.height)])
    if (laid.pageBorder) {
      page.drawRectangle({
        x: 18,
        y: 18,
        width: pxToPt(laid.width) - 36,
        height: pxToPt(laid.height) - 36,
        borderColor: rgb(0.78, 0.77, 0.73),
        borderWidth: 0.6,
      })
    }
    if (laid.watermark) {
      const safe = winAnsi(laid.watermark.text, note)
      page.drawText(safe, {
        x: pxToPt(laid.width) * 0.2,
        y: pxToPt(laid.height) * 0.45,
        size: 42,
        font: fonts.times,
        color: rgb(0.78, 0.77, 0.73),
        rotate: degrees(32),
        opacity: 0.8,
      })
    }
    for (const item of laid.items) {
      if (item.kind !== 'rect') continue
      page.drawRectangle({
        x: pxToPt(item.x),
        y: pxToPt(laid.height - item.y - item.height),
        width: Math.max(0, pxToPt(item.width)),
        height: Math.max(0, pxToPt(item.height)),
        borderColor: item.stroke ? hex(item.stroke) : undefined,
        borderWidth: item.stroke ? 0.4 : 0,
        color: item.fill ? hex(item.fill) : undefined,
      })
    }
    for (const item of laid.items) if (item.kind === 'line') drawLine(page, laid, item, fonts, note)
    for (const item of laid.footnotes) drawLine(page, laid, item, fonts, note)
    if (laid.pageNumber) {
      page.drawText(winAnsi(laid.pageNumber.text, note), {
        x: pxToPt(laid.pageNumber.x),
        y: pxToPt(laid.height - laid.pageNumber.y - laid.pageNumber.font.sizePx),
        size: pxToPt(laid.pageNumber.font.sizePx),
        font: fonts.times,
        color: hex('#6d6c66'),
      })
    }
  }
  const issues: CompatibilityReport['issues'] = []
  if (replaced) {
    issues.push({
      level: 'warning',
      code: 'pdf-charset',
      feature: 'PDF text',
      message: 'Some characters were replaced because this PDF uses standard fonts with a limited character set.',
    })
  }
  if (layout.pages.some((page) => page.items.some((item) => item.kind === 'image'))) {
    issues.push({
      level: 'warning',
      code: 'pdf-images',
      feature: 'Images',
      message: 'Images remain in the Wordora document. This PDF export does not embed them yet.',
    })
  }
  return {
    data: await pdf.save(),
    layout,
    report: {
      direction: 'export',
      format: 'pdf',
      issues,
      preserved: ['pages', 'text', 'tables', 'headers', 'page-numbers'],
      generatedAt: new Date().toISOString(),
    },
  }
}

function drawLine(page: PDFPage, laid: LaidPage, item: LaidLine, fonts: Record<string, PDFFont>, note: () => void) {
  const text = winAnsi(item.text, note)
  if (!text) return
  page.drawText(text, {
    x: pxToPt(item.x),
    y: pxToPt(laid.height - item.y - item.font.sizePx * 0.8),
    size: Math.max(1, pxToPt(item.font.sizePx)),
    font: pickFont(item.font.family, item.font.weight, item.font.italic, fonts),
    color: hex(item.font.color || '#1c1c1a'),
  })
}

function pxToPt(value: number): number {
  return (value * 72) / 96
}

function hex(value: string) {
  const match = /^#?([0-9a-f]{6})$/i.exec(value.trim())
  const raw = match?.[1] ?? '1c1c1a'
  return rgb(
    Number.parseInt(raw.slice(0, 2), 16) / 255,
    Number.parseInt(raw.slice(2, 4), 16) / 255,
    Number.parseInt(raw.slice(4, 6), 16) / 255,
  )
}

function pickFont(family: string, weight: number, italic: boolean, fonts: Record<string, PDFFont>): PDFFont {
  const name = family.toLowerCase()
  if (name.includes('courier') || name.includes('mono') || name.includes('consolas')) return fonts.courier!
  if (name.includes('arial') || name.includes('helvetica') || name.includes('inter') || name.includes('calibri')) {
    return weight >= 600 ? fonts.helveticaBold! : fonts.helvetica!
  }
  if (weight >= 600) return fonts.timesBold!
  if (italic) return fonts.timesItalic!
  return fonts.times!
}

function winAnsi(text: string, note: () => void): string {
  let output = ''
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    if (code >= 32 && code <= 126) output += char
    else if (code === 160) output += ' '
    else {
      note()
      output += '?'
    }
  }
  return output
}
