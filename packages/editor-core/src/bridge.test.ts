import { Editor } from '@tiptap/core'
import { createDocument, paragraph, paragraphPlainText, textRun } from '@wordora/document-model'
import { describe, expect, it } from 'vitest'
import { contentToDocument, documentToContent, findInDocument } from './bridge'
import { createWordoraExtensions } from '@wordora/editor-extensions'

describe('editor bridge', () => {
  it('keeps bold formatting through the editor', () => {
    const document = createDocument('Draft')
    document.sections[0]!.blocks = [paragraph('Hello world', { styleId: 'normal' }, { id: 'p1' })]
    const editor = new Editor({ extensions: createWordoraExtensions(), content: documentToContent(document) })
    editor.commands.setTextSelection({ from: 1, to: 6 })
    editor.commands.toggleBold()
    const next = contentToDocument(editor.getJSON(), document)
    const block = next.sections[0]?.blocks[0]
    expect(block?.type).toBe('paragraph')
    if (block?.type === 'paragraph') {
      expect(paragraphPlainText(block)).toBe('Hello world')
      expect(block.inlines.some((inline) => inline.type === 'text' && inline.text === 'Hello' && inline.properties.bold)).toBe(true)
    }
    editor.destroy()
  })

  it('round-trips a heading, a list, and a table', () => {
    const document = createDocument('Draft')
    document.sections[0]!.blocks = [
      paragraph('Chapter', { styleId: 'heading1' }, { id: 'h1' }),
      { ...paragraph('One', { styleId: 'normal' }, { id: 'a' }), numbering: { definitionId: 'decimal', level: 0, start: 1 } },
      { ...paragraph('Two', { styleId: 'normal' }, { id: 'b' }), numbering: { definitionId: 'decimal', level: 0 } },
      {
        type: 'table',
        id: 't1',
        properties: { borders: true, headerRow: true },
        rows: [
          { id: 'r', header: true, cells: [{ id: 'c', colSpan: 1, rowSpan: 1, properties: {}, blocks: [paragraph('Name', { styleId: 'normal' }, { id: 'n' })] }] },
        ],
      },
    ]
    const next = contentToDocument(documentToContent(document), document)
    expect(next.sections[0]?.blocks[0]).toMatchObject({ type: 'paragraph', properties: { styleId: 'heading1' } })
    expect(next.sections[0]?.blocks.filter((block) => block.type === 'paragraph' && block.numbering).length).toBe(2)
    expect(next.sections[0]?.blocks.some((block) => block.type === 'table')).toBe(true)
  })

  it('keeps a table that was nested in a list and gives split paragraphs their own ids', () => {
    const document = createDocument('Draft')
    const next = contentToDocument(
      {
        type: 'doc',
        content: [
          {
            type: 'bulletList',
            content: [
              {
                type: 'listItem',
                content: [
                  { type: 'paragraph', attrs: { id: 'same' }, content: [{ type: 'text', text: 'First point' }] },
                  {
                    type: 'table',
                    content: [
                      {
                        type: 'tableRow',
                        content: [{ type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Name' }] }] }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
          { type: 'paragraph', attrs: { id: 'same' }, content: [{ type: 'text', text: 'Your name' }] },
        ],
      },
      document,
    )
    const blocks = next.sections[0]?.blocks ?? []
    expect(blocks.some((block) => block.type === 'table')).toBe(true)
    expect(blocks.filter((block) => block.type === 'paragraph').map((block) => block.id)).toEqual(['same', expect.not.stringMatching(/^same$/)])
    expect(new Set(blocks.map((block) => block.id)).size).toBe(blocks.length)
  })

  it('inserts a page break from the editor command', () => {
    const document = createDocument('Draft')
    document.sections[0]!.blocks = [paragraph('Before', { styleId: 'normal' }, { id: 'p1', inlines: [textRun('Before')] })]
    const editor = new Editor({ extensions: createWordoraExtensions(), content: documentToContent(document) })
    editor.commands.focus('end')
    editor.chain().focus().insertContent({ type: 'pageBreak', attrs: { id: 'break' } }).run()
    const next = contentToDocument(editor.getJSON(), document)
    expect(next.sections[0]?.blocks.some((block) => block.type === 'pageBreak')).toBe(true)
    editor.destroy()
  })

  it('finds a word inside a table cell and keeps a first-line indent', () => {
    const document = createDocument('Draft')
    document.sections[0]!.blocks = [
      { ...paragraph('Opening', { styleId: 'normal', firstLine: { value: 0.5, unit: 'in' } }, { id: 'open' }) },
      {
        type: 'table',
        id: 't1',
        properties: { borders: true, headerRow: false },
        rows: [
          {
            id: 'r1',
            header: false,
            cells: [{ id: 'c1', colSpan: 1, rowSpan: 1, properties: {}, blocks: [paragraph('Hidden word', { styleId: 'normal' }, { id: 'cell' })] }],
          },
        ],
      },
    ]
    expect(findInDocument(document, 'hidden')).toEqual([{ blockId: 'cell', from: 0, to: 6 }])
    const next = contentToDocument(documentToContent(document), document)
    expect(next.sections[0]?.blocks[0]).toMatchObject({ properties: { firstLine: { value: 0.5, unit: 'in' } } })
  })
})
