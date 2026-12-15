import { inches, lengthToPx, pt, px } from './length'
import type {
  DocumentTheme,
  NumberingDefinition,
  ParagraphProperties,
  RunProperties,
  SectionProperties,
  StyleDefinition,
  WordoraDocument,
} from './types'

export const CLASSIC_THEME: DocumentTheme = {
  id: 'classic',
  name: 'Classic',
  headingColor: '#202124',
  accentColor: '#1a73e8',
  fontFamily: 'Georgia',
  headingFamily: 'Georgia',
}

export const THEMES: DocumentTheme[] = [
  CLASSIC_THEME,
  {
    id: 'harbor',
    name: 'Harbor',
    headingColor: '#1d4e89',
    accentColor: '#1d6fba',
    fontFamily: 'Georgia',
    headingFamily: 'Georgia',
  },
  {
    id: 'forest',
    name: 'Forest',
    headingColor: '#1f6b4a',
    accentColor: '#1f6b4a',
    fontFamily: 'Georgia',
    headingFamily: 'Georgia',
  },
  {
    id: 'wine',
    name: 'Wine',
    headingColor: '#7a3140',
    accentColor: '#7a3140',
    fontFamily: 'Georgia',
    headingFamily: 'Georgia',
  },
]

export function defaultSectionProperties(): SectionProperties {
  return {
    page: {
      paper: 'a4',
      width: { value: 210, unit: 'mm' },
      height: { value: 297, unit: 'mm' },
      orientation: 'portrait',
    },
    margins: {
      top: inches(1),
      right: inches(1),
      bottom: inches(1),
      left: inches(1),
      header: inches(0.5),
      footer: inches(0.5),
    },
    columns: { count: 1, gap: inches(0.5), separator: false },
    pageNumbers: {
      enabled: false,
      position: 'footer-center',
      startAt: 1,
      format: 'decimal',
    },
    differentFirstPage: false,
    differentOddEven: false,
    pageBorder: false,
  }
}

export function paperSize(paper: SectionProperties['page']['paper']): { width: SectionProperties['page']['width']; height: SectionProperties['page']['height'] } {
  switch (paper) {
    case 'a4':
      return { width: { value: 210, unit: 'mm' }, height: { value: 297, unit: 'mm' } }
    case 'letter':
      return { width: inches(8.5), height: inches(11) }
    case 'legal':
      return { width: inches(8.5), height: inches(14) }
    case 'a3':
      return { width: { value: 297, unit: 'mm' }, height: { value: 420, unit: 'mm' } }
    case 'tabloid':
      return { width: inches(11), height: inches(17) }
    case 'custom':
      return { width: inches(8.5), height: inches(11) }
    default: {
      const exhaustive: never = paper
      return exhaustive
    }
  }
}

export function defaultNumbering(): NumberingDefinition[] {
  return [
    {
      id: 'bullet',
      levels: [0, 1, 2].map((level) => ({
        format: 'bullet' as const,
        text: level === 0 ? '•' : level === 1 ? '◦' : '▪',
        indentLeft: inches(0.5 * (level + 1)),
        hanging: inches(0.25),
      })),
    },
    {
      id: 'decimal',
      levels: [0, 1, 2].map((level) => ({
        format: level === 0 ? 'decimal' as const : level === 1 ? 'lower-alpha' as const : 'lower-roman' as const,
        text: `%${level + 1}.`,
        indentLeft: inches(0.5 * (level + 1)),
        hanging: inches(0.25),
      })),
    },
  ]
}

