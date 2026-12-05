import {
  createDocument,
  mm,
  paragraph,
  pt,
  twip,
  type BlockNode,
  type CompatibilityIssue,
  type CompatibilityReport,
  type ParagraphBlock,
  type RunProperties,
  type SectionProperties,
  type WordoraDocument,
} from '@wordora/document-model'
import { createId, WordoraError } from '@wordora/shared'
import { DOMParser } from '@xmldom/xmldom'
import { strFromU8, unzipSync } from 'fflate'
import { attr, children, first, localName, textOf, type XmlNode } from './xml'

const MAX_COMPRESSED = 20_000_000
const MAX_UNCOMPRESSED = 40_000_000

const STYLE_FROM_WORD: Record<string, string> = {
  normal: 'normal',
  title: 'title',
  subtitle: 'subtitle',
  heading1: 'heading1',
  heading2: 'heading2',
  heading3: 'heading3',
  heading4: 'heading4',
  heading5: 'heading5',
  heading6: 'heading6',
}

const HIGHLIGHTS: Record<string, string> = {
  yellow: '#fff3a3',
  green: '#d9f2d9',
  cyan: '#d6e8fa',
  red: '#f8d6d2',
  darkyellow: '#f3e0c8',
  blue: '#d6e8fa',
  magenta: '#f3d6ef',
}

export interface DocxImport {
  document: WordoraDocument
  report: CompatibilityReport
}

export function importDocx(data: Uint8Array, now = new Date().toISOString()): DocxImport {
  if (data.byteLength > MAX_COMPRESSED) {
    throw new WordoraError('docx-too-large', 'This DOCX file is larger than 20 MB and was not opened.')
  }
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(new Uint8Array(data))
  } catch {
    throw new WordoraError('docx-invalid', 'This file is not a readable DOCX package.')
  }
  let total = 0
  for (const bytes of Object.values(files)) {
    total += bytes.byteLength
    if (total > MAX_UNCOMPRESSED) {
      throw new WordoraError('docx-too-large', 'Unpacked contents of this DOCX file exceed 40 MB.')
    }
  }
  if (files['EncryptionInfo'] || files['encryptionInfo']) {
    throw new WordoraError('docx-encrypted', 'This document is encrypted. Wordora cannot open password-protected DOCX files.')
  }

  const issues: CompatibilityIssue[] = []
  const preserved = new Set<string>(['metadata'])
  for (const path of Object.keys(files)) {
    const lower = path.toLowerCase()
    if (lower.endsWith('vbaproject.bin') || lower.includes('activex') || lower.endsWith('.bin') && lower.includes('embedding')) {
      issues.push({
        level: 'unsupported',
        code: 'macro',
        feature: 'Macros',
        message: `${path} was removed and was not executed.`,
        path,
      })
    }
  }

  const documentXml = files['word/document.xml']
  if (!documentXml) throw new WordoraError('docx-invalid', 'The DOCX package has no word/document.xml.')
  const documentNode = parseXml(strFromU8(documentXml))
  const body = findChild(documentNode, 'body')
  if (!body) throw new WordoraError('docx-invalid', 'The DOCX document has no body.')

  const relationships = readRelationships(files['word/_rels/document.xml.rels'])
  const footnotes = readNotes(files['word/footnotes.xml'])
  const base = createDocument(readCoreTitle(files['docProps/core.xml']) ?? 'Imported document', now)
  base.metadata.creator = readCore(files['docProps/core.xml'], 'creator') || base.metadata.creator
  base.metadata.description = readCore(files['docProps/core.xml'], 'description')
  base.metadata.subject = readCore(files['docProps/core.xml'], 'subject')

  const sections: WordoraDocument['sections'] = []
  let blocks: BlockNode[] = []
  let properties = base.sections[0]!.properties
  const pushSection = () => {
    const section = {
      ...base.sections[0]!,
      id: createId('sec'),
      properties,
      blocks: blocks.length > 0 ? blocks : [paragraph('', { styleId: 'normal' })],
      header: readReferencedStory(files, relationships, lastSect, 'header') ?? base.sections[0]!.header,
      footer: readReferencedStory(files, relationships, lastSect, 'footer') ?? base.sections[0]!.footer,
    }
    sections.push(section)
    blocks = []
  }
  let lastSect: XmlNode | undefined

  for (const child of children(body)) {
    const name = localName(child)
    if (name === 'sectpr') {
      lastSect = child
      properties = readSectionProperties(child)
      continue
    }
    if (name === 'p') {
      const sect = paragraphSect(child)
      const block = readParagraph(child, issues, preserved, relationships, files, footnotes.ids)
      if (block) blocks.push(...block)
      if (sect) {
        lastSect = sect
        properties = readSectionProperties(sect)
        pushSection()
        lastSect = undefined
      }
      continue
    }
    if (name === 'tbl') {
      blocks.push(readTable(child, issues, preserved, relationships, files, footnotes.ids))
      preserved.add('tables')
      continue
    }
    if (name === 'sdt') {
      issues.push({
        level: 'warning',
        code: 'content-control',
        feature: 'Content control',
        message: 'A content control was flattened and its visible text was kept.',
      })
      const content = children(child).find((node) => localName(node) === 'sdtcontent')
      for (const inner of content ? children(content) : []) {
        if (localName(inner) === 'p') {
          const block = readParagraph(inner, issues, preserved, relationships, files, footnotes.ids)
          if (block) blocks.push(...block)
        }
      }
      continue
    }
    remember(issues, name, 'body')
  }
  pushSection()
  if (sections.length === 0) sections.push(base.sections[0]!)

  const imported: WordoraDocument = {
    ...base,
    sections,
    footnotes: footnotes.notes,
    compatibility: undefined,
  }
  if (footnotes.notes.length > 0) preserved.add('footnotes')
  const report: CompatibilityReport = {
    direction: 'import',
    format: 'docx',
    issues,
    preserved: [...preserved],
    generatedAt: now,
  }
  imported.compatibility = report
  return { document: imported, report }
}

