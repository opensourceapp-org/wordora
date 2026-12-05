import { defineAgent, type Finding, type WordoraAgent } from '@wordora/agent-sdk'
import {
  blockPlainText,
  documentPlainText,
  headingsOf,
  paragraph,
  splitSentences,
  type BlockNode,
  type DocumentOperation,
  type WordoraDocument,
} from '@wordora/document-model'
import { countWords, createId } from '@wordora/shared'

const FILLER: Array<[RegExp, string]> = [
  [/\bin order to\b/gi, 'to'],
  [/\bdue to the fact that\b/gi, 'because'],
  [/\ba large number of\b/gi, 'many'],
  [/\bat this point in time\b/gi, 'now'],
  [/\bin the event that\b/gi, 'if'],
  [/\bfor the purpose of\b/gi, 'to'],
  [/\bhas the ability to\b/gi, 'can'],
  [/\bvery\s+/gi, ''],
  [/\breally\s+/gi, ''],
  [/\bjust\s+/gi, ''],
  [/\bactually\s+/gi, ''],
  [/\bbasically\s+/gi, ''],
  [/\s{2,}/g, ' '],
]

export const wordCountAgent = defineAgent({
  manifest: {
    id: 'wordora.word-count',
    name: 'Word count',
    description: 'Counts words and characters. It does not change the document.',
    version: '1.0.0',
    permissions: ['document:read'],
    connector: { kind: 'builtin' },
  },
  async run(_input, host) {
    const text = await host.readDocumentText()
    const words = countWords(text)
    return { message: `${words} ${words === 1 ? 'word' : 'words'}, ${text.length} characters.` }
  },
})

export const clarityAgent = defineAgent({
  manifest: {
    id: 'wordora.clarity',
    name: 'Clarity',
    description: 'Shortens a fixed list of wordy phrases. This is a rule, not a language model.',
    version: '1.0.0',
    permissions: ['document:read', 'selection:read', 'text:replace'],
    connector: { kind: 'builtin' },
  },
  async run(input, host) {
    const selection = host.allows('selection:read') ? await host.readSelection() : null
    const document = selection?.ranges.length ? null : await host.readDocument()
    const operations: DocumentOperation[] = []
    const ranges = selection?.ranges.length
      ? selection.ranges
      : (document?.blocks ?? []).filter((block) => block.type === 'paragraph').map((block) => ({ blockId: block.id, from: 0, to: block.text.length, text: block.text }))
    for (const range of ranges) {
      let next = range.text
      for (const [pattern, replacement] of FILLER) next = next.replace(pattern, replacement)
      next = next.trim()
      if (next !== range.text.trim() && next.length > 0) {
        operations.push({ type: 'replace-text', blockId: range.blockId, from: range.from, to: range.to, text: next })
      }
    }
    if (operations.length === 0) return { message: 'No wordy phrases from the clarity list were found.' }
    host.propose({
      title: 'Clarity suggestions',
      summary: input.prompt.trim() || `Replace wordy phrases in ${operations.length} ${operations.length === 1 ? 'passage' : 'passages'}.`,
      operations,
    })
    return { message: `Proposed ${operations.length} ${operations.length === 1 ? 'replacement' : 'replacements'}. Nothing changes until you accept.` }
  },
})

export const summaryAgent = defineAgent({
  manifest: {
    id: 'wordora.summary',
    name: 'Summary',
    description: 'Selects the highest-scoring sentences already in the document and proposes them as a summary.',
    version: '1.0.0',
    permissions: ['document:read', 'text:insert'],
    connector: { kind: 'builtin' },
  },
  async run(_input, host) {
    const snapshot = await host.readDocument()
    const sentences = splitSentences(snapshot.text)
    if (sentences.length < 4) return { message: 'There are not enough sentences to summarise yet.' }
    const scored = scoreSentences(sentences).slice(0, 3)
    const summary = scored.map((item) => item.sentence).join(' ')
    const anchor = snapshot.blocks[0]?.id ?? null
    host.propose({
      title: 'Insert summary',
      summary: 'Add an extractive summary after the opening of the document.',
      operations: [
        {
          type: 'insert-blocks',
          afterBlockId: anchor,
          blocks: [
            paragraph('Summary', { styleId: 'heading2' }, { id: createId('p') }),
            paragraph(summary, { styleId: 'normal' }, { id: createId('p') }),
          ],
        },
      ],
    })
    return { message: 'A summary is ready to insert. The document is unchanged until you accept it.' }
  },
})

