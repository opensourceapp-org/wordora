import { createDocument } from '@wordora/document-model'
import { useQuery } from '@tanstack/react-query'
import { Bot, FilePlus, Folder, FolderPlus, Home, Settings, Star, Trash2 } from 'lucide-react'
import { useEffect } from 'react'
import { AgentsScreen } from './screens/AgentsScreen'
import { EditorScreen } from './screens/EditorScreen'
import { HomeScreen } from './screens/HomeScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { createDocumentRecord, createFolder, listFolders } from './storage/library'
import { navigate, queryClient, usePath, useUi } from './session'
import { cx } from '@wordora/shared'

const items = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/starred', label: 'Starred', icon: Star },
  { href: '/templates', label: 'Templates', icon: FilePlus },
  { href: '/trash', label: 'Trash', icon: Trash2 },
  { href: '/agents', label: 'AI agents', icon: Bot },
  { href: '/settings', label: 'Settings', icon: Settings },
]

export function App() {
  const path = usePath()
  const sidebar = useUi((state) => state.sidebar)
  const distractionFree = useUi((state) => state.distractionFree)
  const patch = useUi((state) => state.patch)
  const palette = useUi((state) => state.palette)
  const folders = useQuery({ queryKey: ['folders'], queryFn: listFolders })
  const documentId = path.startsWith('/d/') ? decodeURIComponent(path.slice(3)) : null

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const meta = event.metaKey || event.ctrlKey
      if (meta && event.key.toLowerCase() === 'n') {
        event.preventDefault()
        void createDocumentRecord(createDocument('Untitled document')).then((record) => {
          void queryClient.invalidateQueries({ queryKey: ['library'] })
          navigate(`/d/${record.id}`)
        })
      }
      if (meta && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        patch({ palette: !useUi.getState().palette })
      }
      if (event.key === 'Escape') patch({ palette: false, distractionFree: false })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [patch])

  return (
    <div className="flex h-full min-h-0 bg-canvas text-ink">
      {sidebar && !distractionFree ? (
        <aside className="flex w-[232px] shrink-0 flex-col border-r border-line bg-sidebar">
          <div className="flex items-center gap-2 px-4 pb-3 pt-4">
            <Mark />
            <div>
              <div className="font-serif text-[17px] leading-none tracking-tight" style={{ fontFamily: 'Georgia, serif' }}>
                Wordora
              </div>
              <div className="mt-1 text-[11px] text-muted">Words deserve a better space.</div>
            </div>
          </div>
          <button
            className="btn-primary mx-3 mb-3 flex h-8 items-center justify-center gap-2 rounded-md text-[13px] font-medium"
            onClick={() => {
              void createDocumentRecord(createDocument('Untitled document')).then((record) => {
                void queryClient.invalidateQueries({ queryKey: ['library'] })
                navigate(`/d/${record.id}`)
              })
            }}
          >
            <FilePlus size={15} />
            New document
          </button>
          <nav className="px-2">
            {items.map((item) => {
              const Icon = item.icon
              const active = path === item.href
              return (
                <button
                  key={item.href}
                  className={cx(
                    'mb-0.5 flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px]',
                    active ? 'bg-accent-soft font-medium text-accent' : 'text-ink/80 hover:bg-black/5 dark:hover:bg-white/8',
                  )}
                  onClick={() => navigate(item.href)}
                >
                  <Icon size={15} />
                  {item.label}
                </button>
              )
            })}
          </nav>
          <div className="mt-4 px-3">
            <div className="mb-1 flex items-center justify-between px-1 text-[11px] uppercase tracking-wide text-muted">
              Folders
              <button
                aria-label="New folder"
                className="rounded p-1 hover:bg-black/5"
                onClick={() => {
                  const name = window.prompt('Folder name')
                  if (!name) return
                  void createFolder(name).then(() => queryClient.invalidateQueries({ queryKey: ['folders'] }))
                }}
              >
                <FolderPlus size={13} />
              </button>
            </div>
            {folders.data?.map((folder) => (
              <button
                key={folder.id}
                className={cx(
                  'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-black/5',
                  path === `/folder/${folder.id}` && 'bg-accent-soft text-accent',
                )}
                onClick={() => navigate(`/folder/${folder.id}`)}
              >
                <Folder size={15} />
                {folder.name}
              </button>
            ))}
            {folders.data?.length === 0 ? <p className="px-2 text-[12px] text-muted">No folders yet.</p> : null}
          </div>
          <div className="mt-auto px-4 py-3 text-[11px] text-muted">Documents stay in this browser.</div>
        </aside>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col">
        {documentId ? (
          <EditorScreen key={documentId} id={documentId} />
        ) : path === '/agents' ? (
          <AgentsScreen />
        ) : path === '/settings' ? (
          <SettingsScreen />
        ) : (
          <HomeScreen path={path} />
        )}
      </div>
      {palette ? <CommandPalette onClose={() => patch({ palette: false })} /> : null}
    </div>
  )
}

function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="18" fill="#C4512C" />
      <path d="M15 18 L26 46 L32 24 L38 46 L49 18" fill="none" stroke="#FFF8F1" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function CommandPalette({ onClose }: { onClose: () => void }) {
  const path = usePath()
  const patch = useUi((state) => state.patch)
  const commands = [
    { label: 'New document', run: () => {
      void createDocumentRecord(createDocument('Untitled document')).then((record) => {
        void queryClient.invalidateQueries({ queryKey: ['library'] })
        navigate(`/d/${record.id}`)
      })
    } },
    { label: 'Go to documents', run: () => navigate('/') },
    { label: 'Starred', run: () => navigate('/starred') },
    { label: 'Templates', run: () => navigate('/templates') },
    { label: 'Trash', run: () => navigate('/trash') },
    { label: 'AI agents', run: () => navigate('/agents') },
    { label: 'Settings', run: () => navigate('/settings') },
    { label: 'Toggle sidebar', run: () => patch({ sidebar: !useUi.getState().sidebar }) },
    { label: 'Distraction-free mode', run: () => patch({ distractionFree: !useUi.getState().distractionFree }) },
  ]
  return (
    <div className="fixed inset-0 z-50 bg-[#1c1c1a]/30" onMouseDown={onClose}>
      <div className="mx-auto mt-[14vh] w-[min(480px,calc(100vw-2rem))] rounded-xl bg-sidebar p-2 shadow-[0_24px_80px_rgba(28,28,26,0.2)]" onMouseDown={(event) => event.stopPropagation()}>
        <p className="px-2 py-1 text-[11px] uppercase tracking-wide text-muted">Commands {path ? '' : ''}</p>
        {commands.map((command) => (
          <button
            key={command.label}
            className="flex w-full rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-black/5"
            onClick={() => {
              command.run()
              onClose()
            }}
          >
            {command.label}
          </button>
        ))}
      </div>
    </div>
  )
}