function readParagraph(
  node: XmlNode,
  issues: CompatibilityIssue[],
  preserved: Set<string>,
  relationships: Map<string, { target: string; external: boolean }>,
  files: Record<string, Uint8Array>,
  footnoteIds: Map<string, string>,
): BlockNode[] | null {
  preserved.add('paragraphs')
  const pPr = first(node, 'ppr')
  const properties: ParagraphBlock['properties'] = {}
  if (pPr) {
    const style = first(pPr, 'pstyle')
    const styleVal = style ? attr(style, 'val') : null
    if (styleVal) properties.styleId = STYLE_FROM_WORD[styleVal.toLowerCase()] ?? 'normal'
    const jc = first(pPr, 'jc')
    const align = jc ? attr(jc, 'val') : null
    if (align === 'both') properties.alignment = 'justify'
    else if (align === 'center' || align === 'right' || align === 'left') properties.alignment = align
    const num = first(pPr, 'numpr')
    if (num) preserved.add('numbering')
  }
  const inlines: ParagraphBlock['inlines'] = []
  const images: BlockNode[] = []
  const numbering = pPr ? readNumbering(pPr) : undefined
  for (const child of children(node)) {
    const name = localName(child)
    if (name === 'ppr') continue
    if (name === 'r') readRun(child, inlines, images, issues, preserved, relationships, files, footnoteIds)
    else if (name === 'hyperlink') {
      preserved.add('hyperlinks')
      const rel = attr(child, 'id')
      const href = rel ? relationships.get(rel)?.target ?? '' : ''
      const texts: ParagraphBlock['inlines'] = []
      for (const run of children(child)) {
        if (localName(run) === 'r') readRun(run, texts, images, issues, preserved, relationships, files, footnoteIds)
      }
      const textNodes = texts.filter((inline) => inline.type === 'text')
      if (textNodes.length > 0 && textNodes.every((inline) => inline.type === 'text')) {
        inlines.push({
          type: 'hyperlink',
          id: createId('link'),
          href,
          children: textNodes,
        })
      }
    } else if (name === 'ins') {
      issues.push({ level: 'warning', code: 'tracked-change', feature: 'Tracked changes', message: 'An insertion was kept and its revision mark was removed.' })
      for (const inner of children(child)) if (localName(inner) === 'r') readRun(inner, inlines, images, issues, preserved, relationships, files, footnoteIds)
    } else if (name === 'del') {
      issues.push({
        level: 'warning',
        code: 'tracked-deletion',
        feature: 'Tracked changes',
        message: `A tracked deletion was not imported${textOf(child) ? `: “${textOf(child).slice(0, 80)}”` : ''}.`,
      })
    } else remember(issues, name, 'paragraph')
  }
  const hasText = inlines.some((inline) => inline.type === 'text' && inline.text.length > 0) || numbering
  const blocks: BlockNode[] = []
  if (hasText || inlines.length > 0 || images.length === 0) {
    blocks.push({
      type: 'paragraph',
      id: createId('p'),
      properties: { styleId: 'normal', ...properties },
      inlines,
      numbering,
    })
  }
  blocks.push(...images)
  return blocks
}

