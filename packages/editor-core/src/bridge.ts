import type { JSONContent } from '@tiptap/core'
import {
  cloneDocument,
  createDocument,
  defaultSectionProperties,
  emptyHeader,
  lengthToPt,
  paragraphPlainText,
  pt,
  px,
  type BlockNode,
  type CommentThread,
  type InlineNode,
  type ParagraphBlock,
  type RunProperties,
  type WordoraDocument,
} from '@wordora/document-model'
import { createId } from '@wordora/shared'

interface CommentHit {
  threadId: string
  blockId: string
  quote: string
}

export function documentToContent(document: WordoraDocument): JSONContent {
  const content: JSONContent[] = []
  document.sections.forEach((section, index) => {
    if (index > 0) content.push({ type: 'sectionBreak', attrs: { id: createId('sb') } })
    content.push(...blocksToContent(section.blocks, document.comments))
  })
  if (content.length === 0) content.push({ type: 'paragraph', attrs: { styleId: 'normal' } })
  return { type: 'doc', content }
}

export function contentToDocument(content: JSONContent, previous: WordoraDocument = createDocument()): WordoraDocument {
  const chunks: JSONContent[][] = [[]]
  for (const node of content.content ?? []) {
    if (node.type === 'sectionBreak') chunks.push([])
    else chunks.at(-1)?.push(node)
  }
  const hits: CommentHit[] = []
  const sections = chunks.map((nodes, index) => {
    const prior = previous.sections[index] ?? previous.sections.at(-1)
    return {
      id: prior?.id ?? createId('sec'),
      properties: prior?.properties ?? defaultSectionProperties(),
      blocks: uniquifyBlockIds(nodesToBlocks(nodes, hits)),
      header: prior?.header ?? emptyHeader(),
      footer: prior?.footer ?? emptyHeader(),
      firstHeader: prior?.firstHeader,
      firstFooter: prior?.firstFooter,
      evenHeader: prior?.evenHeader,
      evenFooter: prior?.evenFooter,
    }
  })
  return {
    ...cloneDocument(previous),
    metadata: { ...previous.metadata, updatedAt: new Date().toISOString() },
    sections,
    comments: mergeComments(previous.comments, hits),
  }
}

function blocksToContent(blocks: BlockNode[], comments: CommentThread[]): JSONContent[] {
  const output: JSONContent[] = []
  let index = 0
  while (index < blocks.length) {
    const block = blocks[index]
    if (!block) break
    if (block.type === 'paragraph' && block.numbering) {
      const consumed = consumeList(blocks, index, block.numbering.level, comments)
      output.push(consumed.node)
      index = consumed.next
      continue
    }
    output.push(blockToNode(block, comments))
    index += 1
  }
  return output
}

function consumeList(blocks: BlockNode[], start: number, level: number, comments: CommentThread[]): { node: JSONContent; next: number } {
  const first = blocks[start]
  const ordered = first?.type === 'paragraph' && first.numbering?.definitionId === 'decimal'
  const list: JSONContent = {
    type: ordered ? 'orderedList' : 'bulletList',
    attrs: first?.type === 'paragraph' && first.numbering?.start ? { start: first.numbering.start } : undefined,
    content: [],
  }
  let index = start
  while (index < blocks.length) {
    const block = blocks[index]
    if (!block || block.type !== 'paragraph' || !block.numbering) break
    if (block.numbering.level < level) break
    if ((block.numbering.definitionId === 'decimal') !== Boolean(ordered)) break
    if (block.numbering.level > level) {
      const nested = consumeList(blocks, index, level + 1, comments)
      const item = list.content?.at(-1)
      item?.content?.push(nested.node)
      index = nested.next
      continue
    }
    list.content?.push({ type: 'listItem', content: [paragraphNode(block, comments)] })
    index += 1
  }
  return { node: list, next: index }
}