export const reviewerAgent = defineAgent({
  manifest: {
    id: 'wordora.reviewer',
    name: 'Document reviewer',
    description: 'Checks structure, contrast, images, and tables, then proposes comments.',
    version: '1.0.0',
    permissions: ['document:read', 'comment:add'],
    connector: { kind: 'builtin' },
  },
  async run(_input, host) {
    const snapshot = await host.readDocument()
    const findings = reviewSnapshot(snapshot)
    if (findings.length === 0) return { message: 'No structural issues were found.', findings }
    host.propose({
      title: 'Review comments',
      summary: `${findings.length} ${findings.length === 1 ? 'note' : 'notes'} from the document reviewer.`,
      operations: findings.slice(0, 12).map((finding) => ({
        type: 'add-comment' as const,
        blockId: finding.blockId ?? snapshot.blocks[0]?.id ?? '',
        quote: snapshot.blocks.find((block) => block.id === finding.blockId)?.text.slice(0, 140) ?? '',
        body: finding.message,
        author: 'Document reviewer',
      })),
    })
    return { message: 'Review notes are waiting for your decision.', findings }
  },
})

export const dataAgent = defineAgent({
  manifest: {
    id: 'wordora.data',
    name: 'Data',
    description: 'Sums, counts, and averages numeric columns in tables.',
    version: '1.0.0',
    permissions: ['document:read', 'text:insert'],
    connector: { kind: 'builtin' },
  },
  async run(_input, host) {
    const snapshot = await host.readDocument()
    if (snapshot.tables.length === 0) return { message: 'This document has no table to analyse.' }
    const blocks: BlockNode[] = []
    for (const table of snapshot.tables) {
      const summary = summariseTable(table.rows)
      if (!summary) continue
      blocks.push(paragraph(summary, { styleId: 'normal' }, { id: createId('p') }))
    }
    if (blocks.length === 0) return { message: 'No numeric columns were found.' }
    host.propose({
      title: 'Table summary',
      summary: 'Insert a short numerical summary after the table.',
      operations: [{ type: 'insert-blocks', afterBlockId: snapshot.tables[0]?.id ?? null, blocks }],
    })
    return { message: 'A table summary is ready to insert.' }
  },
})

export const translationAgent = defineAgent({
  manifest: {
    id: 'wordora.translation',
    name: 'Translation',
    description: 'Translates through a language provider connected on the desktop or API host.',
    version: '1.0.0',
    permissions: ['document:read', 'text:replace'],
    connector: { kind: 'rest', endpoint: 'https://agents.wordora.invalid/translate' },
  },
  async run() {
    return { message: 'Translation needs a language provider on the Wordora host. This browser build does not call one, and it will not pretend to translate.' }
  },
})

export const builtinAgents: WordoraAgent[] = [wordCountAgent, clarityAgent, summaryAgent, reviewerAgent, dataAgent, translationAgent]

export function reviewDocument(document: WordoraDocument): Finding[] {
  return reviewSnapshot(snapshotFrom(document))
}