function readRun(
  node: XmlNode,
  inlines: ParagraphBlock['inlines'],
  images: BlockNode[],
  issues: CompatibilityIssue[],
  preserved: Set<string>,
  relationships: Map<string, { target: string; external: boolean }>,
  files: Record<string, Uint8Array>,
  footnoteIds: Map<string, string>,
) {
  const properties = readRunProperties(first(node, 'rpr'))
  for (const child of children(node)) {
    const name = localName(child)
    if (name === 'rpr') continue
    if (name === 't') inlines.push({ type: 'text', id: createId('run'), text: child.textContent ?? '', properties })
    else if (name === 'tab') inlines.push({ type: 'tab', id: createId('tab') })
    else if (name === 'br') {
      const type = attr(child, 'type')
      if (type === 'page') images.push({ type: 'pageBreak', id: createId('pb') })
      else inlines.push({ type: 'break', id: createId('br'), kind: 'line' })
    } else if (name === 'footnotereference') {
      const id = attr(child, 'id') ?? ''
      const noteId = footnoteIds.get(id)
      if (noteId) inlines.push({ type: 'footnoteRef', id: createId('fn'), noteId })
    } else if (name === 'drawing' || name === 'pict' || name === 'object') {
      const image = readDrawing(child, relationships, files, issues)
      if (image) {
        images.push(image)
        preserved.add('images')
      } else if (name === 'object') remember(issues, name, 'run')
    } else if (name === 'sym' || name === 'fldchar' || name === 'instrtext') {
      remember(issues, name, 'run')
    } else if (name !== 'lastrenderedpagebreak') remember(issues, name, 'run')
  }
}

function readDrawing(
  node: XmlNode,
  relationships: Map<string, { target: string; external: boolean }>,
  files: Record<string, Uint8Array>,
  issues: CompatibilityIssue[],
): BlockNode | null {
  const blips = findAll(node, 'blip')
  const blip = blips[0]
  if (!blip) {
    issues.push({ level: 'unsupported', code: 'drawing', feature: 'Drawing', message: 'A drawing or object without an image was reported and not placed in the document.' })
    return null
  }
  const embed = attr(blip, 'embed')
  const target = embed ? relationships.get(embed)?.target : undefined
  if (!target) {
    issues.push({ level: 'unsupported', code: 'image-missing', feature: 'Image', message: 'An image relationship was missing from the package.' })
    return null
  }
  const path = target.startsWith('word/') ? target : `word/${target.replace(/^\//, '')}`
  const bytes = files[path] ?? files[path.replace(/\\/g, '/')]
  if (!bytes) {
    issues.push({ level: 'unsupported', code: 'image-missing', feature: 'Image', message: `The image ${target} was not in the package.` })
    return null
  }
  const extension = path.toLowerCase().endsWith('.png') ? 'png' : 'jpeg'
  const alt = findAll(node, 'cnvpr').map((item) => attr(item, 'descr')).find(Boolean) ?? ''
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return {
    type: 'image',
    id: createId('img'),
    src: `data:image/${extension};base64,${btoa(binary)}`,
    alt,
    layout: 'topAndBottom',
  }
}

function readTable(
  node: XmlNode,
  issues: CompatibilityIssue[],
  preserved: Set<string>,
  relationships: Map<string, { target: string; external: boolean }>,
  files: Record<string, Uint8Array>,
  footnoteIds: Map<string, string>,
): BlockNode {
  const rows = children(node)
    .filter((child) => localName(child) === 'tr')
    .map((row) => {
      const header = Boolean(findAll(row, 'tblheader').length)
      const cells = children(row)
        .filter((child) => localName(child) === 'tc')
        .map((cell) => {
          const blocks: BlockNode[] = []
          for (const inner of children(cell)) {
            if (localName(inner) === 'p') {
              const read = readParagraph(inner, issues, preserved, relationships, files, footnoteIds)
              if (read) blocks.push(...read)
            } else if (localName(inner) !== 'tcpr') remember(issues, localName(inner), 'cell')
          }
          const span = findAll(cell, 'gridspan')[0]
          const fill = findAll(cell, 'shd')[0]
          return {
            id: createId('cell'),
            blocks: blocks.length > 0 ? blocks : [paragraph('', { styleId: 'normal' })],
            colSpan: Number(span ? attr(span, 'val') ?? 1 : 1),
            rowSpan: 1,
            properties: { background: fill && attr(fill, 'fill') ? `#${attr(fill, 'fill')}` : undefined },
          }
        })
      return { id: createId('row'), header, cells }
    })
  return {
    type: 'table',
    id: createId('tbl'),
    properties: { borders: true, headerRow: rows.some((row) => row.header) },
    rows,
  }
}

