import {
  blockPlainText,
  lengthToPx,
  paragraphPlainText,
  resolveStyle,
  type BlockNode,
  type ImageBlock,
  type ParagraphBlock,
  type Section,
  type SectionProperties,
  type TableBlock,
  type WordoraDocument,
} from '@wordora/document-model'
import { createApproximateMeasurer, shapeText, type FontPaint, type Measurer, type ShapedLine } from './measure'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface LaidLine {
  kind: 'line'
  layer: 'header' | 'body' | 'footer' | 'footnote'
  x: number
  y: number
  width: number
  height: number
  text: string
  font: FontPaint
  align: 'left' | 'center' | 'right' | 'justify'
  blockId: string
  start: number
  end: number
}

export interface LaidImage {
  kind: 'image'
  layer: 'body'
  x: number
  y: number
  width: number
  height: number
  src: string
  alt: string
  blockId: string
}

export interface LaidRect {
  kind: 'rect'
  layer: 'body' | 'header' | 'footer'
  x: number
  y: number
  width: number
  height: number
  fill?: string
  stroke?: string
  blockId: string
}

export type LaidItem = LaidLine | LaidImage | LaidRect

export interface LaidPage {
  index: number
  numberLabel: string
  sectionId: string
  width: number
  height: number
  content: Rect
  items: LaidItem[]
  footnotes: LaidLine[]
  pageNumber?: { text: string; x: number; y: number; align: 'left' | 'center' | 'right'; font: FontPaint }
  watermark?: { text: string; color: string }
  pageBorder: boolean
  flowHeight: number
}

export interface PageBreakHint {
  pageIndex: number
  blockId: string
  textOffset: number
}

export interface LaidDocument {
  pages: LaidPage[]
  hints: PageBreakHint[]
  warnings: string[]
}

export interface SectionGeometry {
  width: number
  height: number
  marginTop: number
  marginRight: number
  marginBottom: number
  marginLeft: number
  contentWidth: number
  contentHeight: number
}

export function sectionGeometry(properties: SectionProperties): SectionGeometry {
  let width = lengthToPx(properties.page.width)
  let height = lengthToPx(properties.page.height)
  if (properties.page.orientation === 'landscape') {
    const swap = width
    width = height
    height = swap
  }
  const marginTop = lengthToPx(properties.margins.top)
  const marginRight = lengthToPx(properties.margins.right)
  const marginBottom = lengthToPx(properties.margins.bottom)
  const marginLeft = lengthToPx(properties.margins.left)
  return {
    width,
    height,
    marginTop,
    marginRight,
    marginBottom,
    marginLeft,
    contentWidth: Math.max(32, width - marginLeft - marginRight),
    contentHeight: Math.max(32, height - marginTop - marginBottom),
  }
}

const MAX_PAGES = 400

export function paginate(document: WordoraDocument, measurer: Measurer = createApproximateMeasurer()): LaidDocument {
  const engine = new Paginator(document, measurer)
  return engine.run()
}

class Paginator {
  private readonly pages: LaidPage[] = []
  private readonly hints: PageBreakHint[] = []
  private readonly warnings: string[] = []
  private readonly counters = new Map<string, number[]>()
  private page!: LaidPage
  private columns: Rect[] = []
  private columnIndex = 0
  private y = 0
  private footnoteReserve = 0
  private floatUntil = 0
  private floatWidth = 0
  private floatSide: 'left' | 'right' | null = null
  private sectionPage = 0
  private placedOnPage = false

  constructor(
    private readonly document: WordoraDocument,
    private readonly measurer: Measurer,
  ) {}

  run(): LaidDocument {
    if (this.document.sections.length === 0) {
      this.warnings.push('The document has no sections.')
      return { pages: [], hints: [], warnings: this.warnings }
    }
    for (const section of this.document.sections) {
      this.openPage(section)
      for (const block of section.blocks) {
        if (this.pages.length >= MAX_PAGES) {
          this.warnings.push('Pagination stopped after 400 pages.')
          return this.finish()
        }
        this.placeBlock(section, block)
      }
    }
    return this.finish()
  }

