import { Extension, Mark, Node, mergeAttributes } from '@tiptap/core'
import Highlight from '@tiptap/extension-highlight'
import Placeholder from '@tiptap/extension-placeholder'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table'
import TextAlign from '@tiptap/extension-text-align'
import { Color, FontSize, TextStyle } from '@tiptap/extension-text-style'
import { Plugin } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import StarterKit from '@tiptap/starter-kit'
import { createId } from '@wordora/shared'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    characterSpacing: {
      setCharacterSpacing: (value: string) => ReturnType
      unsetCharacterSpacing: () => ReturnType
    }
    fontFamily: {
      setFontFamily: (fontFamily: string) => ReturnType
      unsetFontFamily: () => ReturnType
    }
  }
}

export function fontFamilyStack(value: string): string {
  const name = value.trim().replace(/^["']+|["']+$/g, '').replace(/["']/g, '')
  const group = WORDORA_FONT_GROUPS.find((item) => (item.fonts as readonly string[]).includes(name))?.label
  const generic = group === 'Sans' ? 'sans-serif' : group === 'Mono' ? 'monospace' : group === 'Handwriting' ? 'cursive' : 'serif'
  return `"${name}", ${generic}`
}

export const WordoraFontFamily = Extension.create({
  name: 'fontFamily',
  addOptions() {
    return { types: ['textStyle'] }
  },
  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontFamily: {
            default: null,
            parseHTML: (element) => {
              const raw = element.style.fontFamily
              if (!raw) return null
              const first = raw.split(',')[0]?.trim().replace(/^["']+|["']+$/g, '')
              return first || null
            },
            renderHTML: (attributes) => {
              if (!attributes.fontFamily) return {}
              return { style: `font-family: ${fontFamilyStack(String(attributes.fontFamily))}` }
            },
          },
        },
      },
    ]
  },
  addCommands() {
    return {
      setFontFamily: (fontFamily: string) => ({ chain }) => chain().setMark('textStyle', { fontFamily }).run(),
      unsetFontFamily: () => ({ chain }) => chain().setMark('textStyle', { fontFamily: null }).removeEmptyTextStyle().run(),
    }
  },
})

export const CharacterSpacing = Extension.create({
  name: 'characterSpacing',
  addGlobalAttributes() {
    return [
      {
        types: ['textStyle'],
        attributes: {
          characterSpacing: {
            default: null,
            parseHTML: (element) => element.style.letterSpacing || null,
            renderHTML: (attributes) => (attributes.characterSpacing ? { style: `letter-spacing: ${attributes.characterSpacing}` } : {}),
          },
        },
      },
    ]
  },
  addCommands() {
    return {
      setCharacterSpacing: (value) => ({ chain }) => chain().setMark('textStyle', { characterSpacing: value }).run(),
      unsetCharacterSpacing: () => ({ chain }) => chain().setMark('textStyle', { characterSpacing: null }).removeEmptyTextStyle().run(),
    }
  },
})

export const ParagraphAttrs = Extension.create({
  name: 'paragraphAttrs',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          id: {
            default: null,
            parseHTML: (element) => element.getAttribute('data-id'),
            renderHTML: (attributes) => (attributes.id ? { 'data-id': attributes.id } : {}),
          },
          styleId: {
            default: null,
            parseHTML: (element) => element.getAttribute('data-style-id'),
            renderHTML: (attributes) => (attributes.styleId ? { 'data-style-id': attributes.styleId, class: `style-${attributes.styleId}` } : {}),
          },
          lineSpacing: { default: null },
          spaceBefore: { default: null },
          spaceAfter: { default: null },
          indentLeft: {
            default: null,
            renderHTML: (attributes) => {
              const parts = [
                attributes.indentLeft ? `margin-left: ${attributes.indentLeft}in` : '',
                attributes.firstLine ? `text-indent: ${attributes.firstLine}in` : '',
                attributes.spaceBefore ? `margin-top: ${attributes.spaceBefore}pt` : '',
                attributes.spaceAfter ? `margin-bottom: ${attributes.spaceAfter}pt` : '',
                attributes.lineSpacing ? `line-height: ${attributes.lineSpacing}` : '',
              ].filter(Boolean)
              return parts.length ? { style: parts.join('; ') } : {}
            },
          },
          firstLine: { default: null },
        },
      },
    ]
  },
})

export const BlockId = Extension.create({
  name: 'blockId',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        appendTransaction: (transactions, _old, state) => {
          if (!transactions.some((transaction) => transaction.docChanged)) return null
          const tr = state.tr
          let changed = false
          const seen = new Set<string>()
          state.doc.descendants((node, pos) => {
            if (!node.isBlock || node.isText) return
            if (!('id' in node.attrs)) return
            const current = typeof node.attrs.id === 'string' ? node.attrs.id : ''
            if (!current || seen.has(current)) {
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, id: createId(node.type.name === 'paragraph' || node.type.name === 'heading' ? 'p' : node.type.name) })
              changed = true
              return
            }
            seen.add(current)
          })
          return changed ? tr : null
        },
      }),
    ]
  },
})

export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML: () => [{ tag: 'div[data-page-break]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-page-break': 'true', class: 'page-break' }), 'Page break'],
  addAttributes() {
    return { id: { default: null } }
  },
})

