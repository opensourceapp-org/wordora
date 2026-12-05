import type { CompatibilityReport } from '@wordora/document-model'
import { useQuery } from '@tanstack/react-query'
import { Copy, FileUp, RotateCcw, Search, Star, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { navigate, queryClient } from '../session'
import { duplicateDocument, listDocuments, removeForever, searchDocuments, updateRecord } from '../storage/library'
import { importByName } from '@wordora/document-import'
import { acceptAttribute } from '@wordora/format-registry'
import { createDocumentRecord } from '../storage/library'
import { templates } from '../templates'
import { cx } from '@wordora/shared'

export function HomeScreen({ path }: { path: string }) {
  const [query, setQuery] = useState('')
  const [report, setReport] = useState<CompatibilityReport | null>(null)
  const folderId = path.startsWith('/folder/') ? decodeURIComponent(path.slice('/folder/'.length)) : null
  const documents = useQuery({
    queryKey: ['library', query],
    queryFn: () => (query.trim() ? searchDocuments(query) : listDocuments()),
  })
  const visible = useMemo(() => {
    const rows = documents.data ?? []
    if (path === '/trash') return rows.filter((row) => row.deletedAt)
    if (path === '/starred') return rows.filter((row) => row.starred && !row.deletedAt)
    if (folderId) return rows.filter((row) => row.folderId === folderId && !row.deletedAt)
    return rows.filter((row) => !row.deletedAt)
  }, [documents.data, path, folderId])
  const title = path === '/trash' ? 'Trash' : path === '/starred' ? 'Starred' : path === '/templates' ? 'Templates' : folderId ? 'Folder' : 'Documents'

  return (
    <div className="min-h-0 flex-1 overflow-auto px-8 py-7">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[26px] leading-tight tracking-tight" style={{ fontFamily: 'Georgia, serif' }}>{title}</h1>
          <p className="mt-1 text-[13px] text-muted">
            {path === '/trash' ? 'Deleted documents stay here until you restore or remove them.' : 'Local documents on this browser.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex h-8 items-center gap-2 rounded-md bg-black/5 px-2 text-[13px] dark:bg-white/8">
            <Search size={14} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search documents" className="w-44 bg-transparent outline-none" />
          </label>
          <label className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-black/5 px-2.5 text-[13px] dark:bg-white/8">
            <FileUp size={15} />
            Open
            <input
              type="file"
              accept={acceptAttribute()}
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (!file) return
                void file.arrayBuffer().then(async (buffer) => {
                  try {
                    const imported = importByName(file.name, new Uint8Array(buffer))
                    const record = await createDocumentRecord(imported.document)
                    setReport(imported.report)
                    await queryClient.invalidateQueries({ queryKey: ['library'] })
                    navigate(`/d/${record.id}`)
                  } catch (error) {
                    setReport({
                      direction: 'import',
                      format: 'text',
                      issues: [{ level: 'unsupported', code: 'format-unsupported', feature: 'Open', message: error instanceof Error ? error.message : 'This file was not opened.' }],
                      preserved: [],
                      generatedAt: new Date().toISOString(),
                    })
                  }
                })
              }}
            />
          </label>
        </div>
      </div>
      {path !== '/trash' ? (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {templates.map((template) => (
            <button
              key={template.id}
              className="flex flex-col items-start rounded-lg border border-line bg-sidebar px-3 py-3 text-left hover:border-accent/40"
              onClick={() => {
                void createDocumentRecord(template.create()).then(async (record) => {
                  await queryClient.invalidateQueries({ queryKey: ['library'] })
                  navigate(`/d/${record.id}`)
                })
              }}
            >
              <div className="text-[13px] font-medium">{template.name}</div>
              <div className="mt-1 text-[12px] leading-5 text-muted">{template.description}</div>
            </button>
          ))}
        </div>
      ) : null}
      {report && report.issues.length > 0 ? (
        <div className="mb-4 rounded-lg bg-sidebar px-3 py-2 text-[13px]">
          <div className="font-medium">Import report</div>
          <ul className="mt-1 list-disc pl-4 text-muted">
            {report.issues.slice(0, 6).map((issue) => (
              <li key={issue.code + issue.message}>{issue.message}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {documents.isLoading ? <p className="text-[13px] text-muted">Loading documents…</p> : null}
      {documents.isError ? <p className="text-[13px] text-danger">The local library could not be opened.</p> : null}
      {!documents.isLoading && visible.length === 0 ? (
        <div className="mt-16 max-w-md">
          <p className="font-serif text-[28px] leading-tight" style={{ fontFamily: 'Georgia, serif' }}>
            Words deserve a better space.
          </p>
          <p className="mt-2 text-[14px] leading-6 text-muted">Create a document, or open a DOCX, Markdown, or text file. Nothing is uploaded.</p>
        </div>
      ) : null}
      <ul>
        {visible.map((row) => (
          <li key={row.id} className="group flex items-center gap-3 border-b border-line py-2.5">
            <button className="min-w-0 flex-1 text-left" onClick={() => row.deletedAt ? undefined : navigate(`/d/${row.id}`)}>
              <div className="truncate text-[15px]">{row.title}</div>
              <div className="truncate text-[13px] text-muted">{row.excerpt || 'Empty document'}</div>
            </button>
            <span className="hidden text-[13px] text-muted sm:block">{new Date(row.updatedAt).toLocaleString()}</span>
            <button
              aria-label={row.starred ? 'Unstar' : 'Star'}
              className={cx('rounded p-1', row.starred ? 'text-accent' : 'text-muted opacity-0 group-hover:opacity-100')}
              onClick={() => {
                void updateRecord(row.id, { starred: !row.starred }).then(() => queryClient.invalidateQueries({ queryKey: ['library'] }))
              }}
            >
              <Star size={15} fill={row.starred ? 'currentColor' : 'none'} />
            </button>
            {row.deletedAt ? (
              <>
                <button aria-label="Restore" className="rounded p-1 text-accent" onClick={() => void updateRecord(row.id, { deletedAt: null }).then(() => queryClient.invalidateQueries({ queryKey: ['library'] }))}>
                  <RotateCcw size={16} />
                </button>
                <button aria-label="Delete" className="rounded p-1 text-danger" onClick={() => void removeForever(row.id).then(() => queryClient.invalidateQueries({ queryKey: ['library'] }))}>
                  <Trash2 size={16} />
                </button>
              </>
            ) : (
              <>
                <button aria-label="Duplicate" className="rounded p-1 text-muted opacity-0 group-hover:opacity-100" onClick={() => void duplicateDocument(row.id).then(() => queryClient.invalidateQueries({ queryKey: ['library'] }))}>
                  <Copy size={16} />
                </button>
                <button aria-label="Trash" className="rounded p-1 text-muted opacity-0 group-hover:opacity-100" onClick={() => void updateRecord(row.id, { deletedAt: new Date().toISOString() }).then(() => queryClient.invalidateQueries({ queryKey: ['library'] }))}>
                  <Trash2 size={16} />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
