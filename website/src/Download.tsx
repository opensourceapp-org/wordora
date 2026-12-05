import manifest from '../../releases/manifest.json'
import { recommendDownload } from './detect'
import { appUrl, navigate } from './router'

interface ReleaseTarget {
  id: string
  page: string
  platform: string
  title: string
  packageType: string
  architecture: string
  systems: string
  status: string
}

const targets = manifest.targets as ReleaseTarget[]

const platforms = [
  { path: '/download/windows', label: 'Windows', short: 'WIN', detail: 'EXE · MSI', icon: '▦' },
  { path: '/download/macos-intel', label: 'macOS Intel', short: 'MAC', detail: 'Intel · DMG', icon: '⌘' },
  { path: '/download/macos-apple-silicon', label: 'macOS Apple Silicon', short: 'M-S', detail: 'Arm · DMG', icon: '⌘' },
  { path: '/download/linux-appimage', label: 'Linux AppImage', short: 'LNX', detail: 'AppImage', icon: '◉' },
  { path: '/download/linux-deb', label: 'Linux DEB', short: 'DEB', detail: 'Debian · Ubuntu', icon: '◉' },
  { path: '/download/linux-rpm', label: 'Linux RPM', short: 'RPM', detail: 'Fedora · RPM', icon: '◉' },
]

export function Download({ path }: { path: string }) {
  const recommended = typeof navigator === 'undefined' ? '/download' : recommendDownload(navigator.userAgent, navigator.platform)
  const selected = platforms.some((platform) => platform.path === path) ? path : recommended
  const shown = targets.filter((target) => (path === '/download' ? target.page === selected : target.page === path))
  const heading = platforms.find((platform) => platform.path === (path === '/download' ? selected : path))?.label ?? 'Choose your platform'

  return (
    <main className="mx-auto max-w-5xl px-6 py-12 sm:py-16">
      <section className="grid items-end gap-8 border-b border-line pb-10 md:grid-cols-[1fr_auto]">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-accent">Wordora release</p>
          <h1 className="serif mt-3 text-[48px] leading-none tracking-tight sm:text-[64px]">Download Wordora</h1>
          <p className="mt-5 max-w-2xl text-[17px] leading-8 text-muted">
            A focused document workspace for writing, page layout, and careful file interchange.
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-paper px-5 py-4 text-[13px]">
          <p className="text-muted">Current release</p>
          <p className="mt-1 font-medium">Version {manifest.version}</p>
          <p className="mt-1 text-muted">{manifest.channel} · {manifest.releasedOn}</p>
        </div>
      </section>

      <section className="grid gap-6 py-10 lg:grid-cols-[280px_1fr]">
        <aside>
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">Platform</p>
          <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-1">
            {platforms.map((platform) => {
              const active = platform.path === (path === '/download' ? selected : path)
              return (
                <button
                  key={platform.path}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-3 text-left transition ${active ? 'border-accent bg-[#edf4fa] text-ink shadow-[0_8px_24px_rgba(29,111,186,0.10)]' : 'border-line bg-paper text-ink hover:border-muted'}`}
                  onClick={() => navigate(platform.path)}
                >
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[16px] ${active ? 'bg-accent text-white' : 'bg-canvas text-ink'}`}>
                    {platform.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-medium">{platform.label}</span>
                    <span className={`block text-[11px] ${active ? 'text-accent' : 'text-muted'}`}>{platform.detail}</span>
                  </span>
                  {platform.path === recommended ? <span className="ml-auto text-[10px] opacity-70">REC</span> : null}
                </button>
              )
            })}
          </div>
        </aside>

        <div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[12px] text-muted">Selected system</p>
              <h2 className="serif mt-1 text-[34px] tracking-tight">{heading}</h2>
            </div>
            <span className="rounded-full border border-line px-3 py-1 text-[12px] text-muted">Not published</span>
          </div>

          <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-paper">
            {shown.map((target) => (
              <article key={target.id} className="flex items-center gap-4 border-b border-line px-5 py-5 last:border-b-0">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-canvas text-[11px] font-semibold text-muted">
                  {target.packageType}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[15px] font-medium">{target.title}</h3>
                  <p className="mt-1 text-[13px] text-muted">{target.architecture} · {target.systems}</p>
                </div>
                <span className="hidden rounded-full bg-canvas px-3 py-1.5 text-[12px] text-muted sm:inline">Unavailable</span>
              </article>
            ))}
          </div>

          <div className="mt-5 rounded-2xl border border-amber-200 bg-[#fffaf0] px-5 py-5">
            <p className="text-[13px] font-medium">Desktop installers are being prepared</p>
            <p className="mt-2 max-w-2xl text-[13px] leading-6 text-muted">
              Downloads appear only after they are signed and a verified checksum is attached. Unsigned files will not be offered here.
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-6 border-t border-line py-10 md:grid-cols-[1fr_1fr]">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">Available now</p>
          <h2 className="serif mt-2 text-[32px] tracking-tight">Use Wordora in your browser</h2>
          <p className="mt-3 max-w-xl text-[14px] leading-7 text-muted">
            The web application includes the editor, document preview, PDF export, and on-device AI tools. Requirements: {manifest.requirements.browser}
          </p>
          <a className="mt-5 inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-[14px] font-medium text-white" href={appUrl}>
            Open the web app <span aria-hidden="true">↗</span>
          </a>
        </div>
        <div className="rounded-2xl bg-paper p-6">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">Release notes</p>
          <p className="mt-3 text-[14px] leading-7 text-muted">{manifest.notes}</p>
        </div>
      </section>
    </main>
  )
}
