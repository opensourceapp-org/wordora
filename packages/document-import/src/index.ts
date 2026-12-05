import { importDocx } from '@wordora/docx-compatibility'
import { formatForFilename, refusalMessage } from '@wordora/format-registry'
import { importFlatOdt, importOdt } from '@wordora/odt-compatibility'
import {
  createDocument,
  paragraph,
  parseWordoraDocument,
  textRun,
  type CompatibilityIssue,
  type CompatibilityReport,
  type InlineNode,
  type WordoraDocument,
} from '@wordora/document-model'
import { createId, WordoraError } from '@wordora/shared'

export interface ImportedDocument {
  document: WordoraDocument
  report: CompatibilityReport
}

export function importByName(filename: string, data: Uint8Array | string): ImportedDocument {
  const format = formatForFilename(filename)
  if (!format) {
    throw new WordoraError('format-unknown', `Wordora does not recognise “${filename}”. It was not opened as plain text.`)
  }
  if (format.import === 'none') throw new WordoraError('format-unsupported', refusalMessage(format))
  const title = titleFrom(filename)
  if (format.id === 'docx' || format.id === 'docm' || format.id === 'dotx' || format.id === 'dotm') {
    if (typeof data === 'string') throw new WordoraError('docx-bytes', 'This Office file has to be opened as bytes.')
    const imported = importDocx(data)
    const extra: CompatibilityIssue[] = []
    if (format.id === 'docm' || format.id === 'dotm') {
      extra.push({ level: 'unsupported', code: 'macro-package', feature: 'Macros', message: 'A macro-enabled package was opened without running or keeping its macros.' })
    }
    if (format.id === 'dotx' || format.id === 'dotm') {
      extra.push({ level: 'warning', code: 'template', feature: 'Template', message: 'This template was opened as a document. Wordora did not keep the template identity.' })
    }
    return {
      document: imported.document,
      report: {
        ...imported.report,
        format: format.id === 'docm' || format.id === 'dotx' || format.id === 'dotm' ? format.id : 'docx',
        issues: [...extra, ...imported.report.issues],
      },
    }
  }
  if (format.id === 'odt' || format.id === 'ott') {
    if (typeof data === 'string') throw new WordoraError('odt-bytes', 'An OpenDocument package has to be opened as bytes.')
    return importOdt(data, title, format.id)
  }
  const source = typeof data === 'string' ? data : new TextDecoder().decode(data)
  if (format.id === 'fodt') return importFlatOdt(source, title)
  if (format.id === 'markdown') return importMarkdown(source, title)
  if (format.id === 'html') return importHtml(source, title)
  if (format.id === 'wordora') {
    let parsed: unknown
    try {
      parsed = JSON.parse(source)
    } catch {
      throw new WordoraError('wordora-invalid', 'This JSON file is not a Wordora document.')
    }
    const document = parseWordoraDocument(parsed)
    return {
      document,
      report: { direction: 'import', format: 'wordora', issues: [], preserved: ['document'], generatedAt: new Date().toISOString() },
    }
  }
  return importPlainText(source, title)
}

