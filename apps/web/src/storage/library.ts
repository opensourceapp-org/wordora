import { documentPlainText, type WordoraDocument } from '@wordora/document-model'
import { createId } from '@wordora/shared'
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

export interface LibraryDocument {
  id: string
  title: string
  folderId: string | null
  starred: boolean
  deletedAt: string | null
  createdAt: string
  updatedAt: string
  excerpt: string
  snapshotChars: number
  document: WordoraDocument
}

export interface FolderRecord {
  id: string
  name: string
  createdAt: string
}

export interface VersionRecord {
  id: string
  documentId: string
  createdAt: string
  label: string
  document: WordoraDocument
}

interface WordoraDB extends DBSchema {
  documents: { key: string; value: LibraryDocument }
  folders: { key: string; value: FolderRecord }
  versions: { key: string; value: VersionRecord; indexes: { 'by-document': string } }
}

let database: Promise<IDBPDatabase<WordoraDB>> | null = null
const memory = new Map<string, WordoraDocument>()

export function rememberDocument(document: WordoraDocument): void {
  memory.set(document.id, document)
}

export async function resetLibraryForTests(): Promise<void> {
  memory.clear()
  const current = database
  database = null
  if (!current) return
  const open = await current
  open.close()
}

function db() {
  database ??= openDB<WordoraDB>('wordora', 1, {
    upgrade(store) {
      store.createObjectStore('documents', { keyPath: 'id' })
      store.createObjectStore('folders', { keyPath: 'id' })
      const versions = store.createObjectStore('versions', { keyPath: 'id' })
      versions.createIndex('by-document', 'documentId')
    },
  })
  return database
}

function excerptOf(document: WordoraDocument): string {
  return documentPlainText(document).replaceAll(/\s+/g, ' ').trim().slice(0, 180)
}

export function toRecord(document: WordoraDocument, extras: Partial<LibraryDocument> = {}): LibraryDocument {
  const text = documentPlainText(document)
  return {
    id: document.id,
    title: document.metadata.title || 'Untitled document',
    folderId: extras.folderId ?? null,
    starred: extras.starred ?? false,
    deletedAt: extras.deletedAt ?? null,
    createdAt: document.metadata.createdAt,
    updatedAt: document.metadata.updatedAt,
    excerpt: excerptOf(document),
    snapshotChars: text.length,
    document,
  }
}

export async function listDocuments(): Promise<LibraryDocument[]> {
  const records = await (await db()).getAll('documents')
  return records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function listFolders(): Promise<FolderRecord[]> {
  const folders = await (await db()).getAll('folders')
  return folders.sort((a, b) => a.name.localeCompare(b.name))
}

export async function getDocument(id: string): Promise<LibraryDocument | undefined> {
  const stored = await (await db()).get('documents', id)
  const cached = memory.get(id)
  if (!cached) return stored
  if (stored && stored.updatedAt > cached.metadata.updatedAt) return stored
  return toRecord(cached, {
    folderId: stored?.folderId ?? null,
    starred: stored?.starred ?? false,
    deletedAt: stored?.deletedAt ?? null,
    snapshotChars: stored?.snapshotChars,
  })
}

export async function saveDocument(document: WordoraDocument, options: { version?: boolean; label?: string } = {}): Promise<LibraryDocument> {
  rememberDocument(document)
  const store = await db()
  const existing = await store.get('documents', document.id)
  const textLength = documentPlainText(document).length
  const record = toRecord(document, {
    folderId: existing?.folderId ?? null,
    starred: existing?.starred ?? false,
    deletedAt: existing?.deletedAt ?? null,
    snapshotChars: existing?.snapshotChars ?? 0,
  })
  const drifted = Math.abs(textLength - (existing?.snapshotChars ?? 0)) > 500
  if (options.version || drifted) {
    await store.put('versions', {
      id: createId('ver'),
      documentId: document.id,
      createdAt: new Date().toISOString(),
      label: options.label ?? (options.version ? 'Saved' : 'Autosave'),
      document,
    })
    const versions = await store.getAllFromIndex('versions', 'by-document', document.id)
    const extra = versions.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, Math.max(0, versions.length - 30))
    for (const version of extra) await store.delete('versions', version.id)
    record.snapshotChars = textLength
  }
  await store.put('documents', record)
  return record
}

export async function createDocumentRecord(document: WordoraDocument, folderId: string | null = null): Promise<LibraryDocument> {
  rememberDocument(document)
  const record = toRecord(document, { folderId, snapshotChars: documentPlainText(document).length })
  await (await db()).put('documents', record)
  return record
}

export async function updateRecord(id: string, patch: Partial<Pick<LibraryDocument, 'title' | 'folderId' | 'starred' | 'deletedAt'>>): Promise<void> {
  const store = await db()
  const existing = await store.get('documents', id)
  if (!existing) return
  const document = {
    ...existing.document,
    metadata: {
      ...existing.document.metadata,
      title: patch.title ?? existing.document.metadata.title,
      updatedAt: new Date().toISOString(),
    },
  }
  await store.put('documents', {
    ...existing,
    ...patch,
    title: document.metadata.title,
    updatedAt: document.metadata.updatedAt,
    document,
  })
}

export async function duplicateDocument(id: string): Promise<LibraryDocument | null> {
  const existing = await getDocument(id)
  if (!existing) return null
  const copy = structuredClone(existing.document)
  const now = new Date().toISOString()
  copy.id = createId('doc')
  copy.metadata = { ...copy.metadata, title: `Copy of ${existing.title}`, createdAt: now, updatedAt: now, revision: 1 }
  return createDocumentRecord(copy, existing.folderId)
}

export async function removeForever(id: string): Promise<void> {
  const store = await db()
  await store.delete('documents', id)
  const versions = await store.getAllFromIndex('versions', 'by-document', id)
  for (const version of versions) await store.delete('versions', version.id)
}

export async function listVersions(documentId: string): Promise<VersionRecord[]> {
  const versions = await (await db()).getAllFromIndex('versions', 'by-document', documentId)
  return versions.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function createFolder(name: string): Promise<FolderRecord> {
  const folder = { id: createId('folder'), name: name.trim() || 'Untitled folder', createdAt: new Date().toISOString() }
  await (await db()).put('folders', folder)
  return folder
}

export async function renameFolder(id: string, name: string): Promise<void> {
  const store = await db()
  const folder = await store.get('folders', id)
  if (!folder) return
  await store.put('folders', { ...folder, name })
}

export async function deleteFolder(id: string): Promise<void> {
  const store = await db()
  const documents = await store.getAll('documents')
  for (const document of documents) {
    if (document.folderId === id) await store.put('documents', { ...document, folderId: null })
  }
  await store.delete('folders', id)
}

export async function searchDocuments(query: string): Promise<LibraryDocument[]> {
  const needle = query.trim().toLowerCase()
  const documents = await listDocuments()
  if (!needle) return documents.filter((document) => !document.deletedAt)
  return documents.filter((document) => {
    if (document.deletedAt) return false
    return document.title.toLowerCase().includes(needle) || document.excerpt.toLowerCase().includes(needle) || documentPlainText(document.document).toLowerCase().includes(needle)
  })
}
