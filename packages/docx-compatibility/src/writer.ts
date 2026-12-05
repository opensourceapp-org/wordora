import {
  lengthToPt,
  lengthToTwip,
  paragraphPlainText,
  type BlockNode,
  type CompatibilityReport,
  type ImageBlock,
  type ParagraphBlock,
  type RunProperties,
  type Section,
  type WordoraDocument,
} from '@wordora/document-model'
import { escapeXml } from '@wordora/shared'
import { strToU8, zipSync } from 'fflate'

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing'
const A = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const PIC = 'http://schemas.openxmlformats.org/drawingml/2006/picture'

const STYLE_IDS: Record<string, string> = {
  normal: 'Normal',
  title: 'Title',
  subtitle: 'Subtitle',
  heading1: 'Heading1',
  heading2: 'Heading2',
  heading3: 'Heading3',
  heading4: 'Heading4',
  heading5: 'Heading5',
  heading6: 'Heading6',
}

export interface DocxPackage {
  data: Uint8Array
  report: CompatibilityReport
}

export function exportDocx(document: WordoraDocument, now = new Date().toISOString()): DocxPackage {
  const issues: CompatibilityReport['issues'] = []
  const preserved = new Set<string>()
  const files: Record<string, Uint8Array> = {}
  const relationships: string[] = []
  let relationshipId = 1
  const nextId = () => {
    relationshipId += 1
    return `rId${relationshipId}`
  }
  const addRel = (id: string, type: string, target: string, external = false) => {
    relationships.push(
      `<Relationship Id="${id}" Type="${type}" Target="${escapeXml(target)}"${external ? ' TargetMode="External"' : ''}/>`,
    )
  }

  addRel('rIdStyles', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles', 'styles.xml')
  addRel('rIdNumbering', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering', 'numbering.xml')

  footnoteNumbers = new Map(document.footnotes.map((note, index) => [note.id, String(index + 1)]))
  const footnotes = document.footnotes
  if (footnotes.length > 0) {
    addRel('rIdFootnotes', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes', 'footnotes.xml')
    preserved.add('footnotes')
  }
  if (document.endnotes.length > 0) {
    issues.push({
      level: 'unsupported',
      code: 'endnotes',
      feature: 'Endnotes',
      message: 'Endnotes are kept in the Wordora document and were not written into this DOCX file.',
    })
  }
  if (document.comments.length > 0) {
    issues.push({
      level: 'warning',
      code: 'comments',
      feature: 'Comments',
      message: 'Comments stay in Wordora and were not written into this DOCX file.',
    })
  }
  if (document.sections.some((section) => section.properties.watermark)) {
    issues.push({
      level: 'unsupported',
      code: 'watermark',
      feature: 'Watermark',
      message: 'The watermark is kept in Wordora and was not written into this DOCX file.',
    })
  }
  if (document.sections.some((section) => section.blocks.some((block) => block.type === 'paragraph' && block.numbering?.start != null))) {
    issues.push({
      level: 'warning',
      code: 'numbering-start',
      feature: 'Restart numbering',
      message: 'A numbering restart is kept in Wordora and was not written as a DOCX start override.',
    })
  }
  if (document.sections.some((section) => section.properties.pageBorder)) {
    issues.push({
      level: 'unsupported',
      code: 'page-border',
      feature: 'Page border',
      message: 'The page border is kept in Wordora and was not written into this DOCX file.',
    })
  }

  const media: Array<{ name: string; bytes: Uint8Array; contentType: string }> = []
  const body = document.sections
    .map((section, index) => renderSection(section, index === document.sections.length - 1, issues, preserved, media, addRel, nextId))
    .join('')

  files['word/document.xml'] = xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${W}" xmlns:r="${R}">
  <w:body>${body}</w:body>
</w:document>`)
  for (const [name, bytes] of takeStoryFiles()) files[`word/${name}`] = bytes
  files['word/styles.xml'] = xml(renderStyles(document))
  files['word/numbering.xml'] = xml(renderNumbering())
  files['word/footnotes.xml'] = xml(renderFootnotes(document))
  preserved.add('paragraphs')
  preserved.add('styles')
  preserved.add('section-properties')

  for (const image of media) files[`word/${image.name}`] = image.bytes

  const headerFooterOverrides: string[] = []
  for (const [path] of Object.entries(files)) {
    if (path.startsWith('word/header') || path.startsWith('word/footer')) {
      const contentType = path.includes('header')
        ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml'
        : 'application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml'
      headerFooterOverrides.push(`<Override PartName="/${path}" ContentType="${contentType}"/>`)
    }
  }

  files['word/_rels/document.xml.rels'] = xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${relationships.join('')}</Relationships>`)
  files['[Content_Types].xml'] = xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
  <Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
  ${headerFooterOverrides.join('')}
</Types>`)
  files['_rels/.rels'] = xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`)
  files['docProps/core.xml'] = xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/">
  <dc:title>${escapeXml(document.metadata.title)}</dc:title>
  <dc:subject>${escapeXml(document.metadata.subject)}</dc:subject>
  <dc:creator>${escapeXml(document.metadata.creator)}</dc:creator>
  <dc:description>${escapeXml(document.metadata.description)}</dc:description>
</cp:coreProperties>`)
  files['docProps/app.xml'] = xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>Wordora</Application>
</Properties>`)
  preserved.add('metadata')

  return {
    data: zipSync(files),
    report: {
      direction: 'export',
      format: 'docx',
      issues,
      preserved: [...preserved],
      generatedAt: now,
    },
  }
}

