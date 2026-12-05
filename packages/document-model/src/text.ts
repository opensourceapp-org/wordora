import { countWords } from '@wordora/shared'
import type { BlockNode, ParagraphBlock, RunProperties, WordoraDocument } from './types'

export interface FlatChar {
  ch: string
  props: RunProperties
  href?: string
}

interface FootnoteAnchor {
  offset: number
  noteId: string
  id: string
}

export function paragraphToChars(paragraph: ParagraphBlock): { chars: FlatChar[]; footnotes: FootnoteAnchor[] } {
  const chars: FlatChar[] = []
  const footnotes: FootnoteAnchor[] = []
  for (const inline of paragraph.inlines) {
    if (inline.type === 'text') {
      for (const ch of inline.text) chars.push({ ch, props: { ...inline.properties } })
    } else if (inline.type === 'hyperlink') {
      for (const child of inline.children) {
        for (const ch of child.text) chars.push({ ch, props: { ...child.properties }, href: inline.href })
      }
    } else if (inline.type === 'tab') {
      chars.push({ ch: '\t', props: {} })
    } else if (inline.type === 'break') {
      chars.push({ ch: '\n', props: {} })
    } else if (inline.type === 'footnoteRef') {
      footnotes.push({ offset: chars.length, noteId: inline.noteId, id: inline.id })
    } else if (inline.type === 'field') {
      const token = inline.fieldType === 'page' ? '{page}' : inline.fieldType === 'numPages' ? '{pages}' : `{${inline.fieldType}}`
      for (const ch of token) chars.push({ ch, props: {} })
    }
  }
  return { chars, footnotes }
}

export function charsToInlines(chars: FlatChar[], footnotes: FootnoteAnchor[] = []): ParagraphBlock['inlines'] {
  const inlines: ParagraphBlock['inlines'] = []
  const sortedNotes = [...footnotes].sort((a, b) => a.offset - b.offset)
  let noteIndex = 0
  const pushNotes = (offset: number) => {
    while (noteIndex < sortedNotes.length && sortedNotes[noteIndex]!.offset === offset) {
      const note = sortedNotes[noteIndex]!
      inlines.push({ type: 'footnoteRef', id: note.id, noteId: note.noteId })
      noteIndex += 1
    }
  }

  let index = 0
  pushNotes(0)
  while (index < chars.length) {
    const current = chars[index]!
    if (current.ch === '\t' || current.ch === '\n') {
      inlines.push(
        current.ch === '\t'
          ? { type: 'tab', id: `tab_${index}` }
          : { type: 'break', id: `br_${index}`, kind: 'line' },
      )
      index += 1
      pushNotes(index)
      continue
    }
    let end = index + 1
    while (
      end < chars.length &&
      chars[end]!.ch !== '\t' &&
      chars[end]!.ch !== '\n' &&
      chars[end]!.href === current.href &&
      sameProps(chars[end]!.props, current.props)
    ) {
      end += 1
    }
    const text = chars.slice(index, end).map((char) => char.ch).join('')
    if (current.href) {
      inlines.push({
        type: 'hyperlink',
        id: `link_${index}`,
        href: current.href,
        children: [{ type: 'text', id: `run_${index}`, text, properties: current.props }],
      })
    } else {
      inlines.push({ type: 'text', id: `run_${index}`, text, properties: current.props })
    }
    index = end
    pushNotes(index)
  }
  return inlines
}

function sameProps(a: RunProperties, b: RunProperties): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const key of keys) {
    if (a[key as keyof RunProperties] !== b[key as keyof RunProperties]) return false
  }
  return true
}

export function paragraphPlainText(block: ParagraphBlock): string {
  return paragraphToChars(block).chars.map((char) => char.ch).join('')
}

export function blockPlainText(block: BlockNode): string {
  if (block.type === 'paragraph') return paragraphPlainText(block)
  if (block.type === 'table') {
    return block.rows
      .map((row) => row.cells.map((cell) => cell.blocks.map((child) => blockPlainText(child)).join(' ')).join('\t'))
      .join('\n')
  }
  if (block.type === 'image') return block.caption ? `${block.alt}\n${block.caption}` : block.alt
  return ''
}

export function documentPlainText(document: WordoraDocument): string {
  const parts: string[] = []
  for (const section of document.sections) {
    for (const block of section.blocks) {
      const text = blockPlainText(block)
      if (text) parts.push(text)
    }
  }
  for (const note of document.footnotes) {
    const text = note.blocks.map((block) => paragraphPlainText(block)).join(' ')
    if (text) parts.push(text)
  }
  return parts.join('\n')
}

export interface DocumentStatistics {
  words: number
  characters: number
  charactersExcludingSpaces: number
  paragraphs: number
  pages?: number
}

export function documentStatistics(document: WordoraDocument): DocumentStatistics {
  const text = documentPlainText(document)
  let paragraphs = 0
  for (const section of document.sections) {
    for (const block of section.blocks) if (block.type === 'paragraph') paragraphs += 1
  }
  return {
    words: countWords(text),
    characters: text.length,
    charactersExcludingSpaces: text.replaceAll(/\s/g, '').length,
    paragraphs,
  }
}

export function findBlock(document: WordoraDocument, blockId: string): { sectionIndex: number; blockIndex: number; block: BlockNode } | null {
  for (let sectionIndex = 0; sectionIndex < document.sections.length; sectionIndex += 1) {
    const section = document.sections[sectionIndex]!
    for (let blockIndex = 0; blockIndex < section.blocks.length; blockIndex += 1) {
      const block = section.blocks[blockIndex]!
      if (block.id === blockId) return { sectionIndex, blockIndex, block }
      if (block.type === 'table') {
        for (const row of block.rows) {
          for (const cell of row.cells) {
            const nested = cell.blocks.find((child) => child.id === blockId)
            if (nested) return { sectionIndex, blockIndex, block: nested }
          }
        }
      }
    }
  }
  return null
}

export function replaceBlock(document: WordoraDocument, blockId: string, replacement: BlockNode): WordoraDocument {
  return mapBlocks(document, (block) => (block.id === blockId ? replacement : block))
}

export function mapBlocks(document: WordoraDocument, mapper: (block: BlockNode) => BlockNode): WordoraDocument {
  return {
    ...document,
    sections: document.sections.map((section) => ({
      ...section,
      blocks: section.blocks.map((block) => {
        if (block.type === 'table') {
          return {
            ...block,
            rows: block.rows.map((row) => ({
              ...row,
              cells: row.cells.map((cell) => ({
                ...cell,
                blocks: cell.blocks.map((child) => mapper(child)),
              })),
            })),
          }
        }
        return mapper(block)
      }),
    })),
  }
}

export function headingsOf(document: WordoraDocument): Array<{ id: string; level: number; text: string }> {
  const headings: Array<{ id: string; level: number; text: string }> = []
  for (const section of document.sections) {
    for (const block of section.blocks) {
      if (block.type !== 'paragraph') continue
      const styleId = block.properties.styleId
      if (!styleId) continue
      if (styleId === 'title') headings.push({ id: block.id, level: 0, text: paragraphPlainText(block) })
      const match = /^heading([1-6])$/.exec(styleId)
      if (match) headings.push({ id: block.id, level: Number(match[1]), text: paragraphPlainText(block) })
    }
  }
  return headings
}

export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}