  private finish(): LaidDocument {
    this.updateFlowHeight()
    return { pages: this.pages, hints: this.hints, warnings: this.warnings }
  }

  private openPage(section: Section) {
    const continuing = Boolean(this.page && this.page.sectionId === section.id)
    if (this.page) this.updateFlowHeight()
    this.sectionPage = continuing ? this.sectionPage + 1 : 0
    const geometry = sectionGeometry(section.properties)
    const content: Rect = {
      x: geometry.marginLeft,
      y: geometry.marginTop,
      width: geometry.contentWidth,
      height: geometry.contentHeight,
    }
    const count = Math.max(1, Math.min(4, section.properties.columns.count || 1))
    const gap = lengthToPx(section.properties.columns.gap)
    const columnWidth = (content.width - gap * (count - 1)) / count
    this.columns = Array.from({ length: count }, (_, index) => ({
      x: content.x + index * (columnWidth + gap),
      y: content.y,
      width: columnWidth,
      height: content.height,
    }))
    this.columnIndex = 0
    this.footnoteReserve = 0
    this.floatUntil = 0
    this.floatWidth = 0
    this.floatSide = null
    this.placedOnPage = false
    const label = formatPageNumber(section.properties.pageNumbers.startAt + this.sectionPage, section.properties.pageNumbers.format)
    this.page = {
      index: this.pages.length,
      numberLabel: label,
      sectionId: section.id,
      width: geometry.width,
      height: geometry.height,
      content,
      items: [],
      footnotes: [],
      watermark: section.properties.watermark
        ? { text: section.properties.watermark.text, color: section.properties.watermark.color ?? '#c8c4ba' }
        : undefined,
      pageBorder: section.properties.pageBorder,
      flowHeight: 0,
    }
    if (section.properties.pageNumbers.enabled) {
      this.page.pageNumber = this.pageNumberMark(section, label)
    }
    this.paintStory(section, 'header')
    this.paintStory(section, 'footer')
    if (section.properties.pageBorder) {
      this.page.items.push({
        kind: 'rect',
        layer: 'body',
        x: geometry.marginLeft / 2,
        y: geometry.marginTop / 2,
        width: geometry.width - geometry.marginLeft,
        height: geometry.height - geometry.marginTop,
        stroke: '#c8c4ba',
        blockId: section.id,
      })
    }
    this.y = content.y
    this.pages.push(this.page)
  }

  private pageNumberMark(section: Section, label: string): LaidPage['pageNumber'] {
    const position = section.properties.pageNumbers.position
    const font = this.chromeFont()
    const geometry = sectionGeometry(section.properties)
    const align = position.endsWith('left') ? 'left' : position.endsWith('right') ? 'right' : 'center'
    const y = position.startsWith('header')
      ? lengthToPx(section.properties.margins.header)
      : geometry.height - lengthToPx(section.properties.margins.footer) - font.sizePx
    const width = this.measurer.measure(label, font)
    const x = align === 'left' ? geometry.marginLeft : align === 'right' ? geometry.width - geometry.marginRight - width : (geometry.width - width) / 2
    return { text: label, x, y, align, font }
  }

  private continuePage() {
    const section = this.document.sections.find((item) => item.id === this.page.sectionId) ?? this.document.sections[0]!
    this.openPage(section)
  }

  private chromeFont(): FontPaint {
    return {
      family: 'Georgia',
      sizePx: 12,
      weight: 400,
      italic: false,
      letterSpacingPx: 0,
      color: '#6d6c66',
      underline: false,
      strike: false,
    }
  }