function readSectionProperties(node: XmlNode): SectionProperties {
  const base = createDocument().sections[0]!.properties
  const size = first(node, 'pgsz')
  const margins = first(node, 'pgmar')
  const cols = first(node, 'cols')
  if (size) {
    const width = Number(attr(size, 'w') ?? 0)
    const height = Number(attr(size, 'h') ?? 0)
    const orientation = attr(size, 'orient') === 'landscape' ? 'landscape' : 'portrait'
    const paper = detectPaper(width, height)
    base.page = {
      paper,
      width: paper === 'a4' ? mm(210) : twip(width),
      height: paper === 'a4' ? mm(297) : twip(height),
      orientation,
    }
  }
  if (margins) {
    base.margins = {
      top: twip(Number(attr(margins, 'top') ?? 1440)),
      right: twip(Number(attr(margins, 'right') ?? 1440)),
      bottom: twip(Number(attr(margins, 'bottom') ?? 1440)),
      left: twip(Number(attr(margins, 'left') ?? 1440)),
      header: twip(Number(attr(margins, 'header') ?? 720)),
      footer: twip(Number(attr(margins, 'footer') ?? 720)),
    }
  }
  if (cols) {
    base.columns = {
      count: Number(attr(cols, 'num') ?? 1),
      gap: twip(Number(attr(cols, 'space') ?? 720)),
      separator: attr(cols, 'sep') === '1',
    }
  }
  if (children(node).some((child) => localName(child) === 'titlepg')) base.differentFirstPage = true
  const pageNum = first(node, 'pgnumtype')
  if (pageNum) {
    base.pageNumbers.enabled = true
    base.pageNumbers.startAt = Number(attr(pageNum, 'start') ?? 1)
    const format = attr(pageNum, 'fmt')
    base.pageNumbers.format = format === 'lowerRoman' ? 'lower-roman' : format === 'upperRoman' ? 'upper-roman' : 'decimal'
  }
  return base
}

function readNumbering(pPr: XmlNode): ParagraphBlock['numbering'] | undefined {
  const num = first(pPr, 'numpr')
  if (!num) return undefined
  const ilvl = first(num, 'ilvl')
  const numId = first(num, 'numid')
  const id = numId ? attr(numId, 'val') : '1'
  return {
    definitionId: id === '2' ? 'decimal' : 'bullet',
    level: Number(ilvl ? attr(ilvl, 'val') ?? 0 : 0),
  }
}

function readRunProperties(node: XmlNode | undefined): RunProperties {
  if (!node) return {}
  const properties: RunProperties = {}
  if (children(node).some((child) => localName(child) === 'b')) properties.bold = true
  if (children(node).some((child) => localName(child) === 'i')) properties.italic = true
  if (children(node).some((child) => localName(child) === 'u')) properties.underline = true
  if (children(node).some((child) => localName(child) === 'strike')) properties.strike = true
  const size = first(node, 'sz')
  if (size && attr(size, 'val')) properties.fontSize = pt(Number(attr(size, 'val')) / 2)
  const color = first(node, 'color')
  if (color && attr(color, 'val') && attr(color, 'val') !== 'auto') properties.color = `#${attr(color, 'val')}`
  const font = first(node, 'rfonts')
  if (font && attr(font, 'ascii')) properties.fontFamily = attr(font, 'ascii') ?? undefined
  const align = first(node, 'vertalign')
  if (align && attr(align, 'val') === 'superscript') properties.superscript = true
  if (align && attr(align, 'val') === 'subscript') properties.subscript = true
  const highlight = first(node, 'highlight')
  if (highlight && attr(highlight, 'val')) properties.highlight = HIGHLIGHTS[(attr(highlight, 'val') ?? '').toLowerCase()] ?? '#fff3a3'
  return properties
}