export function defaultStyles(theme: DocumentTheme = CLASSIC_THEME): StyleDefinition[] {
  const body: RunProperties = {
    fontFamily: theme.fontFamily,
    fontSize: pt(12),
    color: '#202124',
  }
  const normalParagraph: ParagraphProperties = {
    alignment: 'left',
    lineSpacing: { rule: 'auto', multiple: 1.15 },
    spaceBefore: pt(0),
    spaceAfter: pt(8),
  }
  const heading = (id: string, name: string, size: number, before: number, after: number, level: number, family: string, italic = false): StyleDefinition => ({
    id,
    name,
    type: 'paragraph',
    basedOn: 'normal',
    next: 'normal',
    quickStyle: true,
    paragraph: {
      spaceBefore: pt(before),
      spaceAfter: pt(after),
      outlineLevel: level,
      pageBreakBefore: false,
    },
    run: {
      fontFamily: family,
      fontSize: pt(size),
      bold: true,
      italic,
      color: theme.headingColor,
    },
  })

  return [
    {
      id: 'normal',
      name: 'Normal',
      type: 'paragraph',
      next: 'normal',
      quickStyle: true,
      paragraph: normalParagraph,
      run: body,
    },
    {
      id: 'title',
      name: 'Title',
      type: 'paragraph',
      basedOn: 'normal',
      next: 'subtitle',
      quickStyle: true,
      paragraph: { spaceBefore: pt(0), spaceAfter: pt(4), alignment: 'left' },
      run: { fontFamily: 'Playfair Display', fontSize: pt(28), color: theme.headingColor, bold: false },
    },
    {
      id: 'subtitle',
      name: 'Subtitle',
      type: 'paragraph',
      basedOn: 'normal',
      next: 'normal',
      quickStyle: true,
      paragraph: { spaceBefore: pt(0), spaceAfter: pt(16) },
      run: { fontFamily: 'Lora', fontSize: pt(14), color: '#5f6368', italic: true },
    },
    heading('heading1', 'Heading 1', 20, 18, 6, 0, 'Fraunces'),
    heading('heading2', 'Heading 2', 16, 14, 4, 1, 'Libre Baskerville'),
    heading('heading3', 'Heading 3', 14, 12, 4, 2, 'Merriweather'),
    heading('heading4', 'Heading 4', 12, 10, 2, 3, 'Source Sans 3'),
    heading('heading5', 'Heading 5', 12, 10, 2, 4, 'Lora', true),
    heading('heading6', 'Heading 6', 11, 10, 2, 5, 'Inter'),
  ]
}

export interface ResolvedStyle {
  fontFamily: string
  fontSizePx: number
  color: string
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  superscript: boolean
  subscript: boolean
  highlight?: string
  letterSpacingPx: number
  alignment: NonNullable<ParagraphProperties['alignment']>
  lineHeightPx: number
  spaceBeforePx: number
  spaceAfterPx: number
  indentLeftPx: number
  indentRightPx: number
  firstLinePx: number
  hangingPx: number
  pageBreakBefore: boolean
  outlineLevel: number | null
  shading?: string
  styleId: string
}

function mergeParagraph(base: ParagraphProperties, next: ParagraphProperties): ParagraphProperties {
  return {
    ...base,
    ...stripUndefined(next),
    lineSpacing: next.lineSpacing ?? base.lineSpacing,
  }
}

function mergeRun(base: RunProperties, next: RunProperties): RunProperties {
  return { ...base, ...stripUndefined(next) }
}

function stripUndefined<T extends object>(value: T): Partial<T> {
  const output: Partial<T> = {}
  for (const key of Object.keys(value) as Array<keyof T>) {
    if (value[key] !== undefined) output[key] = value[key]
  }
  return output
}

export function styleById(styles: StyleDefinition[], id: string | undefined): StyleDefinition | undefined {
  if (!id) return undefined
  return styles.find((style) => style.id === id)
}