  private paintStory(section: Section, kind: 'header' | 'footer') {
    const story = pickStory(section, kind, this.sectionPage)
    const text = story.blocks.map((block) => blockPlainText(block)).join(' ').trim()
    if (!text) return
    const geometry = sectionGeometry(section.properties)
    const font = this.chromeFont()
    const y = kind === 'header'
      ? lengthToPx(section.properties.margins.header)
      : geometry.height - lengthToPx(section.properties.margins.footer) - font.sizePx
    this.page.items.push({
      kind: 'line',
      layer: kind,
      x: geometry.marginLeft,
      y,
      width: geometry.contentWidth,
      height: font.sizePx,
      text,
      font,
      align: 'left',
      blockId: story.id,
      start: 0,
      end: text.length,
    })
  }

  private updateFlowHeight() {
    const body = this.page.items.filter((item) => item.layer === 'body' && item.kind !== 'rect')
    if (body.length === 0) {
      this.page.flowHeight = 0
      return
    }
    const bottom = Math.max(...body.map((item) => item.y + item.height))
    this.page.flowHeight = Math.max(0, bottom - this.page.content.y)
  }

  private column(): Rect {
    return this.columns[this.columnIndex] ?? this.columns[0]!
  }

  private bottom(): number {
    return this.column().y + this.column().height - this.footnoteReserve
  }

  private atTop(): boolean {
    return !this.placedOnPage && Math.abs(this.y - this.column().y) < 0.5 && this.columnIndex === 0
  }

  private advance() {
    if (this.columnIndex + 1 < this.columns.length) {
      this.columnIndex += 1
      this.y = this.column().y
      this.floatSide = null
      this.floatUntil = 0
      return
    }
    this.continuePage()
  }

  private ensure(height: number) {
    if (this.y + height <= this.bottom() + 0.5) return
    if (!this.placedOnPage && this.columnIndex === 0) {
      this.warnings.push('A block is taller than the page and was placed anyway.')
      return
    }
    this.advance()
  }

  private placeBlock(section: Section, block: BlockNode) {
    if (block.type === 'pageBreak') {
      this.advance()
      return
    }
    if (block.type === 'sectionBreak') return
    if (block.type === 'paragraph') {
      this.placeParagraph(block)
      return
    }
    if (block.type === 'image') {
      this.placeImage(block)
      return
    }
    if (block.type === 'table') {
      this.placeTable(section, block)
    }
  }

  private fontOf(style: ReturnType<typeof resolveStyle>): FontPaint {
    return {
      family: style.fontFamily,
      sizePx: style.superscript || style.subscript ? style.fontSizePx * 0.7 : style.fontSizePx,
      weight: style.bold ? 700 : 400,
      italic: style.italic,
      letterSpacingPx: style.letterSpacingPx,
      color: style.color,
      underline: style.underline,
      strike: style.strike,
      highlight: style.highlight,
    }
  }

  private measure(text: string, font: FontPaint): number {
    return this.measurer.measure(text, font)
  }

