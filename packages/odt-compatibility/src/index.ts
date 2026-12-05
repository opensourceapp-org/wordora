import {
  createDocument,
  paragraph,
  paragraphPlainText,
  type BlockNode,
  type CompatibilityFormat,
  type CompatibilityIssue,
  type CompatibilityReport,
  type WordoraDocument,
} from '@wordora/document-model'
import { escapeXml, WordoraError } from '@wordora/shared'
import { DOMParser } from '@xmldom/xmldom'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'

const OFFICE = 'urn:oasis:names:tc:opendocument:xmlns:office:1.0'
const TEXT = 'urn:oasis:names:tc:opendocument:xmlns:text:1.0'

export interface OdtPackage {
  data: Uint8Array
  report: CompatibilityReport
}

export function importOdt(data: Uint8Array, title = 'Untitled document', format: Extract<CompatibilityFormat, 'odt' | 'ott'> = 'odt'): { document: WordoraDocument; report: CompatibilityReport } {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(data)
  } catch {
    throw new WordoraError('odt-invalid', 'This file is not a readable OpenDocument package.')
  }
  const content = files['content.xml']
  if (!content) throw new WordoraError('odt-invalid', 'This OpenDocument file has no content.xml.')
  return readOfficeText(strFromU8(content), title, format)
}

export function importFlatOdt(source: string, title = 'Untitled document'): { document: WordoraDocument; report: CompatibilityReport } {
  return readOfficeText(source, title, 'fodt')
}

export function exportOdt(document: WordoraDocument): OdtPackage {
  const issues: CompatibilityIssue[] = []
  const preserved = ['paragraphs']
  const story = document.sections
    .flatMap((section) => section.blocks.map((block) => odtBlock(block, issues)))
    .join('')
  if (document.footnotes.length > 0 || document.comments.length > 0) {
    issues.push({
      level: 'unsupported',
      code: 'odt-notes',
      feature: 'Notes',
      message: 'Footnotes and comments stay in Wordora and were not written into this ODT file.',
    })
  }
  const content = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="${OFFICE}" xmlns:text="${TEXT}" office:version="1.3">
  <office:body><office:text>${story}</office:text></office:body>
</office:document-content>`
  const manifest = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0">
  <manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`
  const data = zipSync({
    mimetype: [strToU8('application/vnd.oasis.opendocument.text'), { level: 0 }],
    'content.xml': strToU8(content),
    'META-INF/manifest.xml': strToU8(manifest),
  })
  return {
    data,
    report: {
      direction: 'export',
      format: 'odt',
      issues,
      preserved,
      generatedAt: new Date().toISOString(),
    },
  }
}

function odtBlock(block: BlockNode, issues: CompatibilityIssue[]): string {
  if (block.type === 'paragraph') {
    const text = escapeXml(paragraphPlainText(block))
    const level = headingLevel(block.properties.styleId)
    if (level) return `<text:h text:outline-level="${level}">${text}</text:h>`
    return `<text:p>${text}</text:p>`
  }
  issues.push({
    level: 'unsupported',
    code: `odt-${block.type}`,
    feature: block.type,
    message: `A ${block.type} block was kept in Wordora and was not written into this ODT file.`,
  })
  return ''
}

function headingLevel(styleId: string | undefined): number | null {
  if (styleId === 'title') return 1
  const match = /^heading([1-6])$/.exec(styleId ?? '')
  return match ? Number(match[1]) : null
}

interface XmlNode {
  nodeType: number
  nodeName: string
  localName?: string
  nodeValue?: string | null
  childNodes: ArrayLike<XmlNode>
  getAttribute?: (name: string) => string | null
}

function readOfficeText(source: string, title: string, format: Extract<CompatibilityFormat, 'odt' | 'ott' | 'fodt'>): { document: WordoraDocument; report: CompatibilityReport } {
  const root = new DOMParser().parseFromString(source, 'text/xml') as unknown as XmlNode
  const blocks: BlockNode[] = []
  const seen = new Set<string>()
  const visit = (node: XmlNode) => {
    if (node.nodeType === 9 || node.nodeType === 11) {
      for (let index = 0; index < node.childNodes.length; index += 1) {
        const child = node.childNodes[index]
        if (child) visit(child)
      }
      return
    }
    if (node.nodeType !== 1) return
    const name = localName(node)
    if (name === 'h' || name === 'p') {
      const text = textOf(node).replace(/\s+/g, ' ').trim()
      if (name === 'h') {
        const level = Math.min(6, Math.max(1, Number(node.getAttribute?.('text:outline-level') ?? '1')))
        blocks.push(paragraph(text, { styleId: `heading${level}` }))
      } else if (text) {
        blocks.push(paragraph(text, { styleId: 'normal' }))
      }
      return
    }
    if (name === 'table' || name === 'frame' || name === 'list') {
      if (!seen.has(name)) {
        seen.add(name)
      }
    }
    for (let index = 0; index < node.childNodes.length; index += 1) {
      const child = node.childNodes[index]
      if (child) visit(child)
    }
  }
  visit(root)
  const issues: CompatibilityIssue[] = [...seen].map((name) => ({
    level: 'unsupported' as const,
    code: `odt-${name}`,
    feature: name,
    message: `OpenDocument “${name}” content was reported and not reconstructed.`,
  }))
  if (format === 'ott') {
    issues.push({
      level: 'warning',
      code: 'ott-template',
      feature: 'Template',
      message: 'This OpenDocument template was opened as a document. The template flag was not kept.',
    })
  }
  const document = createDocument(title)
  document.sections[0]!.blocks = blocks.length > 0 ? blocks : [paragraph('', { styleId: 'normal' })]
  const report: CompatibilityReport = {
    direction: 'import',
    format,
    issues,
    preserved: ['paragraphs'],
    generatedAt: new Date().toISOString(),
  }
  document.compatibility = report
  return { document, report }
}

function localName(node: XmlNode): string {
  return (node.localName || node.nodeName.split(':').pop() || '').toLowerCase()
}

function textOf(node: XmlNode): string {
  let value = ''
  for (let index = 0; index < node.childNodes.length; index += 1) {
    const child = node.childNodes[index]
    if (!child) continue
    if (child.nodeType === 3) value += child.nodeValue ?? ''
    else if (child.nodeType === 1) {
      const name = localName(child)
      if (name === 's') value += ' '
      else if (name === 'tab') value += '\t'
      else if (name === 'line-break') value += '\n'
      else value += textOf(child)
    }
  }
  return value
}