export function resolveStyle(
  styles: StyleDefinition[],
  paragraph: ParagraphProperties = {},
  run: RunProperties = {},
): ResolvedStyle {
  const chain: StyleDefinition[] = []
  let cursor = styleById(styles, paragraph.styleId) ?? styleById(styles, 'normal')
  const seen = new Set<string>()
  while (cursor && !seen.has(cursor.id)) {
    seen.add(cursor.id)
    chain.unshift(cursor)
    cursor = cursor.basedOn ? styleById(styles, cursor.basedOn) : undefined
  }

  let paragraphProps: ParagraphProperties = {}
  let runProps: RunProperties = {}
  for (const style of chain) {
    paragraphProps = mergeParagraph(paragraphProps, style.paragraph)
    runProps = mergeRun(runProps, style.run)
  }
  paragraphProps = mergeParagraph(paragraphProps, paragraph)
  runProps = mergeRun(runProps, run)

  const fontSizePx = runProps.fontSize ? lengthToPx(runProps.fontSize) : 16
  const multiple = paragraphProps.lineSpacing?.rule === 'auto' ? paragraphProps.lineSpacing.multiple ?? 1.15 : 1
  let lineHeightPx = fontSizePx * multiple
  if (paragraphProps.lineSpacing?.rule === 'exact' && paragraphProps.lineSpacing.value) {
    lineHeightPx = lengthToPx(paragraphProps.lineSpacing.value)
  }
  if (paragraphProps.lineSpacing?.rule === 'atLeast' && paragraphProps.lineSpacing.value) {
    lineHeightPx = Math.max(lineHeightPx, lengthToPx(paragraphProps.lineSpacing.value))
  }
  if (runProps.superscript || runProps.subscript) {
    lineHeightPx = Math.max(lineHeightPx, fontSizePx)
  }

  return {
    fontFamily: runProps.fontFamily ?? 'Georgia',
    fontSizePx,
    color: runProps.color ?? '#202124',
    bold: Boolean(runProps.bold),
    italic: Boolean(runProps.italic),
    underline: Boolean(runProps.underline),
    strike: Boolean(runProps.strike),
    superscript: Boolean(runProps.superscript),
    subscript: Boolean(runProps.subscript),
    highlight: runProps.highlight,
    letterSpacingPx: runProps.characterSpacing ? lengthToPx(runProps.characterSpacing) : 0,
    alignment: paragraphProps.alignment ?? 'left',
    lineHeightPx,
  spaceBeforePx: paragraphProps.spaceBefore ? lengthToPx(paragraphProps.spaceBefore) : 0,
  spaceAfterPx: paragraphProps.spaceAfter ? lengthToPx(paragraphProps.spaceAfter) : 0,
  indentLeftPx: paragraphProps.indentLeft ? lengthToPx(paragraphProps.indentLeft) : 0,
  indentRightPx: paragraphProps.indentRight ? lengthToPx(paragraphProps.indentRight) : 0,
  firstLinePx: paragraphProps.firstLine ? lengthToPx(paragraphProps.firstLine) : 0,
  hangingPx: paragraphProps.hanging ? lengthToPx(paragraphProps.hanging) : 0,
    pageBreakBefore: Boolean(paragraphProps.pageBreakBefore),
    outlineLevel: paragraphProps.outlineLevel ?? null,
    shading: paragraphProps.shading,
    styleId: paragraph.styleId ?? chain.at(-1)?.id ?? 'normal',
  }
}

export function applyTheme(document: WordoraDocument, theme: DocumentTheme): WordoraDocument {
  const nextStyles = defaultStyles(theme)
  const byId = new Map(nextStyles.map((style) => [style.id, style]))
  return {
    ...document,
    theme,
    styles: document.styles.map((style) => byId.get(style.id) ?? style),
  }
}

export function marginPreset(name: 'normal' | 'narrow' | 'moderate' | 'wide'): SectionProperties['margins'] {
  const table = {
    narrow: 0.5,
    normal: 1,
    moderate: 0.75,
    wide: 1.25,
  } as const
  const value = inches(table[name])
  const vertical = name === 'moderate' ? inches(1) : value
  return {
    top: vertical,
    bottom: vertical,
    left: value,
    right: name === 'wide' ? inches(1.5) : value,
    header: inches(0.5),
    footer: inches(0.5),
  }
}

export const EMPTY_LENGTH = px(0)
