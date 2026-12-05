import type { Length } from './length'

export type Alignment = 'left' | 'center' | 'right' | 'justify'

export type PaperName = 'a4' | 'letter' | 'legal' | 'a3' | 'tabloid' | 'custom'

export type PageNumberPosition =
  | 'header-left'
  | 'header-center'
  | 'header-right'
  | 'footer-left'
  | 'footer-center'
  | 'footer-right'

export type PageNumberFormat = 'decimal' | 'lower-roman' | 'upper-roman'

export interface LineSpacing {
  rule: 'auto' | 'exact' | 'atLeast'
  /** Multiple of the font size when rule is auto. A length in the value field is unused. */
  multiple?: number
  value?: Length
}

export interface ParagraphProperties {
  styleId?: string
  alignment?: Alignment
  lineSpacing?: LineSpacing
  spaceBefore?: Length
  spaceAfter?: Length
  indentLeft?: Length
  indentRight?: Length
  firstLine?: Length
  hanging?: Length
  pageBreakBefore?: boolean
  outlineLevel?: number
  shading?: string
}

export interface RunProperties {
  bold?: boolean
  italic?: boolean
  underline?: boolean
  strike?: boolean
  superscript?: boolean
  subscript?: boolean
  fontFamily?: string
  fontSize?: Length
  color?: string
  highlight?: string
  characterSpacing?: Length
  smallCaps?: boolean
}

export interface StyleDefinition {
  id: string
  name: string
  type: 'paragraph' | 'character' | 'table'
  basedOn?: string
  next?: string
  quickStyle: boolean
  paragraph: ParagraphProperties
  run: RunProperties
}

export interface NumberingLevel {
  format: 'bullet' | 'decimal' | 'lower-alpha' | 'upper-alpha' | 'lower-roman' | 'upper-roman'
  text: string
  indentLeft: Length
  hanging: Length
}

export interface NumberingDefinition {
  id: string
  levels: NumberingLevel[]
}

export interface PageSetup {
  paper: PaperName
  width: Length
  height: Length
  orientation: 'portrait' | 'landscape'
}

export interface MarginSet {
  top: Length
  right: Length
  bottom: Length
  left: Length
  header: Length
  footer: Length
}

export interface ColumnSetup {
  count: number
  gap: Length
  separator: boolean
}

export interface PageNumberSetup {
  enabled: boolean
  position: PageNumberPosition
  startAt: number
  format: PageNumberFormat
}

export interface SectionProperties {
  page: PageSetup
  margins: MarginSet
  columns: ColumnSetup
  pageNumbers: PageNumberSetup
  differentFirstPage: boolean
  differentOddEven: boolean
  watermark?: { text: string; color?: string }
  pageBorder: boolean
}

export interface TextInline {
  type: 'text'
  id: string
  text: string
  properties: RunProperties
}

export interface HyperlinkInline {
  type: 'hyperlink'
  id: string
  href: string
  tooltip?: string
  children: TextInline[]
}

export interface TabInline {
  type: 'tab'
  id: string
}

export interface BreakInline {
  type: 'break'
  id: string
  kind: 'line' | 'page'
}

export interface FootnoteRefInline {
  type: 'footnoteRef'
  id: string
  noteId: string
}

export interface FieldInline {
  type: 'field'
  id: string
  fieldType: 'page' | 'numPages' | 'date' | 'title'
}

export type InlineNode =
  | TextInline
  | HyperlinkInline
  | TabInline
  | BreakInline
  | FootnoteRefInline
  | FieldInline

export interface NumberingRef {
  definitionId: string
  level: number
  /** When set, this paragraph restarts the counter at this value. */
  start?: number
}

export interface ParagraphBlock {
  type: 'paragraph'
  id: string
  properties: ParagraphProperties
  inlines: InlineNode[]
  numbering?: NumberingRef
}

export interface CellProperties {
  background?: string
  verticalAlign?: 'top' | 'center' | 'bottom'
  textAlign?: Alignment
  width?: Length
}

export interface TableCell {
  id: string
  blocks: BlockNode[]
  colSpan: number
  rowSpan: number
  properties: CellProperties
}

export interface TableRow {
  id: string
  header: boolean
  cells: TableCell[]
}