export function importHtml(source: string, title: string): ImportedDocument {
  const stripped = source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
  const blocks: WordoraDocument['sections'][number]['blocks'] = []
  const pattern = /<(h[1-6]|p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi
  for (const match of stripped.matchAll(pattern)) {
    const tag = match[1]!.toLowerCase()
    const text = decodeEntities(match[2]!.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()
    if (!text) continue
    if (tag.startsWith('h')) blocks.push(paragraph(text, { styleId: `heading${tag.slice(1)}` }))
    else if (tag === 'li') blocks.push(paragraph(text, { styleId: 'normal' }, { numbering: { definitionId: 'bullet', level: 0 } }))
    else blocks.push(paragraph(text, { styleId: 'normal' }))
  }
  const issues: CompatibilityIssue[] = [
    {
      level: 'warning',
      code: 'html-subset',
      feature: 'HTML',
      message: 'Only headings, paragraphs, and list items were imported. Scripts, styles, and layout were left out.',
    },
  ]
  if (blocks.length === 0) {
    const text = decodeEntities(stripped.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
    blocks.push(paragraph(text, { styleId: 'normal' }))
  }
  const document = createDocument(title)
  document.sections[0]!.blocks = blocks
  const report: CompatibilityReport = { direction: 'import', format: 'html', issues, preserved: ['paragraphs'], generatedAt: new Date().toISOString() }
  document.compatibility = report
  return { document, report }
}

function decodeEntities(value: string): string {
  return value
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
}

export function importPlainText(source: string, title: string): ImportedDocument {
  const document = createDocument(title)
  const lines = source.replaceAll('\r\n', '\n').replace(/\n$/, '').split('\n')
  document.sections[0]!.blocks = lines.map((line) => paragraph(line, { styleId: 'normal' }))
  if (document.sections[0]!.blocks.length === 0) document.sections[0]!.blocks = [paragraph('', { styleId: 'normal' })]
  return {
    document,
    report: { direction: 'import', format: 'text', issues: [], preserved: ['text'], generatedAt: new Date().toISOString() },
  }
}

export function importMarkdown(source: string, title: string): ImportedDocument {
  const document = createDocument(title)
  const issues: CompatibilityIssue[] = []
  const blocks: WordoraDocument['sections'][number]['blocks'] = []
  const lines = source.replaceAll('\r\n', '\n').split('\n')
  let index = 0
  while (index < lines.length) {
    const line = lines[index] ?? ''
    if (!line.trim()) {
      index += 1
      continue
    }
    if (/^```/.test(line)) {
      const code: string[] = []
      index += 1
      while (index < lines.length && !/^```/.test(lines[index] ?? '')) {
        code.push(lines[index] ?? '')
        index += 1
      }
      index += 1
      issues.push({ level: 'info', code: 'code-fence', feature: 'Code block', message: 'A fenced code block was kept as monospace paragraphs.' })
      for (const codeLine of code) blocks.push(paragraph(codeLine, { styleId: 'normal' }, { inlines: [textRun(codeLine, { fontFamily: 'Courier New' })] }))
      continue
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line)
    if (heading) {
      const level = heading[1]!.length
      blocks.push(paragraph(heading[2] ?? '', { styleId: level === 1 ? 'heading1' : `heading${level}` }))
      index += 1
      continue
    }
    if (/^---+$/.test(line.trim()) || /^\*\*\*+$/.test(line.trim())) {
      issues.push({ level: 'info', code: 'thematic-break', feature: 'Thematic break', message: 'A thematic break was kept as a divider paragraph.' })
      blocks.push(paragraph('———', { styleId: 'normal' }))
      index += 1
      continue
    }
    if (/\|/.test(line) && /^\s*\|?\s*:?-{3,}/.test(lines[index + 1] ?? '')) {
      const header = line
      const body: string[] = []
      index += 2
      while (index < lines.length && /\|/.test(lines[index] ?? '')) {
        body.push(lines[index] ?? '')
        index += 1
      }
      blocks.push(markdownTable(header, body))
      continue
    }
    const bullet = /^(\s*)[-*]\s+(.*)$/.exec(line)
    const ordered = /^(\s*)\d+[.)]\s+(.*)$/.exec(line)
    if (bullet || ordered) {
      const match = (bullet ?? ordered)!
      const level = Math.floor((match[1]?.length ?? 0) / 2)
      const definitionId = ordered ? 'decimal' : 'bullet'
      const previous = blocks.at(-1)
      const continues = previous?.type === 'paragraph' && previous.numbering?.definitionId === definitionId && previous.numbering.level === level
      blocks.push({
        ...paragraph(match[2] ?? '', { styleId: 'normal' }),
        numbering: { definitionId, level, ...(ordered && !continues ? { start: 1 } : {}) },
      })
      index += 1
      continue
    }
    const paragraphLines = [line]
    index += 1
    while (index < lines.length && lines[index]?.trim() && !/^(#{1,6})\s+/.test(lines[index] ?? '') && !/^(\s*)([-*]|\d+[.)])\s+/.test(lines[index] ?? '')) {
      paragraphLines.push(lines[index] ?? '')
      index += 1
    }
    blocks.push(paragraph('', { styleId: 'normal' }, { inlines: parseInline(paragraphLines.join(' '), issues) }))
  }
  document.sections[0]!.blocks = blocks.length > 0 ? blocks : [paragraph('', { styleId: 'normal' })]
  return {
    document,
    report: {
      direction: 'import',
      format: 'markdown',
      issues,
      preserved: ['headings', 'paragraphs', 'lists', 'links', 'images'],
      generatedAt: new Date().toISOString(),
    },
  }
}

function markdownTable(header: string, rows: string[]): WordoraDocument['sections'][number]['blocks'][number] {
  const parse = (line: string) =>
    line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim())
  const headerCells = parse(header)
  const body = rows.map(parse)
  return {
    type: 'table',
    id: createId('tbl'),
    properties: { borders: true, headerRow: true },
    rows: [
      {
        id: createId('row'),
        header: true,
        cells: headerCells.map((cell) => ({ id: createId('cell'), colSpan: 1, rowSpan: 1, properties: {}, blocks: [paragraph(cell, { styleId: 'normal' })] })),
      },
      ...body.map((cells) => ({
        id: createId('row'),
        header: false,
        cells: cells.map((cell) => ({ id: createId('cell'), colSpan: 1, rowSpan: 1, properties: {}, blocks: [paragraph(cell, { styleId: 'normal' })] })),
      })),
    ],
  }
}

function parseInline(source: string, issues: CompatibilityIssue[]): InlineNode[] {
  const inlines: InlineNode[] = []
  const pattern = /!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|\*\*\*([^*]+)\*\*\*|\*\*([^*]+)\*\*|\*([^*]+)\*/g
  let cursor = 0
  for (const match of source.matchAll(pattern)) {
    const index = match.index ?? 0
    if (index > cursor) inlines.push(textRun(source.slice(cursor, index)))
    if (match[1] != null && match[2]) {
      issues.push({ level: 'info', code: 'markdown-image', feature: 'Image', message: `Image “${match[1]}” was kept as a picture paragraph would require a block. The address was kept in the text.` })
      inlines.push(textRun(`[image: ${match[1]}]`))
    } else if (match[3] && match[4]) {
      inlines.push({ type: 'hyperlink', id: createId('link'), href: match[4], children: [textRun(match[3])] })
    } else if (match[5]) inlines.push(textRun(match[5], { bold: true, italic: true }))
    else if (match[6]) inlines.push(textRun(match[6], { bold: true }))
    else if (match[7]) inlines.push(textRun(match[7], { italic: true }))
    cursor = index + match[0].length
  }
  if (cursor < source.length) inlines.push(textRun(source.slice(cursor)))
  return inlines
}

function titleFrom(filename: string): string {
  return filename.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ') || 'Imported document'
}
