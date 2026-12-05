import {
  blockPlainText,
  paragraphPlainText,
  resolveStyle,
  type BlockNode,
  type CompatibilityReport,
  type ParagraphBlock,
  type RunProperties,
  type WordoraDocument,
} from '@wordora/document-model'
import { escapeHtml } from '@wordora/shared'

export interface TextExport {
  text: string
  report: CompatibilityReport
}

function report(format: CompatibilityReport['format'], preserved: string[], issues: CompatibilityReport['issues'] = []): CompatibilityReport {
  return { direction: 'export', format, issues, preserved, generatedAt: new Date().toISOString() }
}

export function exportPlainText(document: WordoraDocument): TextExport {
  const lines = document.sections.flatMap((section) => section.blocks.map((block) => plainBlock(block)))
  const notes = document.footnotes.map((note) => note.blocks.map((block) => paragraphPlainText(block)).join(' ')).filter(Boolean)
  return {
    text: [...lines, ...notes].filter(Boolean).join('\n'),
    report: report('text', ['text', 'lists', 'tables']),
  }
}

function plainBlock(block: BlockNode): string {
  if (block.type === 'paragraph' && block.numbering?.definitionId === 'bullet') return `${'  '.repeat(block.numbering.level)}• ${paragraphPlainText(block)}`
  if (block.type === 'paragraph' && block.numbering?.definitionId === 'decimal') return `${'  '.repeat(block.numbering.level)}1. ${paragraphPlainText(block)}`
  return blockPlainText(block)
}

export function exportMarkdown(document: WordoraDocument): TextExport {
  const lines: string[] = []
  for (const section of document.sections) {
    for (const block of section.blocks) lines.push(...markdownBlock(block))
  }
  return {
    text: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n',
    report: report('markdown', ['headings', 'paragraphs', 'lists', 'tables', 'links', 'images'], [
      { level: 'info', code: 'markdown-subset', feature: 'Markdown', message: 'Page setup, comments, and footnotes are not expressed in Markdown.' },
    ]),
  }
}

function markdownBlock(block: BlockNode): string[] {
  if (block.type === 'paragraph') return [markdownParagraph(block), '']
  if (block.type === 'pageBreak') return ['']
  if (block.type === 'image') {
    const caption = block.caption ? `\n\n*${block.caption}*` : ''
    return [`![${block.alt}](${block.src})${caption}`, '']
  }
  if (block.type === 'table') {
    const rows = block.rows.map((row) => `| ${row.cells.map((cell) => cell.blocks.map((child) => (child.type === 'paragraph' ? paragraphPlainText(child) : '')).join(' ')).join(' | ')} |`)
    if (rows.length === 0) return []
    const columns = block.rows[0]?.cells.length ?? 1
    rows.splice(1, 0, `| ${Array.from({ length: columns }, () => '---').join(' | ')} |`)
    return [...rows, '']
  }
  return []
}

function markdownParagraph(block: ParagraphBlock): string {
  const text = inlineMarkdown(block)
  const style = block.properties.styleId
  if (style === 'title' || style === 'heading1') return `# ${text}`
  if (style === 'heading2') return `## ${text}`
  if (style === 'heading3') return `### ${text}`
  if (style === 'heading4') return `#### ${text}`
  if (style === 'heading5') return `##### ${text}`
  if (style === 'heading6') return `###### ${text}`
  if (style === 'subtitle') return `*${text}*`
  if (block.numbering?.definitionId === 'bullet') return `${'  '.repeat(block.numbering.level)}- ${text}`
  if (block.numbering?.definitionId === 'decimal') return `${'  '.repeat(block.numbering.level)}1. ${text}`
  return text
}

function inlineMarkdown(block: ParagraphBlock): string {
  return block.inlines
    .map((inline) => {
      if (inline.type === 'text') return wrapMarks(inline.text, inline.properties)
      if (inline.type === 'hyperlink') return `[${inline.children.map((child) => wrapMarks(child.text, child.properties)).join('')}](${inline.href})`
      if (inline.type === 'tab') return ' '
      if (inline.type === 'break') return '\n'
      return ''
    })
    .join('')
}

function wrapMarks(text: string, properties: RunProperties): string {
  let value = text
  if (properties.bold && properties.italic) value = `***${value}***`
  else if (properties.bold) value = `**${value}**`
  else if (properties.italic) value = `*${value}*`
  return value
}

export function exportHtml(document: WordoraDocument): TextExport {
  const blocks = htmlBlocks(document)
  const text = `<!DOCTYPE html>
<html lang="${escapeHtml(document.metadata.language)}">
<meta charset="utf-8">
<title>${escapeHtml(document.metadata.title)}</title>
<body>
<main>
${blocks}
</main>
</body>
</html>
`
  return { text, report: report('html', ['paragraphs', 'styles', 'tables', 'images', 'links']) }
}

function htmlBlocks(document: WordoraDocument): string {
  const blocks = document.sections.flatMap((section) => section.blocks)
  const output: string[] = []
  let index = 0
  while (index < blocks.length) {
    const block = blocks[index]
    if (block?.type === 'paragraph' && block.numbering) {
      const kind = block.numbering.definitionId
      const level = block.numbering.level
      const items: string[] = []
      while (index < blocks.length) {
        const current = blocks[index]
        if (current?.type !== 'paragraph' || current.numbering?.definitionId !== kind || current.numbering.level !== level) break
        items.push(`<li>${htmlInlines(current)}</li>`)
        index += 1
      }
      output.push(kind === 'decimal' ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`)
      continue
    }
    if (block) output.push(htmlBlock(document, block))
    index += 1
  }
  return output.join('\n')
}

function htmlBlock(document: WordoraDocument, block: BlockNode): string {
  if (block.type === 'paragraph') {
    const style = resolveStyle(document.styles, block.properties)
    const tag = block.properties.styleId?.startsWith('heading') ? `h${block.properties.styleId.slice(-1)}` : 'p'
    const css = `font-family:"${style.fontFamily.replace(/"/g, '')}";font-size:${style.fontSizePx}px;color:${style.color};text-align:${style.alignment};line-height:${style.lineHeightPx}px`
    return `<${tag} style="${css}">${htmlInlines(block)}</${tag}>`
  }
  if (block.type === 'image') {
    return `<figure><img src="${escapeHtml(block.src)}" alt="${escapeHtml(block.alt)}">${block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : ''}</figure>`
  }
  if (block.type === 'table') {
    const rows = block.rows
      .map((row) => `<tr>${row.cells.map((cell) => `<${row.header ? 'th' : 'td'}>${cell.blocks.map((child) => (child.type === 'paragraph' ? htmlInlines(child) : '')).join('')}</${row.header ? 'th' : 'td'}>`).join('')}</tr>`)
      .join('')
    return `<table>${rows}</table>`
  }
  return ''
}

function htmlInlines(block: ParagraphBlock): string {
  return block.inlines
    .map((inline) => {
      if (inline.type === 'text') {
        let value = escapeHtml(inline.text)
        if (inline.properties.bold) value = `<strong>${value}</strong>`
        if (inline.properties.italic) value = `<em>${value}</em>`
        if (inline.properties.underline) value = `<u>${value}</u>`
        return value
      }
      if (inline.type === 'hyperlink') return `<a href="${escapeHtml(inline.href)}">${escapeHtml(inline.children.map((child) => child.text).join(''))}</a>`
      if (inline.type === 'break') return '<br>'
      return ''
    })
    .join('')
}
