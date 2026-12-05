import { createDocument, documentPlainText, paragraph } from '@wordora/document-model'
import { beforeEach, describe, expect, it } from 'vitest'
import { createDocumentRecord, getDocument, listDocuments, rememberDocument, resetLibraryForTests, saveDocument, searchDocuments, updateRecord } from './library'

describe('local library', () => {
  beforeEach(async () => {
    await resetLibraryForTests()
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase('wordora')
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
      request.onblocked = () => resolve()
    })
  })

  it('saves a document and reads the same text back', async () => {
    const document = createDocument('Letter')
    document.sections[0]!.blocks = [paragraph('Dear Ada,', { styleId: 'normal' }, { id: 'p1' })]
    await createDocumentRecord(document)
    await saveDocument(document)
    const loaded = await getDocument(document.id)
    expect(loaded?.title).toBe('Letter')
    expect(documentPlainText(loaded!.document)).toBe('Dear Ada,')
    expect((await listDocuments()).some((item) => item.id === document.id)).toBe(true)
    const edited = { ...document, metadata: { ...document.metadata, updatedAt: '2099-01-01T00:00:00.000Z' }, sections: document.sections }
    edited.sections = [{ ...document.sections[0]!, blocks: [paragraph('Dear Ada, the later text.', { styleId: 'normal' }, { id: 'p1' })] }]
    rememberDocument(edited)
    expect(documentPlainText((await getDocument(document.id))!.document)).toBe('Dear Ada, the later text.')
  })

  it('stars, trashes, restores, and searches', async () => {
    const document = createDocument('Budget notes')
    document.sections[0]!.blocks = [paragraph('Travel costs', { styleId: 'normal' }, { id: 'p1' })]
    await createDocumentRecord(document)
    await updateRecord(document.id, { starred: true })
    expect((await getDocument(document.id))?.starred).toBe(true)
    await updateRecord(document.id, { deletedAt: new Date().toISOString() })
    expect(await searchDocuments('travel')).toHaveLength(0)
    await updateRecord(document.id, { deletedAt: null })
    expect(await searchDocuments('travel')).toHaveLength(1)
  })
})