  private placeParagraph(block: ParagraphBlock) {
    const style = resolveStyle(this.document.styles, block.properties, {})
    if (style.pageBreakBefore && !this.atTop()) this.advance()
    const noteIds = block.inlines.filter((inline) => inline.type === 'footnoteRef').map((inline) => inline.noteId)
    const noteHeight = this.notesHeight(noteIds)
    const font = this.fontOf(style)
    const marker = this.markerFor(block)
    const markerWidth = marker ? this.measure(`${marker} `, font) : 0
    const available = () => {
      const floated = this.y < this.floatUntil && this.floatSide ? this.floatWidth + 12 : 0
      return Math.max(16, this.column().width - style.indentLeftPx - style.indentRightPx - floated)
    }
    const text = paragraphPlainText(block)
    const firstWidth = Math.max(16, available() - style.firstLinePx - markerWidth + style.hangingPx)
    const restWidth = Math.max(16, available() - markerWidth)
    let lines = this.shapeParagraph(text, font, firstWidth, restWidth)
    const blockHeight = (this.atTop() ? 0 : style.spaceBeforePx) + lines.length * style.lineHeightPx + noteHeight
    if (this.y + blockHeight > this.bottom() + 0.5 && this.placedOnPage && lines.length > 0) {
      const room = this.bottom() - this.y
      if (room < style.lineHeightPx + noteHeight) this.advance()
    }
    if (!this.atTop() && style.spaceBeforePx > 0) {
      if (this.y + style.spaceBeforePx + style.lineHeightPx > this.bottom() && this.placedOnPage) this.advance()
      if (!this.atTop()) this.y += style.spaceBeforePx
    }
    lines = this.shapeParagraph(text, font, Math.max(16, available() - style.firstLinePx - markerWidth + style.hangingPx), Math.max(16, available()))
    lines.forEach((line, lineIndex) => {
      this.ensure(style.lineHeightPx)
      if (this.pageJustOpened()) {
        this.hints.push({ pageIndex: this.page.index, blockId: block.id, textOffset: line.start })
      }
      const floated = this.y < this.floatUntil && this.floatSide ? this.floatWidth + 12 : 0
      const extraIndent = lineIndex === 0 ? style.firstLinePx - style.hangingPx : 0
      const left = this.column().x + style.indentLeftPx + Math.max(0, extraIndent) + (this.floatSide === 'left' && floated ? floated : 0)
      const rightLimit = this.column().x + this.column().width - style.indentRightPx - (this.floatSide === 'right' && floated ? floated : 0)
      const lineWidth = line.width + (lineIndex === 0 ? markerWidth : 0)
      let x = left
      if (style.alignment === 'center') x = left + Math.max(0, (rightLimit - left - lineWidth) / 2)
      if (style.alignment === 'right') x = rightLimit - lineWidth
      if (lineIndex === 0 && marker) {
        this.page.items.push(this.lineItem(marker, font, x, style.lineHeightPx, block.id, 0, marker.length, 'left'))
        x += markerWidth
      }
      this.page.items.push(this.lineItem(line.text, font, x, style.lineHeightPx, block.id, line.start, line.end, style.alignment))
      this.y += style.lineHeightPx
      this.placedOnPage = true
    })
    this.y += style.spaceAfterPx
    if (noteIds.length > 0) this.placeNotes(noteIds, font)
  }

  private shapeParagraph(text: string, font: FontPaint, firstWidth: number, restWidth: number): ShapedLine[] {
    const measure = (value: string) => this.measure(value, font)
    if (Math.abs(firstWidth - restWidth) < 0.5) return shapeText(text, firstWidth, measure)
    const first = shapeText(text, firstWidth, measure)
    if (first.length <= 1) return first
    const consumed = first[0]?.end ?? 0
    const rest = shapeText(text.slice(consumed).replace(/^\s+/, ''), restWidth, measure).map((line) => ({
      ...line,
      start: line.start + consumed,
      end: line.end + consumed,
    }))
    return [first[0]!, ...rest]
  }

  private lineItem(
    text: string,
    font: FontPaint,
    x: number,
    height: number,
    blockId: string,
    start: number,
    end: number,
    align: LaidLine['align'],
  ): LaidLine {
    return {
      kind: 'line',
      layer: 'body',
      x,
      y: this.y,
      width: this.measure(text, font),
      height,
      text,
      font,
      align,
      blockId,
      start,
      end,
    }
  }

  private pageJustOpened(): boolean {
    return this.page.index > 0 && !this.placedOnPage && this.columnIndex === 0
  }