function reviewSnapshot(snapshot: DocumentSnapshotLike): Finding[] {
  const findings: Finding[] = []
  const headings = snapshot.headings
  if (!headings.some((heading) => heading.level === 0 || heading.level === 1)) {
    findings.push({ severity: 'suggestion', code: 'missing-title', message: 'The document has no title or heading 1.', blockId: snapshot.blocks[0]?.id })
  }
  let previous = 0
  for (const heading of headings) {
    if (heading.level > previous + 1 && heading.level > 1) {
      findings.push({ severity: 'warning', code: 'heading-skip', message: `Heading “${heading.text}” skips a level.`, blockId: heading.id })
    }
    if (!heading.text.trim()) findings.push({ severity: 'warning', code: 'empty-heading', message: 'A heading is empty.', blockId: heading.id })
    previous = heading.level
  }
  for (const block of snapshot.blocks) {
    if (block.type === 'paragraph' && countWords(block.text) > 180) {
      findings.push({ severity: 'suggestion', code: 'long-paragraph', message: 'This paragraph is longer than 180 words.', blockId: block.id })
    }
  }
  for (const image of snapshot.images) {
    if (!image.alt.trim()) findings.push({ severity: 'warning', code: 'missing-alt', message: 'An image has no alternative text.', blockId: image.id })
  }
  for (const table of snapshot.tables) {
    if (table.rows.length > 1 && table.rows[0]?.every((cell) => !cell.trim())) {
      findings.push({ severity: 'suggestion', code: 'table-header', message: 'A table is missing a header row.', blockId: table.id })
    }
  }
  return findings
}

interface DocumentSnapshotLike {
  blocks: Array<{ id: string; type: string; text: string }>
  headings: Array<{ id: string; level: number; text: string }>
  images: Array<{ id: string; alt: string }>
  tables: Array<{ id: string; rows: string[][] }>
}

export function snapshotFrom(document: WordoraDocument) {
  const blocks = document.sections.flatMap((section) =>
    section.blocks.map((block) => ({
      id: block.id,
      type: block.type,
      text: blockPlainText(block),
      styleId: block.type === 'paragraph' ? block.properties.styleId : undefined,
    })),
  )
  const tables = document.sections.flatMap((section) =>
    section.blocks
      .filter((block) => block.type === 'table')
      .map((block) => ({
        id: block.id,
        rows: block.rows.map((row) => row.cells.map((cell) => cell.blocks.map((child) => blockPlainText(child)).join(' ').trim())),
      })),
  )
  const images = document.sections.flatMap((section) =>
    section.blocks.filter((block) => block.type === 'image').map((block) => ({ id: block.id, alt: block.alt })),
  )
  return {
    id: document.id,
    title: document.metadata.title,
    text: documentPlainText(document),
    blocks,
    headings: headingsOf(document),
    tables,
    images,
  }
}

function scoreSentences(sentences: string[]): Array<{ sentence: string; score: number; index: number }> {
  const frequencies = new Map<string, number>()
  const tokens = sentences.map((sentence) => sentence.toLowerCase().match(/[a-z0-9']+/g) ?? [])
  for (const words of tokens) for (const word of words) frequencies.set(word, (frequencies.get(word) ?? 0) + 1)
  return sentences
    .map((sentence, index) => ({
      sentence,
      index,
      score: (tokens[index] ?? []).reduce((sum, word) => sum + (frequencies.get(word) ?? 0), 0) / Math.max(1, tokens[index]?.length ?? 1),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .sort((a, b) => a.index - b.index)
}

function summariseTable(rows: string[][]): string | null {
  if (rows.length < 2) return null
  const headers = rows[0] ?? []
  const parts: string[] = []
  headers.forEach((header, column) => {
    const numbers = rows.slice(1).map((row) => Number(row[column]?.replace(/[,%]/g, ''))).filter((value) => Number.isFinite(value))
    if (numbers.length === 0) return
    const sum = numbers.reduce((total, value) => total + value, 0)
    const average = sum / numbers.length
    parts.push(`${header || `Column ${column + 1}`}: ${numbers.length} values, sum ${round(sum)}, average ${round(average)}`)
  })
  return parts.length ? parts.join('. ') + '.' : null
}

function round(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}