function blockToNode(block: BlockNode, comments: CommentThread[]): JSONContent {
  if (block.type === 'paragraph') return paragraphNode(block, comments)
  if (block.type === 'pageBreak') return { type: 'pageBreak', attrs: { id: block.id } }
  if (block.type === 'sectionBreak') return { type: 'sectionBreak', attrs: { id: block.id } }
  if (block.type === 'image') {
    return {
      type: 'figure',
      attrs: {
        id: block.id,
        src: block.src,
        alt: block.alt,
        caption: block.caption ?? '',
        width: block.width ? Math.round(block.width.unit === 'px' ? block.width.value : (block.width.value / 72) * 96) : 480,
        layout: block.layout,
      },
    }
  }
  if (block.type === 'table') {
    return {
      type: 'table',
      attrs: { id: block.id },
      content: block.rows.map((row) => ({
        type: 'tableRow',
        content: row.cells.map((cell) => ({
          type: row.header ? 'tableHeader' : 'tableCell',
          attrs: {
            colspan: cell.colSpan,
            rowspan: cell.rowSpan,
            backgroundColor: cell.properties.background ?? null,
          },
          content: blocksToContent(cell.blocks, comments),
        })),
      })),
    }
  }
  return { type: 'paragraph' }
}

function paragraphNode(block: ParagraphBlock, comments: CommentThread[]): JSONContent {
  const heading = /^heading([1-6])$/.exec(block.properties.styleId ?? '')
  const threads = comments.filter((thread) => thread.blockId === block.id && thread.quote)
  return {
    type: heading ? 'heading' : 'paragraph',
    attrs: {
      ...(heading ? { level: Number(heading[1]) } : {}),
      id: block.id,
      styleId: block.properties.styleId ?? 'normal',
      textAlign: block.properties.alignment ?? null,
      lineSpacing: block.properties.lineSpacing?.rule === 'auto' ? String(block.properties.lineSpacing.multiple ?? '') : null,
      spaceBefore: block.properties.spaceBefore?.unit === 'pt' ? block.properties.spaceBefore.value : null,
      spaceAfter: block.properties.spaceAfter?.unit === 'pt' ? block.properties.spaceAfter.value : null,
      indentLeft: block.properties.indentLeft?.unit === 'in' ? block.properties.indentLeft.value : null,
      firstLine: block.properties.firstLine?.unit === 'in' ? block.properties.firstLine.value : null,
    },
    content: inlinesToContent(block, threads),
  }
}

function inlinesToContent(block: ParagraphBlock, threads: CommentThread[]): JSONContent[] {
  const nodes: JSONContent[] = []
  for (const inline of block.inlines) {
    if (inline.type === 'text') nodes.push(...markComments(textNode(inline.text, inline.properties), threads))
    else if (inline.type === 'hyperlink') {
      const text = inline.children.map((child) => child.text).join('')
      const properties = inline.children[0]?.properties ?? {}
      nodes.push(...markComments({ ...textNode(text, properties), marks: [...(textNode(text, properties).marks ?? []), { type: 'link', attrs: { href: inline.href } }] }, threads))
    } else if (inline.type === 'break') nodes.push({ type: 'hardBreak' })
    else if (inline.type === 'tab') nodes.push({ type: 'text', text: '\t' })
  }
  return nodes
}

function markComments(node: JSONContent, threads: CommentThread[]): JSONContent[] {
  const text = node.text ?? ''
  const thread = threads.find((item) => item.quote && text.includes(item.quote))
  if (!thread || !node.text) return [node]
  const start = text.indexOf(thread.quote)
  const before = text.slice(0, start)
  const after = text.slice(start + thread.quote.length)
  const marked: JSONContent = { ...node, text: thread.quote, marks: [...(node.marks ?? []), { type: 'comment', attrs: { threadId: thread.id } }] }
  return [before ? { ...node, text: before } : null, marked, after ? { ...node, text: after } : null].filter((item): item is JSONContent => Boolean(item?.text))
}

function textNode(text: string, properties: RunProperties): JSONContent {
  const marks: JSONContent['marks'] = []
  if (properties.bold) marks.push({ type: 'bold' })
  if (properties.italic) marks.push({ type: 'italic' })
  if (properties.underline) marks.push({ type: 'underline' })
  if (properties.strike) marks.push({ type: 'strike' })
  if (properties.superscript) marks.push({ type: 'superscript' })
  if (properties.subscript) marks.push({ type: 'subscript' })
  if (properties.highlight) marks.push({ type: 'highlight', attrs: { color: properties.highlight } })
  const style: Record<string, string> = {}
  if (properties.fontFamily) style.fontFamily = properties.fontFamily
  if (properties.fontSize) style.fontSize = `${lengthToPt(properties.fontSize)}pt`
  if (properties.color) style.color = properties.color
  if (properties.characterSpacing) style.characterSpacing = `${lengthToPt(properties.characterSpacing)}pt`
  if (Object.keys(style).length > 0) marks.push({ type: 'textStyle', attrs: style })
  return { type: 'text', text, marks }
}