  private markerFor(block: ParagraphBlock): string | null {
    if (!block.numbering) return null
    const definition = this.document.numbering.find((item) => item.id === block.numbering?.definitionId)
    const level = definition?.levels[block.numbering.level] ?? definition?.levels[0]
    if (!level) return '•'
    const key = block.numbering.definitionId
    const counters = this.counters.get(key) ?? []
    const restart = block.numbering.start
    counters[block.numbering.level] = restart != null ? restart : (counters[block.numbering.level] ?? 0) + 1
    for (let index = block.numbering.level + 1; index < counters.length; index += 1) counters[index] = 0
    this.counters.set(key, counters)
    if (level.format === 'bullet') return level.text
    const value = counters[block.numbering.level] ?? 1
    if (level.format === 'decimal') return `${value}.`
    if (level.format === 'lower-alpha' || level.format === 'upper-alpha') {
      const letter = String.fromCharCode(64 + ((value - 1) % 26) + 1)
      return level.format === 'lower-alpha' ? `${letter.toLowerCase()}.` : `${letter}.`
    }
    const roman = toRoman(value)
    return level.format === 'lower-roman' ? `${roman.toLowerCase()}.` : `${roman}.`
  }

  private notesHeight(noteIds: string[]): number {
    if (noteIds.length === 0) return 0
    return 14 + noteIds.length * 16
  }

  private placeNotes(noteIds: string[], font: FontPaint) {
    const notes = noteIds
      .map((id) => this.document.footnotes.find((note) => note.id === id))
      .filter((note): note is NonNullable<typeof note> => Boolean(note))
    if (notes.length === 0) return
    this.footnoteReserve += this.notesHeight(noteIds)
    const geometry = this.page.content
    let y = geometry.y + geometry.height - this.footnoteReserve + 8
    notes.forEach((note, index) => {
      const text = `${index + 1}. ${note.blocks.map((block) => paragraphPlainText(block)).join(' ')}`
      this.page.footnotes.push({
        kind: 'line',
        layer: 'footnote',
        x: geometry.x,
        y,
        width: geometry.width,
        height: 16,
        text,
        font: { ...font, sizePx: 10, color: '#3f3f3a' },
        align: 'left',
        blockId: note.id,
        start: 0,
        end: text.length,
      })
      y += 16
    })
  }

  private placeImage(block: ImageBlock) {
    const column = this.column()
    const width = Math.min(column.width, block.width ? lengthToPx(block.width) : Math.min(column.width, 420))
    const height = block.height ? lengthToPx(block.height) : Math.min(280, width * 0.66)
    const captionHeight = block.caption ? 18 : 0
    this.ensure(height + captionHeight)
    const side = block.layout === 'square-left' ? 'left' : block.layout === 'square-right' ? 'right' : null
    const x = side === 'right' ? column.x + column.width - width : column.x
    this.page.items.push({
      kind: 'image',
      layer: 'body',
      x,
      y: this.y,
      width,
      height,
      src: block.src,
      alt: block.alt,
      blockId: block.id,
    })
    if (this.pageJustOpened()) this.hints.push({ pageIndex: this.page.index, blockId: block.id, textOffset: 0 })
    if (block.caption) {
      const font = this.chromeFont()
      this.page.items.push({
        kind: 'line',
        layer: 'body',
        x,
        y: this.y + height,
        width,
        height: 18,
        text: block.caption,
        font,
        align: 'left',
        blockId: block.id,
        start: 0,
        end: block.caption.length,
      })
    }
    if (side) {
      this.floatSide = side
      this.floatWidth = width
      this.floatUntil = this.y + height + captionHeight
      this.placedOnPage = true
      return
    }
    this.y += height + captionHeight + 8
    this.placedOnPage = true
  }

