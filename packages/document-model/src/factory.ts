import { createId } from '@wordora/shared'
import { CLASSIC_THEME, defaultNumbering, defaultSectionProperties, defaultStyles } from './styles'
import type {
  BlockNode,
  HeaderFooter,
  ParagraphBlock,
  RunProperties,
  Section,
  TextInline,
  WordoraDocument,
} from './types'

export function textRun(text: string, properties: RunProperties = {}, id = createId('run')): TextInline {
  return { type: 'text', id, text, properties }
}

export function paragraph(
  text = '',
  properties: ParagraphBlock['properties'] = { styleId: 'normal' },
  extras: Partial<Pick<ParagraphBlock, 'id' | 'numbering' | 'inlines'>> = {},
): ParagraphBlock {
  return {
    type: 'paragraph',
    id: extras.id ?? createId('p'),
    properties,
    numbering: extras.numbering,
    inlines: extras.inlines ?? (text.length > 0 ? [textRun(text)] : []),
  }
}

export function emptyHeader(): HeaderFooter {
  return { id: createId('hf'), blocks: [paragraph('')] }
}

export function section(blocks: BlockNode[] = [paragraph('')], properties = defaultSectionProperties()): Section {
  return {
    id: createId('sec'),
    properties,
    blocks,
    header: emptyHeader(),
    footer: emptyHeader(),
  }
}

export function createDocument(title = 'Untitled document', now = new Date().toISOString()): WordoraDocument {
  return {
    schemaVersion: 1,
    id: createId('doc'),
    metadata: {
      title,
      creator: 'Wordora',
      description: '',
      subject: '',
      keywords: [],
      createdAt: now,
      updatedAt: now,
      revision: 1,
      language: 'en',
    },
    theme: CLASSIC_THEME,
    styles: defaultStyles(CLASSIC_THEME),
    numbering: defaultNumbering(),
    sections: [section()],
    footnotes: [],
    endnotes: [],
    comments: [],
    bookmarks: [],
  }
}

export function cloneDocument<T>(value: T): T {
  return structuredClone(value)
}

export function touchMetadata(document: WordoraDocument, now = new Date().toISOString()): WordoraDocument {
  return {
    ...document,
    metadata: {
      ...document.metadata,
      updatedAt: now,
      revision: document.metadata.revision + 1,
    },
  }
}
