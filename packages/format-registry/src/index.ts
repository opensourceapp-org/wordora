export type Capability = 'none' | 'partial' | 'supported'

export type EditingMode = 'none' | 'model'

export type RoundTripStatus = 'not-applicable' | 'not-tested' | 'subset'

export type FormatFamily = 'microsoft' | 'opendocument' | 'web' | 'publication' | 'wordora'

export interface FormatRecord {
  id: string
  label: string
  extensions: string[]
  family: FormatFamily
  import: Capability
  editing: EditingMode
  export: Capability
  fidelity: 'none' | 'text' | 'partial' | 'layout'
  roundTrip: RoundTripStatus
  summary: string
  limitations: string[]
}

export const FORMATS: FormatRecord[] = [
  {
    id: 'docx',
    label: 'Word document',
    extensions: ['.docx'],
    family: 'microsoft',
    import: 'partial',
    editing: 'model',
    export: 'partial',
    fidelity: 'partial',
    roundTrip: 'subset',
    summary: 'Office Open XML documents open into the Wordora model and can be written back as a new DOCX.',
    limitations: [
      'The tested subset covers paragraphs, styles, tables, images, hyperlinks, footnotes, headers, and section size.',
      'Export is not a byte-preserving round trip.',
      'Macros are never kept or run.',
    ],
  },
  {
    id: 'docm',
    label: 'Word macro-enabled document',
    extensions: ['.docm'],
    family: 'microsoft',
    import: 'partial',
    editing: 'model',
    export: 'none',
    fidelity: 'partial',
    roundTrip: 'not-tested',
    summary: 'The document part can be read with the DOCX importer. The macro project is discarded.',
    limitations: ['VBA is reported and never executed.', 'Wordora does not write a DOCM package.'],
  },
  {
    id: 'dotx',
    label: 'Word template',
    extensions: ['.dotx'],
    family: 'microsoft',
    import: 'partial',
    editing: 'model',
    export: 'none',
    fidelity: 'partial',
    roundTrip: 'not-tested',
    summary: 'A template opens as an ordinary document when it contains a word/document.xml story.',
    limitations: ['Template identity and attached galleries are not preserved.', 'Wordora does not export DOTX.'],
  },
  {
    id: 'dotm',
    label: 'Word macro-enabled template',
    extensions: ['.dotm'],
    family: 'microsoft',
    import: 'partial',
    editing: 'model',
    export: 'none',
    fidelity: 'partial',
    roundTrip: 'not-tested',
    summary: 'The story can be read. Macros in the template are discarded.',
    limitations: ['VBA is reported and never executed.', 'Wordora does not export DOTM.'],
  },
  {
    id: 'doc',
    label: 'Word 97–2003 document',
    extensions: ['.doc'],
    family: 'microsoft',
    import: 'none',
    editing: 'none',
    export: 'none',
    fidelity: 'none',
    roundTrip: 'not-tested',
    summary: 'DOC is a legacy binary format. Wordora does not parse it inside the editor.',
    limitations: [
      'Opening a binary DOC as text would corrupt it, so Wordora refuses the file.',
      'A later conversion adapter can call a headless LibreOffice or Collabora process. That adapter is not wired in.',
    ],
  },
  {
    id: 'odt',
    label: 'OpenDocument text',
    extensions: ['.odt'],
    family: 'opendocument',
    import: 'partial',
    editing: 'model',
    export: 'partial',
    fidelity: 'text',
    roundTrip: 'subset',
    summary: 'Headings and paragraphs move through the Wordora model. The package is not preserved.',
    limitations: ['Styles, frames, tables, and images in an ODT are reported rather than reconstructed.', 'Export writes a new, simple ODT.'],
  },
  {
    id: 'ott',
    label: 'OpenDocument template',
    extensions: ['.ott'],
    family: 'opendocument',
    import: 'partial',
    editing: 'model',
    export: 'none',
    fidelity: 'text',
    roundTrip: 'not-tested',
    summary: 'A text template is read with the same paragraph extractor as ODT.',
    limitations: ['The template flag is not preserved.', 'Wordora does not export OTT.'],
  },
  {
    id: 'fodt',
    label: 'Flat OpenDocument text',
    extensions: ['.fodt'],
    family: 'opendocument',
    import: 'partial',
    editing: 'model',
    export: 'none',
    fidelity: 'text',
    roundTrip: 'not-tested',
    summary: 'A single-file ODF XML story can be read for headings and paragraphs.',
    limitations: ['Flat XML packaging and named styles are not written back.'],
  },
  {
    id: 'sxw',
    label: 'OpenOffice.org 1.0 text',
    extensions: ['.sxw'],
    family: 'opendocument',
    import: 'none',
    editing: 'none',
    export: 'none',
    fidelity: 'none',
    roundTrip: 'not-tested',
    summary: 'The older SXW package is not parsed.',
    limitations: ['SXW needs the same kind of conversion engine as binary DOC. It is not opened as plain text.'],
  },
  {
    id: 'uot',
    label: 'Unified Office Format text',
    extensions: ['.uot'],
    family: 'opendocument',
    import: 'none',
    editing: 'none',
    export: 'none',
    fidelity: 'none',
    roundTrip: 'not-tested',
    summary: 'UOT is recognised and refused until a tested adapter exists.',
    limitations: ['There is no UOT importer or exporter in this build.'],
  },
  {
    id: 'rtf',
    label: 'Rich Text Format',
    extensions: ['.rtf'],
    family: 'microsoft',
    import: 'none',
    editing: 'none',
    export: 'none',
    fidelity: 'none',
    roundTrip: 'not-tested',
    summary: 'RTF is recognised and refused. Control words are not shown as the document.',
    limitations: ['An RTF adapter is not implemented. The file is not imported as plain text.'],
  },
  {
    id: 'txt',
    label: 'Plain text',
    extensions: ['.txt'],
    family: 'web',
    import: 'supported',
    editing: 'model',
    export: 'supported',
    fidelity: 'text',
    roundTrip: 'subset',
    summary: 'Each line becomes a paragraph. Export writes the paragraph text back.',
    limitations: ['There is no page setup, styling, or Unicode normalisation guarantee beyond the characters in the file.'],
  },
  {
    id: 'html',
    label: 'HTML',
    extensions: ['.html', '.htm'],
    family: 'web',
    import: 'partial',
    editing: 'model',
    export: 'partial',
    fidelity: 'partial',
    roundTrip: 'not-tested',
    summary: 'Headings, paragraphs, and list items are imported. Export writes a styled HTML document from the model.',
    limitations: ['Scripts and styles are dropped on import.', 'CSS layout, forms, and embedded objects are not a Wordora document.'],
  },
  {
    id: 'xml',
    label: 'XML',
    extensions: ['.xml'],
    family: 'web',
    import: 'none',
    editing: 'none',
    export: 'none',
    fidelity: 'none',
    roundTrip: 'not-tested',
    summary: 'A generic XML file has no document schema Wordora can assume.',
    limitations: ['Flat ODF uses .fodt. Office Open XML uses a package, not a lone .xml file.'],
  },
  {
    id: 'markdown',
    label: 'Markdown',
    extensions: ['.md', '.markdown'],
    family: 'web',
    import: 'partial',
    editing: 'model',
    export: 'partial',
    fidelity: 'partial',
    roundTrip: 'subset',
    summary: 'Headings, emphasis, lists, links, and simple tables are imported and exported.',
    limitations: ['Page setup, comments, and footnotes are not Markdown.', 'Images in Markdown become a reported placeholder on import.'],
  },
  {
    id: 'epub',
    label: 'EPUB',
    extensions: ['.epub'],
    family: 'publication',
    import: 'none',
    editing: 'none',
    export: 'none',
    fidelity: 'none',
    roundTrip: 'not-tested',
    summary: 'EPUB is a publication package, not a word-processing document.',
    limitations: ['There is no EPUB reader or writer. The package is not unpacked into the editor.'],
  },
  {
    id: 'pdf',
    label: 'PDF',
    extensions: ['.pdf'],
    family: 'publication',
    import: 'none',
    editing: 'none',
    export: 'partial',
    fidelity: 'layout',
    roundTrip: 'not-applicable',
    summary: 'Wordora can draw its own layout pages to PDF. It does not open a PDF as an editable document.',
    limitations: [
      'PDF viewing, annotation, and editing need a separate page model. They are not implemented.',
      'Export uses standard fonts, replaces characters outside WinAnsi, and does not embed images.',
    ],
  },
  {
    id: 'wordora',
    label: 'Wordora document',
    extensions: ['.wordora.json', '.json'],
    family: 'wordora',
    import: 'supported',
    editing: 'model',
    export: 'supported',
    fidelity: 'layout',
    roundTrip: 'subset',
    summary: 'The canonical JSON document is validated on open.',
    limitations: ['A .json file that is not a Wordora document is rejected.', 'Schema versions other than 1 do not open.'],
  },
]

const BY_EXTENSION = new Map<string, FormatRecord>()
for (const format of FORMATS) {
  for (const extension of format.extensions) BY_EXTENSION.set(extension, format)
}

export function formatForFilename(filename: string): FormatRecord | null {
  const lower = filename.toLowerCase()
  const ranked = [...BY_EXTENSION.keys()].sort((a, b) => b.length - a.length)
  const extension = ranked.find((item) => lower.endsWith(item))
  return extension ? BY_EXTENSION.get(extension) ?? null : null
}

export function formatById(id: string): FormatRecord | null {
  return FORMATS.find((format) => format.id === id) ?? null
}

export function acceptAttribute(): string {
  return FORMATS.flatMap((format) => format.extensions).join(',')
}

export function refusalMessage(format: FormatRecord): string {
  return `${format.label} is not opened in this version. ${format.limitations[0] ?? format.summary}`
}