export interface TableProperties {
  alignment?: Alignment
  borders: boolean
  headerRow: boolean
  styleId?: string
}

export interface TableBlock {
  type: 'table'
  id: string
  properties: TableProperties
  rows: TableRow[]
}

export type ImageLayout = 'inline' | 'topAndBottom' | 'square-left' | 'square-right'

export interface ImageBlock {
  type: 'image'
  id: string
  src: string
  alt: string
  title?: string
  width?: Length
  height?: Length
  layout: ImageLayout
  caption?: string
}

export interface PageBreakBlock {
  type: 'pageBreak'
  id: string
}

export interface SectionBreakBlock {
  type: 'sectionBreak'
  id: string
}

export type BlockNode = ParagraphBlock | TableBlock | ImageBlock | PageBreakBlock | SectionBreakBlock

export interface HeaderFooter {
  id: string
  blocks: BlockNode[]
}

export interface Section {
  id: string
  properties: SectionProperties
  blocks: BlockNode[]
  header: HeaderFooter
  footer: HeaderFooter
  firstHeader?: HeaderFooter
  firstFooter?: HeaderFooter
  evenHeader?: HeaderFooter
  evenFooter?: HeaderFooter
}

export interface Note {
  id: string
  blocks: ParagraphBlock[]
}

export interface CommentMessage {
  id: string
  author: string
  createdAt: string
  body: string
}

export interface CommentThread {
  id: string
  blockId: string
  quote: string
  resolved: boolean
  orphan: boolean
  comments: CommentMessage[]
}

export interface Bookmark {
  id: string
  name: string
  blockId: string
}

export interface DocumentMetadata {
  title: string
  creator: string
  description: string
  subject: string
  keywords: string[]
  createdAt: string
  updatedAt: string
  revision: number
  language: string
}

export interface DocumentTheme {
  id: string
  name: string
  headingColor: string
  accentColor: string
  fontFamily: string
  headingFamily: string
}

export type CompatibilityLevel = 'info' | 'warning' | 'unsupported'

export interface CompatibilityIssue {
  level: CompatibilityLevel
  code: string
  feature: string
  message: string
  path?: string
}

export type CompatibilityFormat =
  | 'doc'
  | 'docx'
  | 'docm'
  | 'dotx'
  | 'dotm'
  | 'odt'
  | 'ott'
  | 'fodt'
  | 'sxw'
  | 'uot'
  | 'rtf'
  | 'text'
  | 'html'
  | 'xml'
  | 'markdown'
  | 'epub'
  | 'pdf'
  | 'wordora'

export interface CompatibilityReport {
  direction: 'import' | 'export'
  format: CompatibilityFormat
  issues: CompatibilityIssue[]
  preserved: string[]
  generatedAt: string
}

export interface WordoraDocument {
  schemaVersion: 1
  id: string
  metadata: DocumentMetadata
  theme: DocumentTheme
  styles: StyleDefinition[]
  numbering: NumberingDefinition[]
  sections: Section[]
  footnotes: Note[]
  endnotes: Note[]
  comments: CommentThread[]
  bookmarks: Bookmark[]
  compatibility?: CompatibilityReport
}

export interface DocumentOperationMap {
  'replace-text': {
    type: 'replace-text'
    blockId: string
    from: number
    to: number
    text: string
  }
  'insert-text': {
    type: 'insert-text'
    blockId: string
    offset: number
    text: string
  }
  'format-text': {
    type: 'format-text'
    blockId: string
    from: number
    to: number
    properties: RunProperties
  }
  'insert-blocks': {
    type: 'insert-blocks'
    afterBlockId: string | null
    sectionId?: string
    blocks: BlockNode[]
  }
  'replace-block': {
    type: 'replace-block'
    blockId: string
    blocks: BlockNode[]
  }
  'add-comment': {
    type: 'add-comment'
    blockId: string
    quote: string
    body: string
    author: string
  }
  'update-section': {
    type: 'update-section'
    sectionId: string
    properties: SectionProperties
  }
}

export type DocumentOperation = DocumentOperationMap[keyof DocumentOperationMap]

export interface ApplyResult {
  document: WordoraDocument
  warnings: string[]
}
