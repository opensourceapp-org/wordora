import { WordoraError } from '@wordora/shared'
import type { WordoraDocument } from './types'

export function parseWordoraDocument(input: unknown): WordoraDocument {
  if (!input || typeof input !== 'object') {
    throw new WordoraError('invalid-document', 'This file is not a Wordora document.')
  }
  const value = input as Partial<WordoraDocument>
  if (typeof value.schemaVersion !== 'number' || !('sections' in value)) {
    throw new WordoraError('invalid-document', 'This file is not a Wordora document.')
  }
  if (value.schemaVersion !== 1) {
    throw new WordoraError('unsupported-schema', 'This Wordora document uses a schema this version cannot open.')
  }
  if (typeof value.id !== 'string' || !value.metadata || typeof value.metadata !== 'object') {
    throw new WordoraError('invalid-document', 'The document is missing its identity.')
  }
  if (!Array.isArray(value.sections) || value.sections.length === 0) {
    throw new WordoraError('invalid-document', 'The document has no sections.')
  }
  if (!Array.isArray(value.styles) || !Array.isArray(value.numbering)) {
    throw new WordoraError('invalid-document', 'The document is missing styles or numbering.')
  }
  for (const section of value.sections) {
    if (!section || typeof section !== 'object' || !Array.isArray(section.blocks) || !section.properties) {
      throw new WordoraError('invalid-document', 'A section in this document is incomplete.')
    }
  }
  return value as WordoraDocument
}