function readNotes(file: Uint8Array | undefined): { notes: WordoraDocument['footnotes']; ids: Map<string, string> } {
  const ids = new Map<string, string>()
  if (!file) return { notes: [], ids }
  const root = parseXml(strFromU8(file))
  const notes = findAll(root, 'footnote')
    .filter((note) => !attr(note, 'type'))
    .map((note) => {
      const sourceId = attr(note, 'id') ?? createId('fn')
      const id = createId('note')
      ids.set(sourceId, id)
      return {
        id,
        blocks: [paragraph(textOf(note), { styleId: 'normal' })],
      }
    })
  return { notes, ids }
}

function readReferencedStory(
  files: Record<string, Uint8Array>,
  relationships: Map<string, { target: string; external: boolean }>,
  sect: XmlNode | undefined,
  kind: 'header' | 'footer',
): WordoraDocument['sections'][number]['header'] | undefined {
  if (!sect) return undefined
  const reference = children(sect).find((child) => localName(child) === `${kind}reference` && (attr(child, 'type') ?? 'default') === 'default')
  const id = reference ? attr(reference, 'id') : null
  const target = id ? relationships.get(id)?.target : undefined
  if (!target) return undefined
  const path = target.startsWith('word/') ? target : `word/${target.replace(/^\//, '')}`
  const file = files[path]
  if (!file) return undefined
  const text = textOf(parseXml(strFromU8(file))).trim()
  if (!text) return undefined
  return { id: createId(kind), blocks: [paragraph(text, { styleId: 'normal' })] }
}

function readRelationships(file: Uint8Array | undefined): Map<string, { target: string; external: boolean }> {
  const map = new Map<string, { target: string; external: boolean }>()
  if (!file) return map
  const parsed = parseXml(strFromU8(file))
  const root = children(parsed)[0] ?? parsed
  for (const child of children(root)) {
    const id = attr(child, 'Id') ?? attr(child, 'id')
    const target = attr(child, 'Target') ?? attr(child, 'target')
    if (!id || !target) continue
    const mode = attr(child, 'TargetMode') ?? attr(child, 'targetMode')
    map.set(id, { target: decodeURIComponent(target), external: mode === 'External' })
  }
  return map
}

function readCoreTitle(file: Uint8Array | undefined): string | null {
  return readCore(file, 'title') || null
}

function readCore(file: Uint8Array | undefined, tag: string): string {
  if (!file) return ''
  const root = parseXml(strFromU8(file))
  const node = findAll(root, tag)[0]
  return node?.textContent?.trim() ?? ''
}

function paragraphSect(node: XmlNode): XmlNode | undefined {
  const pPr = first(node, 'ppr')
  return pPr ? first(pPr, 'sectpr') : undefined
}

function detectPaper(width: number, height: number): SectionProperties['page']['paper'] {
  const pair = [width, height].sort((a, b) => a - b).join('x')
  if (pair === '11906x16838' || pair === '11907x16839' || pair === '11909x16834') return 'a4'
  if (pair === '12240x15840') return 'letter'
  if (pair === '12240x20160') return 'legal'
  return 'custom'
}

function remember(issues: CompatibilityIssue[], name: string, where: string) {
  if (!name || name === 'bookmarkstart' || name === 'bookmarkend' || name === 'proofErr'.toLowerCase() || name === 'prooferr') return
  const known = issues.find((issue) => issue.code === `unsupported-${name}`)
  if (known) return
  issues.push({
    level: 'unsupported',
    code: `unsupported-${name}`,
    feature: name,
    message: `“${name}” in ${where} is not supported and was left out of the imported document.`,
  })
}

function parseXml(source: string): XmlNode {
  return new DOMParser().parseFromString(source, 'text/xml') as unknown as XmlNode
}

function findChild(node: XmlNode, name: string): XmlNode | undefined {
  return children(node).find((child) => localName(child) === name) ?? findAll(node, name)[0]
}

function findAll(node: XmlNode, name: string): XmlNode[] {
  const found: XmlNode[] = []
  const visit = (current: XmlNode) => {
    if (current.nodeType === 1 && localName(current) === name) found.push(current)
    for (const child of children(current)) visit(child)
  }
  for (const child of children(node)) visit(child)
  return found
}