function nodesToBlocks(nodes: JSONContent[], hits: CommentHit[]): BlockNode[] {
  const blocks: BlockNode[] = []
  for (const node of nodes) blocks.push(...nodeToBlocks(node, hits))
  return blocks
}

function nodeToBlocks(node: JSONContent, hits: CommentHit[]): BlockNode[] {
  if (node.type === 'bulletList' || node.type === 'orderedList') return listToBlocks(node, 0, hits)
  if (node.type === 'heading' || node.type === 'paragraph') return [paragraphFromNode(node, hits)]
  if (node.type === 'pageBreak') return [{ type: 'pageBreak', id: node.attrs?.id ?? createId('pb') }]
  if (node.type === 'figure') {
    return [
      {
        type: 'image',
        id: node.attrs?.id ?? createId('img'),
        src: String(node.attrs?.src ?? ''),
        alt: String(node.attrs?.alt ?? ''),
        caption: node.attrs?.caption ? String(node.attrs.caption) : undefined,
        width: px(Number(node.attrs?.width ?? 480)),
        layout: (node.attrs?.layout as 'inline' | 'topAndBottom' | 'square-left' | 'square-right') ?? 'topAndBottom',
      },
    ]
  }
  if (node.type === 'table') return [tableFromNode(node, hits)]
  if (node.type === 'blockquote') return (node.content ?? []).flatMap((child) => nodeToBlocks(child, hits))
  return []
}

function listToBlocks(node: JSONContent, level: number, hits: CommentHit[]): BlockNode[] {
  const ordered = node.type === 'orderedList'
  const start = Number(node.attrs?.start ?? 1)
  const blocks: BlockNode[] = []
  node.content?.forEach((item, itemIndex) => {
    let first = true
    for (const child of item.content ?? []) {
      if (child.type === 'bulletList' || child.type === 'orderedList') {
        blocks.push(...listToBlocks(child, level + 1, hits))
        continue
      }
      if (child.type === 'paragraph' || child.type === 'heading') {
        const paragraphBlock = paragraphFromNode(child, hits)
        if (first) {
          paragraphBlock.numbering = {
            definitionId: ordered ? 'decimal' : 'bullet',
            level,
            ...(itemIndex === 0 && ordered ? { start } : {}),
          }
          first = false
        }
        blocks.push(paragraphBlock)
        continue
      }
      blocks.push(...nodeToBlocks(child, hits))
    }
  })
  return blocks
}

function uniquifyBlockIds(blocks: BlockNode[]): BlockNode[] {
  const seen = new Set<string>()
  return blocks.map((block) => {
    const id = block.id && !seen.has(block.id) ? block.id : createId(block.type === 'paragraph' ? 'p' : block.type)
    seen.add(id)
    return block.id === id ? block : { ...block, id }
  })
}

function paragraphFromNode(node: JSONContent, hits: CommentHit[]): ParagraphBlock {
  const styleId = String(node.attrs?.styleId ?? (node.type === 'heading' ? `heading${node.attrs?.level ?? 1}` : 'normal'))
  const blockId = String(node.attrs?.id ?? createId('p'))
  const inlines = contentToInlines(node.content ?? [], hits, blockId)
  return {
    type: 'paragraph',
    id: blockId,
    properties: {
      styleId,
      alignment: node.attrs?.textAlign ?? undefined,
      lineSpacing: node.attrs?.lineSpacing ? { rule: 'auto', multiple: Number(node.attrs.lineSpacing) } : undefined,
      spaceBefore: node.attrs?.spaceBefore != null ? pt(Number(node.attrs.spaceBefore)) : undefined,
      spaceAfter: node.attrs?.spaceAfter != null ? pt(Number(node.attrs.spaceAfter)) : undefined,
      indentLeft: node.attrs?.indentLeft != null ? { value: Number(node.attrs.indentLeft), unit: 'in' } : undefined,
      firstLine: node.attrs?.firstLine != null ? { value: Number(node.attrs.firstLine), unit: 'in' } : undefined,
    },
    inlines,
  }
}

