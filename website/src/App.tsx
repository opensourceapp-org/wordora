import { useEffect, useState } from 'react'
import { About, Agents, Changelog, Community, Compatibility, Contact, Developers, Docs, EditorPage, Features, Pricing, Privacy, Terms } from './Articles'
import { Download } from './Download'
import { Home } from './Home'
import { appUrl, navigate, usePath } from './router'

const links = [
  ['/features', 'Features'],
  ['/editor', 'Editor'],
  ['/agents', 'Agents'],
  ['/compatibility', 'Compatibility'],
  ['/download', 'Download'],
  ['/docs', 'Docs'],
]

export function App() {
  const path = usePath()
  const [menu, setMenu] = useState(false)
  useEffect(() => {
    setMenu(false)
  }, [path])
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-10 border-b border-line/80 bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-3">
          <button className="flex items-center gap-2" onClick={() => navigate('/')}>
            <Mark />
            <span className="serif text-[18px] tracking-tight">Wordora</span>
          </button>
          <nav className="hidden items-center gap-4 text-[13px] text-muted md:flex">
            {links.map(([href, label]) => (
              <button key={href} className={path === href ? 'text-ink' : ''} onClick={() => navigate(href)}>
                {label}
              </button>
            ))}
          </nav>
          <button className="text-[13px] text-muted md:hidden" aria-expanded={menu} onClick={() => setMenu((open) => !open)}>
            {menu ? 'Close' : 'Menu'}
          </button>
          <a className="ml-auto rounded-full bg-ink px-3 py-1.5 text-[13px] text-white" href={appUrl}>
            Open app
          </a>
        </div>
        {menu ? (
          <nav className="flex flex-col items-start gap-3 border-t border-line px-6 py-4 text-[15px] md:hidden">
            {links.map(([href, label]) => (
              <button key={href} onClick={() => navigate(href)}>
                {label}
              </button>
            ))}
          </nav>
        ) : null}
      </header>
      <Page path={path} />
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-5 gap-y-2 px-6 py-8 text-[13px] text-muted">
          {[
            ['/pricing', 'Pricing'],
            ['/developers', 'Developers'],
            ['/changelog', 'Changelog'],
            ['/community', 'Community'],
            ['/about', 'About'],
            ['/contact', 'Contact'],
            ['/privacy', 'Privacy'],
            ['/terms', 'Terms'],
          ].map(([href, label]) => (
            <button key={href} onClick={() => navigate(href)}>
              {label}
            </button>
          ))}
        </div>
      </footer>
    </div>
  )
}

function Page({ path }: { path: string }) {
  if (path === '/') return <Home />
  if (path === '/features') return <Features />
  if (path === '/editor') return <EditorPage />
  if (path === '/agents') return <Agents />
  if (path === '/compatibility') return <Compatibility />
  if (path === '/pricing') return <Pricing />
  if (path.startsWith('/download')) return <Download path={path} />
  if (path === '/docs') return <Docs />
  if (path === '/developers') return <Developers />
  if (path === '/changelog') return <Changelog />
  if (path === '/community') return <Community />
  if (path === '/about') return <About />
  if (path === '/contact') return <Contact />
  if (path === '/privacy') return <Privacy />
  if (path === '/terms') return <Terms />
  return (
    <div className="mx-auto max-w-3xl px-6 py-20">
      <h1 className="serif text-[40px]">This page is not on the site.</h1>
      <button className="mt-4 text-[14px] text-accent" onClick={() => navigate('/')}>
        Back home
      </button>
    </div>
  )
}

function Mark() {
  return (
    <svg width="22" height="22" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="18" fill="#C4512C" />
      <path d="M15 18 L26 46 L32 24 L38 46 L49 18" fill="none" stroke="#FFF8F1" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