export const SectionBreak = Node.create({
  name: 'sectionBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML: () => [{ tag: 'div[data-section-break]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-section-break': 'true', class: 'section-break' }), 'Section break'],
  addAttributes() {
    return { id: { default: null } }
  },
})

export const Figure = Node.create({
  name: 'figure',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes() {
    return {
      id: { default: null },
      src: { default: null },
      alt: { default: '' },
      caption: { default: '' },
      width: { default: 480 },
      layout: { default: 'topAndBottom' },
    }
  },
  parseHTML: () => [{ tag: 'figure[data-figure]' }],
  renderHTML: ({ HTMLAttributes }) => [
    'figure',
    mergeAttributes(HTMLAttributes, { 'data-figure': 'true', 'data-layout': HTMLAttributes.layout }),
    ['img', { src: HTMLAttributes.src, alt: HTMLAttributes.alt, style: `width:${HTMLAttributes.width}px` }],
    ['figcaption', {}, HTMLAttributes.caption || ''],
  ],
})

export const CommentMark = Mark.create({
  name: 'comment',
  inclusive: false,
  addAttributes() {
    return {
      threadId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-comment'),
        renderHTML: (attributes) => (attributes.threadId ? { 'data-comment': attributes.threadId } : {}),
      },
    }
  },
  parseHTML: () => [{ tag: 'span[data-comment]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes, { class: 'comment-anchor' }), 0],
})

const WordoraCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null,
        parseHTML: (element) => element.style.backgroundColor || null,
        renderHTML: (attributes) => (attributes.backgroundColor ? { style: `background-color: ${attributes.backgroundColor}` } : {}),
      },
    }
  },
})

const WordoraHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      backgroundColor: {
        default: null,
        parseHTML: (element) => element.style.backgroundColor || null,
        renderHTML: (attributes) => (attributes.backgroundColor ? { style: `background-color: ${attributes.backgroundColor}` } : {}),
      },
    }
  },
})

export function createPageGapExtension(hints: { current: Array<{ blockId: string; pageIndex: number; textOffset: number }> }) {
  return Extension.create({
    name: 'pageGaps',
    addProseMirrorPlugins() {
      return [
        new Plugin({
          props: {
            decorations(state) {
              const widgets: Decoration[] = []
              state.doc.descendants((node, pos) => {
                const blockId = node.attrs.id as string | null | undefined
                if (!blockId) return
                const hint = hints.current.find((item) => item.blockId === blockId && item.textOffset === 0)
                if (!hint) return
                widgets.push(
                  Decoration.widget(
                    pos,
                    () => {
                      const element = window.document.createElement('div')
                      element.className = 'page-gap'
                      element.contentEditable = 'false'
                      element.textContent = `Page ${hint.pageIndex + 1}`
                      return element
                    },
                    { side: -1 },
                  ),
                )
              })
              return DecorationSet.create(state.doc, widgets)
            },
          },
        }),
      ]
    },
  })
}

export function createWordoraExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      link: { openOnClick: false, autolink: false },
    }),
    TextStyle,
    WordoraFontFamily,
    FontSize,
    Color,
    CharacterSpacing,
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Subscript,
    Superscript,
    Table.configure({ resizable: true }),
    TableRow,
    WordoraCell,
    WordoraHeader,
    Placeholder.configure({ placeholder: 'Start writing…' }),
    PageBreak,
    SectionBreak,
    Figure,
    CommentMark,
    ParagraphAttrs,
    BlockId,
  ]
}

export const WORDORA_FONT_GROUPS = [
  {
    label: 'Serif',
    fonts: [
      'Playfair Display',
      'Fraunces',
      'Libre Baskerville',
      'Cormorant Garamond',
      'EB Garamond',
      'Georgia',
      'Times New Roman',
      'Palatino Linotype',
      'Crimson Pro',
      'IBM Plex Serif',
      'Literata',
      'Lora',
      'Merriweather',
      'Newsreader',
      'Noto Serif',
      'PT Serif',
      'Spectral',
    ],
  },
  {
    label: 'Sans',
    fonts: [
      'Inter',
      'Arial',
      'Calibri',
      'DM Sans',
      'Figtree',
      'IBM Plex Sans',
      'Karla',
      'Lato',
      'Libre Franklin',
      'Manrope',
      'Montserrat',
      'Noto Sans',
      'Nunito',
      'Open Sans',
      'Oswald',
      'Outfit',
      'PT Sans',
      'Raleway',
      'Roboto',
      'Rubik',
      'Source Sans 3',
      'Work Sans',
    ],
  },
  {
    label: 'Mono',
    fonts: ['Courier New', 'IBM Plex Mono', 'Inconsolata', 'JetBrains Mono', 'Roboto Mono', 'Source Code Pro'],
  },
  {
    label: 'Handwriting',
    fonts: ['Caveat'],
  },
] as const

export const WORDORA_FONTS = WORDORA_FONT_GROUPS.flatMap((group) => [...group.fonts])
export const WORDORA_SIZES = ['8', '9', '10', '11', '12', '14', '16', '18', '20', '24', '28', '36', '48', '72']
