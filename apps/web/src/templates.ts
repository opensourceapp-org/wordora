import { createDocument, paragraph, type WordoraDocument } from '@wordora/document-model'

export interface Template {
  id: string
  name: string
  description: string
  create: () => WordoraDocument
}

function withBlocks(title: string, blocks: WordoraDocument['sections'][number]['blocks']): WordoraDocument {
  const document = createDocument(title)
  document.sections[0]!.blocks = blocks
  document.sections[0]!.properties.pageNumbers.enabled = true
  return document
}

export const templates: Template[] = [
  {
    id: 'blank',
    name: 'Blank document',
    description: 'An empty page with Wordora’s standard styles.',
    create: () => createDocument('Untitled document'),
  },
  {
    id: 'letter',
    name: 'Letter',
    description: 'Date, recipient, body, and closing.',
    create: () =>
      withBlocks('Letter', [
        paragraph('Letter', { styleId: 'title' }),
        paragraph(new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }), { styleId: 'normal' }),
        paragraph('Recipient name', { styleId: 'normal' }),
        paragraph('Street, city', { styleId: 'normal' }),
        paragraph('Dear ,', { styleId: 'normal' }),
        paragraph('Write the letter here.', { styleId: 'normal' }),
        paragraph('Yours sincerely,', { styleId: 'normal' }),
        paragraph('Your name', { styleId: 'normal' }),
      ]),
  },
  {
    id: 'report',
    name: 'Report',
    description: 'Title, summary, and numbered sections.',
    create: () =>
      withBlocks('Report', [
        paragraph('Report title', { styleId: 'title' }),
        paragraph('A one-line description of the report.', { styleId: 'subtitle' }),
        paragraph('Summary', { styleId: 'heading1' }),
        paragraph('State the conclusion before the detail.', { styleId: 'normal' }),
        paragraph('Findings', { styleId: 'heading1' }),
        paragraph('Describe what you observed.', { styleId: 'normal' }),
        paragraph('Recommendation', { styleId: 'heading1' }),
        paragraph('Say what should happen next.', { styleId: 'normal' }),
      ]),
  },
  {
    id: 'meeting',
    name: 'Meeting notes',
    description: 'Agenda, discussion, and decisions.',
    create: () =>
      withBlocks('Meeting notes', [
        paragraph('Meeting notes', { styleId: 'title' }),
        paragraph('Date, attendees', { styleId: 'subtitle' }),
        paragraph('Agenda', { styleId: 'heading1' }),
        { ...paragraph('First item', { styleId: 'normal' }), numbering: { definitionId: 'bullet', level: 0 } },
        { ...paragraph('Second item', { styleId: 'normal' }), numbering: { definitionId: 'bullet', level: 0 } },
        paragraph('Decisions', { styleId: 'heading1' }),
        paragraph('', { styleId: 'normal' }),
        paragraph('Actions', { styleId: 'heading1' }),
        {
          type: 'table',
          id: 'actions',
          properties: { borders: true, headerRow: true },
          rows: [
            {
              id: 'h',
              header: true,
              cells: ['Action', 'Owner', 'Due'].map((label) => ({
                id: label,
                colSpan: 1,
                rowSpan: 1,
                properties: {},
                blocks: [paragraph(label, { styleId: 'normal' })],
              })),
            },
            {
              id: 'r',
              header: false,
              cells: ['', '', ''].map((label, index) => ({
                id: `c${index}`,
                colSpan: 1,
                rowSpan: 1,
                properties: {},
                blocks: [paragraph(label, { styleId: 'normal' })],
              })),
            },
          ],
        },
      ]),
  },
]
