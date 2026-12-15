import { useUi } from '../session'

export function SettingsScreen() {
  const theme = useUi((state) => state.theme)
  const author = useUi((state) => state.author)
  const patch = useUi((state) => state.patch)
  return (
    <div className="min-h-0 flex-1 overflow-auto px-8 py-7">
      <h1 className="font-serif text-[26px] leading-tight tracking-tight" style={{ fontFamily: 'Georgia, serif' }}>Settings</h1>
      <p className="mt-1 max-w-xl text-[13px] leading-6 text-muted">Wordora works without an account. Documents in this build are stored in this browser and are not encrypted at rest.</p>
      <label className="mt-6 block max-w-sm text-[13px] text-muted">
        Appearance
        <select className="field mt-1 h-8 w-full rounded-md border border-line px-2 text-[13px]" value={theme} onChange={(event) => patch({ theme: event.target.value as typeof theme })}>
          <option value="system">Match the system</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
      <label className="mt-4 block max-w-sm text-[13px] text-muted">
        Name on comments
        <input className="field mt-1 h-8 w-full rounded-md border border-line px-2 text-[13px]" value={author} onChange={(event) => patch({ author: event.target.value })} />
      </label>
      <div className="mt-8 max-w-xl text-[13px] leading-6 text-muted">
        <p>Documents remain available in this browser when the network is absent. A production build also caches the application shell so it can open again offline. Cloud sign-in, sharing, and real-time collaboration are not part of this build.</p>
        <p className="mt-2">There is no field for an AI provider key. External agents stay on a future desktop or API host.</p>
      </div>
    </div>
  )
}