function renderSection(
  section: Section,
  last: boolean,
  issues: CompatibilityReport['issues'],
  preserved: Set<string>,
  media: Array<{ name: string; bytes: Uint8Array; contentType: string }>,
  addRel: (id: string, type: string, target: string, external?: boolean) => void,
  nextId: () => string,
): string {
  const blocks = section.blocks.map((block) => renderBlock(block, issues, preserved, media, addRel, nextId)).join('')
  const sect = renderSectPr(section, preserved, addRel, nextId)
  if (last) return `${blocks}${sect}`
  return `${blocks}<w:p><w:pPr>${sect}</w:pPr></w:p>`
}

function renderSectPr(
  section: Section,
  preserved: Set<string>,
  addRel: (id: string, type: string, target: string, external?: boolean) => void,
  nextId: () => string,
): string {
  const properties = section.properties
  const width = lengthToTwip(properties.page.orientation === 'landscape' ? properties.page.height : properties.page.width)
  const height = lengthToTwip(properties.page.orientation === 'landscape' ? properties.page.width : properties.page.height)
  const refs: string[] = []
  const stories: Array<['header' | 'footer', string, Section['header']]> = [
    ['header', 'default', section.header],
    ['footer', 'default', section.footer],
  ]
  if (properties.differentFirstPage && section.firstHeader) stories.push(['header', 'first', section.firstHeader])
  if (properties.differentFirstPage && section.firstFooter) stories.push(['footer', 'first', section.firstFooter])
  if (properties.differentOddEven && section.evenHeader) stories.push(['header', 'even', section.evenHeader])
  if (properties.differentOddEven && section.evenFooter) stories.push(['footer', 'even', section.evenFooter])
  for (const [kind, type, story] of stories) {
    const text = story.blocks.map((block) => (block.type === 'paragraph' ? paragraphPlainText(block) : '')).join('').trim()
    if (!text) continue
    const id = nextId()
    const file = `${kind}${id}.xml`
    const target = file
    addRel(id, `http://schemas.openxmlformats.org/officeDocument/2006/relationships/${kind}`, target)
    const tag = kind === 'header' ? 'hdr' : 'ftr'
    filesHolder.set(file, xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:${tag} xmlns:w="${W}"><w:p><w:r><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p></w:${tag}>`))
    refs.push(`<w:${kind}Reference w:type="${type}" r:id="${id}"/>`)
    preserved.add(kind === 'header' ? 'headers' : 'footers')
  }
  if (properties.columns.count > 1) preserved.add('columns')
  return `<w:sectPr>
    ${refs.join('')}
    ${properties.differentFirstPage ? '<w:titlePg/>' : ''}
    <w:pgSz w:w="${width}" w:h="${height}" w:orient="${properties.page.orientation}"/>
    <w:pgMar w:top="${lengthToTwip(properties.margins.top)}" w:right="${lengthToTwip(properties.margins.right)}" w:bottom="${lengthToTwip(properties.margins.bottom)}" w:left="${lengthToTwip(properties.margins.left)}" w:header="${lengthToTwip(properties.margins.header)}" w:footer="${lengthToTwip(properties.margins.footer)}"/>
    <w:cols w:num="${properties.columns.count}" w:space="${lengthToTwip(properties.columns.gap)}"/>
    ${properties.pageNumbers.enabled ? `<w:pgNumType w:start="${properties.pageNumbers.startAt}" w:fmt="${properties.pageNumbers.format === 'decimal' ? 'decimal' : properties.pageNumbers.format === 'lower-roman' ? 'lowerRoman' : 'upperRoman'}"/>` : ''}
  </w:sectPr>`
}

const filesHolder = new Map<string, Uint8Array>()
let footnoteNumbers = new Map<string, string>()

function renderBlock(
  block: BlockNode,
  issues: CompatibilityReport['issues'],
  preserved: Set<string>,
  media: Array<{ name: string; bytes: Uint8Array; contentType: string }>,
  addRel: (id: string, type: string, target: string, external?: boolean) => void,
  nextId: () => string,
): string {
  if (block.type === 'paragraph') return renderParagraph(block, preserved, addRel, nextId)
  if (block.type === 'pageBreak') return `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`
  if (block.type === 'sectionBreak') return ''
  if (block.type === 'image') return renderImage(block, issues, preserved, media, addRel, nextId)
  if (block.type === 'table') {
    preserved.add('tables')
    const rows = block.rows
      .map((row) => {
        const cells = row.cells
          .map((cell) => {
            const inner = cell.blocks.map((child) => renderBlock(child, issues, preserved, media, addRel, nextId)).join('') || '<w:p/>'
            const span = cell.colSpan > 1 ? `<w:gridSpan w:val="${cell.colSpan}"/>` : ''
            const fill = cell.properties.background ? `<w:shd w:val="clear" w:fill="${cell.properties.background.replace('#', '')}"/>` : ''
            return `<w:tc><w:tcPr>${span}${fill}</w:tcPr>${inner}</w:tc>`
          })
          .join('')
        return `<w:tr>${row.header ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${cells}</w:tr>`
      })
      .join('')
    return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/>${block.properties.borders ? '<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="D9D6CE"/><w:left w:val="single" w:sz="4" w:space="0" w:color="D9D6CE"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="D9D6CE"/><w:right w:val="single" w:sz="4" w:space="0" w:color="D9D6CE"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="D9D6CE"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="D9D6CE"/></w:tblBorders>' : ''}</w:tblPr>${rows}</w:tbl>`
  }
  return ''
}

function renderParagraph(
  block: ParagraphBlock,
  preserved: Set<string>,
  addRel: (id: string, type: string, target: string, external?: boolean) => void,
  nextId: () => string,
): string {
  const properties: string[] = []
  const styleId = block.properties.styleId ? STYLE_IDS[block.properties.styleId] ?? block.properties.styleId : 'Normal'
  properties.push(`<w:pStyle w:val="${escapeXml(styleId)}"/>`)
  if (block.properties.alignment) {
    const align = block.properties.alignment === 'justify' ? 'both' : block.properties.alignment
    properties.push(`<w:jc w:val="${align}"/>`)
  }
  if (block.numbering) {
    preserved.add('numbering')
    const numId = block.numbering.definitionId === 'decimal' ? 2 : 1
    properties.push(`<w:numPr><w:ilvl w:val="${block.numbering.level}"/><w:numId w:val="${numId}"/></w:numPr>`)
  }
  const runs = block.inlines
    .map((inline) => {
      if (inline.type === 'text') return renderRun(inline.text, inline.properties)
      if (inline.type === 'tab') return '<w:r><w:tab/></w:r>'
      if (inline.type === 'break') return `<w:r><w:br${inline.kind === 'page' ? ' w:type="page"' : ''}/></w:r>`
      if (inline.type === 'footnoteRef') {
        return `<w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:footnoteReference w:id="${footnoteNumbers.get(inline.noteId) ?? '1'}"/></w:r>`
      }
      if (inline.type === 'hyperlink') {
        preserved.add('hyperlinks')
        const id = nextId()
        addRel(id, 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink', inline.href, true)
        const inner = inline.children.map((child) => renderRun(child.text, child.properties)).join('')
        return `<w:hyperlink r:id="${id}">${inner}</w:hyperlink>`
      }
      if (inline.type === 'field') return renderRun(inline.fieldType === 'page' ? '' : inline.fieldType, {})
      return ''
    })
    .join('')
  return `<w:p><w:pPr>${properties.join('')}</w:pPr>${runs}</w:p>`
}

function renderRun(text: string, properties: RunProperties): string {
  const rPr: string[] = []
  if (properties.bold) rPr.push('<w:b/>')
  if (properties.italic) rPr.push('<w:i/>')
  if (properties.underline) rPr.push('<w:u w:val="single"/>')
  if (properties.strike) rPr.push('<w:strike/>')
  if (properties.superscript) rPr.push('<w:vertAlign w:val="superscript"/>')
  if (properties.subscript) rPr.push('<w:vertAlign w:val="subscript"/>')
  if (properties.fontFamily) rPr.push(`<w:rFonts w:ascii="${escapeXml(properties.fontFamily)}" w:hAnsi="${escapeXml(properties.fontFamily)}"/>`)
  if (properties.fontSize) rPr.push(`<w:sz w:val="${Math.round(lengthToPt(properties.fontSize) * 2)}"/>`)
  if (properties.color) rPr.push(`<w:color w:val="${properties.color.replace('#', '')}"/>`)
  if (properties.highlight) rPr.push(`<w:highlight w:val="${highlightName(properties.highlight)}"/>`)
  if (properties.characterSpacing) rPr.push(`<w:spacing w:val="${lengthToTwip(properties.characterSpacing)}"/>`)
  return `<w:r>${rPr.length ? `<w:rPr>${rPr.join('')}</w:rPr>` : ''}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`
}

function renderImage(
  block: ImageBlock,
  issues: CompatibilityReport['issues'],
  preserved: Set<string>,
  media: Array<{ name: string; bytes: Uint8Array; contentType: string }>,
  addRel: (id: string, type: string, target: string, external?: boolean) => void,
  nextId: () => string,
): string {
  const parsed = decodeDataImage(block.src)
  if (!parsed) {
    issues.push({
      level: 'unsupported',
      code: 'image-source',
      feature: 'Image',
      message: `“${block.alt || 'Image'}” was not embedded because its source is not a PNG or JPEG data URL.`,
      path: block.id,
    })
    return renderParagraph(
      {
        type: 'paragraph',
        id: block.id,
        properties: { styleId: 'normal' },
        inlines: [{ type: 'text', id: `${block.id}_alt`, text: block.alt ? `[Image: ${block.alt}]` : '[Image]', properties: { italic: true } }],
      },
      preserved,
      addRel,
      nextId,
    )
  }
  preserved.add('images')
  const id = nextId()
  const filename = `media/${id}.${parsed.extension}`
  media.push({ name: filename, bytes: parsed.bytes, contentType: parsed.contentType })
  addRel(id, 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image', filename)
  const width = Math.round(((block.width ? lengthToPt(block.width) : 180) / 72) * 914400)
  const height = Math.round(((block.height ? lengthToPt(block.height) : 120) / 72) * 914400)
  if (block.layout === 'square-left' || block.layout === 'square-right') {
    issues.push({
      level: 'warning',
      code: 'image-wrap',
      feature: 'Image wrapping',
      message: `“${block.alt || 'Image'}” was exported inline. Square wrapping is not written into DOCX yet.`,
      path: block.id,
    })
  }
  return `<w:p><w:r><w:drawing>
    <wp:inline xmlns:wp="${WP}">
      <wp:extent cx="${width}" cy="${height}"/>
      <wp:docPr id="1" name="Picture" descr="${escapeXml(block.alt)}"/>
      <a:graphic xmlns:a="${A}">
        <a:graphicData uri="${PIC}">
          <pic:pic xmlns:pic="${PIC}">
            <pic:nvPicPr><pic:cNvPr id="0" name="image" descr="${escapeXml(block.alt)}"/><pic:cNvPicPr/></pic:nvPicPr>
            <pic:blipFill><a:blip r:embed="${id}" xmlns:r="${R}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
            <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${width}" cy="${height}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
          </pic:pic>
        </a:graphicData>
      </a:graphic>
    </wp:inline>
  </w:drawing></w:r>${block.caption ? `<w:r><w:br/></w:r><w:r><w:t xml:space="preserve">${escapeXml(block.caption)}</w:t></w:r>` : ''}</w:p>`
}

function renderStyles(document: WordoraDocument): string {
  const styles = document.styles
    .map((style) => {
      const id = STYLE_IDS[style.id] ?? style.id
      const size = style.run.fontSize ? `<w:sz w:val="${Math.round(lengthToPt(style.run.fontSize) * 2)}"/>` : ''
      const bold = style.run.bold ? '<w:b/>' : ''
      const italic = style.run.italic ? '<w:i/>' : ''
      const color = style.run.color ? `<w:color w:val="${style.run.color.replace('#', '')}"/>` : ''
      const font = style.run.fontFamily ? `<w:rFonts w:ascii="${escapeXml(style.run.fontFamily)}"/>` : ''
      const basedOn = style.basedOn ? `<w:basedOn w:val="${STYLE_IDS[style.basedOn] ?? style.basedOn}"/>` : ''
      return `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${escapeXml(style.name)}"/>${basedOn}<w:qFormat/><w:rPr>${bold}${italic}${size}${color}${font}</w:rPr></w:style>`
    })
    .join('')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="${W}">${styles}</w:styles>`
}

function renderNumbering(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="${W}">
  <w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/></w:lvl></w:abstractNum>
  <w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/></w:lvl></w:abstractNum>
  <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
  <w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>
</w:numbering>`
}

function renderFootnotes(document: WordoraDocument): string {
  const notes = document.footnotes
    .map((note, index) => {
      const text = note.blocks.map((block) => paragraphPlainText(block)).join(' ')
      return `<w:footnote w:id="${index + 1}"><w:p><w:r><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p></w:footnote>`
    })
    .join('')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:footnotes xmlns:w="${W}">${notes}</w:footnotes>`
}

function highlightName(color: string): string {
  const named: Record<string, string> = {
    '#fff3a3': 'yellow',
    '#d9f2d9': 'green',
    '#d6e8fa': 'cyan',
    '#f8d6d2': 'red',
    '#f3e0c8': 'darkYellow',
  }
  return named[color.toLowerCase()] ?? 'yellow'
}

function decodeDataImage(src: string): { bytes: Uint8Array; extension: string; contentType: string } | null {
  const match = /^data:(image\/(?:png|jpeg));base64,([a-z0-9+/=\s]+)$/i.exec(src)
  if (!match) return null
  const contentType = match[1]!.toLowerCase()
  const bytes = Uint8Array.from(atob(match[2]!.replace(/\s/g, '')), (char) => char.charCodeAt(0))
  return { bytes, contentType, extension: contentType === 'image/png' ? 'png' : 'jpeg' }
}

function xml(value: string): Uint8Array {
  return strToU8(value)
}

export function takeStoryFiles(): Map<string, Uint8Array> {
  const copy = new Map(filesHolder)
  filesHolder.clear()
  return copy
}
