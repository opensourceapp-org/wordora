import manifest from '../../../releases/manifest.json'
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

const pages = [
  { path: '/download/windows', label: 'Windows' },
  { path: '/download/macos-intel', label: 'macOS Intel' },
  { path: '/download/macos-apple-silicon', label: 'macOS Apple Silicon' },
  { path: '/download/linux-appimage', label: 'Linux AppImage' },
  { path: '/download/linux-deb', label: 'Linux DEB' },
  { path: '/download/linux-rpm', label: 'Linux RPM' },
]

export function Download({ path }: { path: string }) {
  const recommended = typeof navigator === 'undefined' ? '/download' : recommendDownload(navigator.userAgent, navigator.platform)
  const selected = pages.some((page) => page.path === path) ? path : recommended
  const shown = targets.filter((target) => (path === '/download' ? target.page === selected : target.page === path))
  const heading = pages.find((page) => page.path === (path === '/download' ? selected : path))?.label ?? 'Downloads'

  return (
    <div className="mx-auto max-w-5xl px-6 py-14">
      <p className="text-[13px] text-muted">Version {manifest.version} · {manifest.channel} channel · {manifest.releasedOn}</p>
      <h1 className="serif mt-3 text-[44px] leading-tight tracking-tight">{path === '/download' ? 'Download Wordora' : heading}</h1>
      <p className="mt-4 max-w-2xl text-[16px] leading-7 text-muted">{manifest.notes}</p>
      <div className="mt-8 flex flex-wrap gap-2">
        {pages.map((page) => (
          <button
            key={page.path}
            className={`rounded-full px-3 py-1.5 text-[13px] ${page.path === (path === '/download' ? selected : path) ? 'bg-ink text-paper' : 'bg-paper'}`}
            onClick={() => navigate(page.path)}
          >
            {page.label}
            {page.path === recommended ? ' · Recommended' : ''}
          </button>
        ))}
      </div>
      <p className="mt-4 text-[13px] text-muted">If the recommendation is wrong, choose the machine you actually use. Apple Silicon and Intel are separate builds.</p>
      <div className="mt-8 divide-y divide-line border-y border-line">
        {shown.map((target) => (
          <article key={target.id} className="grid gap-2 py-5 sm:grid-cols-[1.2fr_2fr]">
            <h2 className="text-[16px] font-medium">{target.title}</h2>
            <div className="text-[14px] leading-6 text-muted">
              <p>Package {target.packageType} · {target.architecture} · {target.systems}</p>
              <p className="mt-1 text-ink">Not published. A file appears here only after it is signed and its checksum is stored with the release.</p>
              <p className="mt-1">No checksum is listed, because there is no artefact.</p>
            </div>
          </article>
        ))}
      </div>
      <section className="mt-10 max-w-2xl text-[14px] leading-7 text-muted">
        <h2 className="text-[15px] font-medium text-ink">Use it without installing</h2>
        <p className="mt-2">The web application creates, edits, and downloads documents in the browser. Requirements: {manifest.requirements.browser}</p>
        <a className="mt-4 inline-block rounded-full bg-accent px-4 py-2 text-[14px] text-white" href={appUrl}>
          Open the web app
        </a>
        <h2 className="mt-8 text-[15px] font-medium text-ink">When a desktop build exists</h2>
        <p className="mt-2">Windows will ship an EXE and an MSI, with file associations and an uninstaller. macOS will ship a signed, notarised DMG for Intel and for Apple Silicon. Linux will ship an AppImage, a DEB, and an RPM. Updates and checksums will be attached to the same release record this page reads.</p>
      </section>
    </div>
  )
}