function contentToInlines(nodes: JSONContent[], hits: CommentHit[], blockId: string): InlineNode[] {
  const inlines: InlineNode[] = []
  for (const node of nodes) {
    if (node.type === 'hardBreak') {
      inlines.push({ type: 'break', id: createId('br'), kind: 'line' })
      continue
    }
    if (node.type !== 'text' || !node.text) continue
    const comment = node.marks?.find((mark) => mark.type === 'comment')
    if (comment?.attrs?.threadId) {
      hits.push({ threadId: String(comment.attrs.threadId), blockId, quote: node.text })
    }
    const link = node.marks?.find((mark) => mark.type === 'link')
    const properties = marksToRun(node.marks)
    if (link?.attrs?.href) {
      inlines.push({
        type: 'hyperlink',
        id: createId('link'),
        href: String(link.attrs.href),
        children: [{ type: 'text', id: createId('run'), text: node.text, properties }],
      })
    } else if (node.text === '\t') inlines.push({ type: 'tab', id: createId('tab') })
    else inlines.push({ type: 'text', id: createId('run'), text: node.text, properties })
  }
  return inlines
}

function marksToRun(marks: JSONContent['marks']): RunProperties {
  const properties: RunProperties = {}
  for (const mark of marks ?? []) {
    if (mark.type === 'bold') properties.bold = true
    if (mark.type === 'italic') properties.italic = true
    if (mark.type === 'underline') properties.underline = true
    if (mark.type === 'strike') properties.strike = true
    if (mark.type === 'superscript') properties.superscript = true
    if (mark.type === 'subscript') properties.subscript = true
    if (mark.type === 'highlight') properties.highlight = String(mark.attrs?.color ?? '#fff3a3')
    if (mark.type === 'textStyle') {
      if (mark.attrs?.fontFamily) properties.fontFamily = String(mark.attrs.fontFamily)
      if (mark.attrs?.color) properties.color = String(mark.attrs.color)
      if (mark.attrs?.fontSize) properties.fontSize = pt(Number.parseFloat(String(mark.attrs.fontSize)))
      if (mark.attrs?.characterSpacing) properties.characterSpacing = pt(Number.parseFloat(String(mark.attrs.characterSpacing)))
    }
  }
  return properties
}

function tableFromNode(node: JSONContent, hits: CommentHit[]): BlockNode {
  const rows = (node.content ?? []).map((row) => ({
    id: createId('row'),
    header: (row.content ?? []).some((cell) => cell.type === 'tableHeader'),
    cells: (row.content ?? []).map((cell) => ({
      id: createId('cell'),
      colSpan: Number(cell.attrs?.colspan ?? 1),
      rowSpan: Number(cell.attrs?.rowspan ?? 1),
      properties: { background: cell.attrs?.backgroundColor ? String(cell.attrs.backgroundColor) : undefined },
      blocks: nodesToBlocks(cell.content ?? [], hits),
    })),
  }))
  return {
    type: 'table',
    id: String(node.attrs?.id ?? createId('tbl')),
    properties: { borders: true, headerRow: rows[0]?.header ?? false },
    rows,
  }
}

function mergeComments(previous: CommentThread[], hits: CommentHit[]): CommentThread[] {
  const seen = new Set<string>()
  const threads = previous.map((thread) => {
    const hit = hits.find((item) => item.threadId === thread.id)
    if (!hit) return { ...thread, orphan: thread.resolved ? thread.orphan : true }
    seen.add(thread.id)
    return { ...thread, blockId: hit.blockId, quote: hit.quote, orphan: false }
  })
  for (const hit of hits) {
    if (seen.has(hit.threadId)) continue
    threads.push({
      id: hit.threadId,
      blockId: hit.blockId,
      quote: hit.quote,
      resolved: false,
      orphan: false,
      comments: [],
    })
  }
  return threads
}

export function findInDocument(document: WordoraDocument, query: string): Array<{ blockId: string; from: number; to: number }> {
  if (!query) return []
  const needle = query.toLowerCase()
  const matches: Array<{ blockId: string; from: number; to: number }> = []
  const visit = (block: BlockNode) => {
    if (block.type === 'paragraph') {
      const text = paragraphPlainText(block).toLowerCase()
      let from = 0
      while (from < text.length) {
        const found = text.indexOf(needle, from)
        if (found === -1) break
        matches.push({ blockId: block.id, from: found, to: found + needle.length })
        from = found + needle.length
      }
      return
    }
    if (block.type === 'table') {
      for (const row of block.rows) for (const cell of row.cells) for (const child of cell.blocks) visit(child)
    }
  }
  for (const section of document.sections) for (const block of section.blocks) visit(block)
  return matches
}