  private placeTable(_section: Section, table: TableBlock) {
    if (table.rows.length === 0) return
    const column = this.column()
    const columns = Math.max(
      1,
      ...table.rows.map((row) => row.cells.reduce((sum, cell) => sum + Math.max(1, cell.colSpan), 0)),
    )
    const colWidth = column.width / columns
    const header = table.properties.headerRow || table.rows[0]?.header ? table.rows[0] : undefined
    const body = header ? table.rows.slice(1) : table.rows
    const drawRow = (row: TableBlock['rows'][number], repeated: boolean) => {
      const height = this.rowHeight(row, colWidth)
      this.ensure(height)
      if (this.pageJustOpened()) this.hints.push({ pageIndex: this.page.index, blockId: table.id, textOffset: 0 })
      let x = this.column().x
      for (const cell of row.cells) {
        const width = colWidth * Math.max(1, cell.colSpan)
        const text = cell.blocks.map((block) => blockPlainText(block)).join(' ')
        const style = resolveStyle(this.document.styles, cell.blocks.find((block) => block.type === 'paragraph')?.type === 'paragraph'
          ? (cell.blocks.find((block) => block.type === 'paragraph') as ParagraphBlock).properties
          : { styleId: 'normal' })
        const font = this.fontOf(style)
        this.page.items.push({
          kind: 'rect',
          layer: 'body',
          x,
          y: this.y,
          width,
          height,
          fill: cell.properties.background ?? (row.header || repeated ? '#f4f2ec' : undefined),
          stroke: table.properties.borders ? '#d9d6ce' : undefined,
          blockId: cell.id,
        })
        const lines = shapeText(text, Math.max(8, width - 8), (value) => this.measure(value, font))
        lines.forEach((line, index) => {
          this.page.items.push({
            kind: 'line',
            layer: 'body',
            x: x + 4,
            y: this.y + 4 + index * style.lineHeightPx,
            width: line.width,
            height: style.lineHeightPx,
            text: line.text,
            font,
            align: cell.properties.textAlign ?? 'left',
            blockId: cell.id,
            start: line.start,
            end: line.end,
          })
        })
        x += width
      }
      this.y += height
      this.placedOnPage = true
    }
    const placeHeader = () => {
      if (!header) return
      drawRow({ ...header, header: true }, true)
    }
    placeHeader()
    for (const row of body) {
      const height = this.rowHeight(row, colWidth)
      if (this.y + height > this.bottom() && this.placedOnPage) {
        this.advance()
        placeHeader()
      }
      drawRow(row, false)
    }
  }

  private rowHeight(row: TableBlock['rows'][number], colWidth: number): number {
    let tallest = 28
    for (const cell of row.cells) {
      const width = Math.max(8, colWidth * Math.max(1, cell.colSpan) - 8)
      const paragraphBlock = cell.blocks.find((block) => block.type === 'paragraph')
      const style = resolveStyle(
        this.document.styles,
        paragraphBlock && paragraphBlock.type === 'paragraph' ? paragraphBlock.properties : { styleId: 'normal' },
      )
      const font = this.fontOf(style)
      const text = cell.blocks.map((block) => blockPlainText(block)).join(' ')
      const lines = shapeText(text, width, (value) => this.measure(value, font))
      tallest = Math.max(tallest, lines.length * style.lineHeightPx + 8)
    }
    return tallest
  }
}

function pickStory(section: Section, kind: 'header' | 'footer', pageInSection: number) {
  const first = pageInSection === 0
  const even = (pageInSection + 1) % 2 === 0
  if (kind === 'header') {
    if (first && section.properties.differentFirstPage && section.firstHeader) return section.firstHeader
    if (even && section.properties.differentOddEven && section.evenHeader) return section.evenHeader
    return section.header
  }
  if (first && section.properties.differentFirstPage && section.firstFooter) return section.firstFooter
  if (even && section.properties.differentOddEven && section.evenFooter) return section.evenFooter
  return section.footer
}

function formatPageNumber(value: number, format: SectionProperties['pageNumbers']['format']): string {
  if (format === 'lower-roman') return toRoman(value).toLowerCase()
  if (format === 'upper-roman') return toRoman(value)
  return String(value)
}

function toRoman(value: number): string {
  const table: Array<[number, string]> = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ]
  let remaining = Math.max(1, value)
  let output = ''
  for (const [amount, glyph] of table) {
    while (remaining >= amount) {
      output += glyph
      remaining -= amount
    }
  }
  return output
}

export function pageTexts(page: LaidPage): string[] {
  return [
    ...page.items.filter((item) => item.kind === 'line').map((item) => item.text),
    ...page.footnotes.map((item) => item.text),
    page.pageNumber?.text ?? '',
  ].filter(Boolean)
}
