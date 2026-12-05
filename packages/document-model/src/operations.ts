import { createId } from '@wordora/shared'
import { cloneDocument } from './factory'
import { charsToInlines, findBlock, mapBlocks, paragraphPlainText, paragraphToChars } from './text'
import type { ApplyResult, BlockNode, DocumentOperation, ParagraphBlock, RunProperties, WordoraDocument } from './types'

export function applyOperations(document: WordoraDocument, operations: DocumentOperation[]): ApplyResult {
  let next = cloneDocument(document)
  const warnings: string[] = []
  for (const operation of operations) {
    const result = applyOperation(next, operation)
    next = result.document
    warnings.push(...result.warnings)
  }
  return { document: next, warnings }
}

function applyOperation(document: WordoraDocument, operation: DocumentOperation): ApplyResult {
  switch (operation.type) {
    case 'replace-text':
    case 'insert-text':
    case 'format-text':
      return editParagraph(document, operation)
    case 'insert-blocks':
      return { document: insertBlocks(document, operation.afterBlockId, operation.blocks, operation.sectionId), warnings: [] }
    case 'replace-block':
      return { document: replaceExisting(document, operation.blockId, operation.blocks), warnings: [] }
    case 'add-comment':
      return {
        document: {
          ...document,
          comments: [
            ...document.comments,
            {
              id: createId('c'),
              blockId: operation.blockId,
              quote: operation.quote,
              resolved: false,
              orphan: false,
              comments: [
                {
                  id: createId('m'),
                  author: operation.author,
                  createdAt: new Date().toISOString(),
                  body: operation.body,
                },
              ],
            },
          ],
        },
        warnings: [],
      }
    case 'update-section':
      return {
        document: {
          ...document,
          sections: document.sections.map((section) =>
            section.id === operation.sectionId ? { ...section, properties: operation.properties } : section,
          ),
        },
        warnings: [],
      }
    default: {
      const exhaustive: never = operation
      return { document, warnings: [`Unknown operation ${JSON.stringify(exhaustive)}`] }
    }
  }
}

function editParagraph(document: WordoraDocument, operation: Extract<DocumentOperation, { type: 'replace-text' | 'insert-text' | 'format-text' }>): ApplyResult {
  const found = findBlock(document, operation.blockId)
  if (!found || found.block.type !== 'paragraph') {
    return { document, warnings: [`No paragraph ${operation.blockId} for ${operation.type}.`] }
  }
  const warnings: string[] = []
  const updated = mutateParagraph(found.block, operation, warnings)
  return {
    document: mapBlocks(document, (block) => (block.id === operation.blockId && block.type === 'paragraph' ? updated : block)),
    warnings,
  }
}

function mutateParagraph(
  block: ParagraphBlock,
  operation: Extract<DocumentOperation, { type: 'replace-text' | 'insert-text' | 'format-text' }>,
  warnings: string[],
): ParagraphBlock {
  const flat = paragraphToChars(block)
  const chars = flat.chars
  const from = operation.type === 'insert-text' ? operation.offset : operation.from
  const to = operation.type === 'insert-text' ? operation.offset : operation.to
  const boundedFrom = clamp(from, 0, chars.length)
  const boundedTo = clamp(to, boundedFrom, chars.length)
  let footnotes = flat.footnotes.map((note) => ({ ...note }))
  const dropped = footnotes.filter((note) => note.offset > boundedFrom && note.offset < boundedTo)
  if (dropped.length > 0) warnings.push('A footnote reference was removed by the edit.')
  footnotes = footnotes.filter((note) => note.offset <= boundedFrom || note.offset >= boundedTo)

  if (operation.type === 'format-text') {
    const props = operation.properties
    const next = chars.map((char, index) => (index >= boundedFrom && index < boundedTo ? { ...char, props: { ...char.props, ...props } } : char))
    return { ...block, inlines: charsToInlines(next, footnotes) }
  }

  const inserted = operation.type === 'insert-text' || operation.type === 'replace-text' ? operation.text : ''
  const props: RunProperties = chars[boundedFrom]?.props ?? chars[boundedFrom - 1]?.props ?? {}
  const href = chars[boundedFrom]?.href ?? chars[boundedFrom - 1]?.href
  const added = [...inserted].map((ch) => ({ ch, props: { ...props }, href }))
  const next = [...chars.slice(0, boundedFrom), ...added, ...chars.slice(boundedTo)]
  const delta = added.length - (boundedTo - boundedFrom)
  footnotes = footnotes.map((note) => (note.offset >= boundedTo ? { ...note, offset: note.offset + delta } : note))
  return { ...block, inlines: charsToInlines(next, footnotes) }
}

function insertBlocks(document: WordoraDocument, afterBlockId: string | null, blocks: BlockNode[], sectionId?: string): WordoraDocument {
  const sections = document.sections.map((section) => ({ ...section, blocks: [...section.blocks] }))
  const target = sectionId ? sections.find((section) => section.id === sectionId) : sections[0]
  if (!target) return document
  if (!afterBlockId) {
    target.blocks = [...blocks, ...target.blocks]
    return { ...document, sections }
  }
  const index = target.blocks.findIndex((block) => block.id === afterBlockId)
  if (index === -1) {
    target.blocks = [...target.blocks, ...blocks]
    return { ...document, sections }
  }
  target.blocks.splice(index + 1, 0, ...blocks)
  return { ...document, sections }
}

function replaceExisting(document: WordoraDocument, blockId: string, blocks: BlockNode[]): WordoraDocument {
  return {
    ...document,
    sections: document.sections.map((section) => {
      const index = section.blocks.findIndex((block) => block.id === blockId)
      if (index === -1) return section
      const next = [...section.blocks]
      next.splice(index, 1, ...blocks)
      return { ...section, blocks: next }
    }),
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function paragraphText(block: ParagraphBlock): string {
  return paragraphPlainText(block)
}
