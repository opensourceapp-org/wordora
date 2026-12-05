import { appUrl, navigate } from './router'

const points = [
  ['Editor', 'A page, styles, lists, tables, and images. The same document model is what the editor, the preview, and the exporters share.'],
  ['Files', 'DOCX and a smaller OpenDocument subset move through that model. Formats Wordora cannot read are refused instead of being opened as text.'],
  ['Agents', 'On-device agents propose changes. Nothing is rewritten until you accept it, and the page does not call a remote model.'],
]

export function Home() {
  return (
    <div>
      <section className="mx-auto max-w-5xl px-6 pb-8 pt-16 sm:pt-24">
        <p className="text-[13px] tracking-wide text-muted">ORA — Organize. Realize. Achieve.</p>
        <h1 className="serif mt-4 max-w-3xl text-[52px] leading-[1.05] tracking-tight sm:text-[68px]">Words deserve a better space.</h1>
        <p className="mt-6 max-w-xl text-[18px] leading-8 text-muted">
          Wordora is a document workspace for writing, layout, and careful interchange with the files you already have. The browser application works without an install.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a className="rounded-full bg-accent px-4 py-2 text-[14px] text-white" href={appUrl}>
            Open the web app
          </a>
          <button className="rounded-full border border-line bg-paper px-4 py-2 text-[14px]" onClick={() => navigate('/download')}>
            Downloads
          </button>
        </div>
      </section>
      <section className="mx-auto grid max-w-5xl gap-10 px-6 py-16 sm:grid-cols-3">
        {points.map(([title, body]) => (
          <div key={title} className="border-t border-line pt-4">
            <h2 className="text-[15px] font-medium">{title}</h2>
            <p className="mt-2 text-[14px] leading-6 text-muted">{body}</p>
          </div>
        ))}
      </section>
      <section className="mx-auto max-w-5xl px-6 pb-20">
        <div className="rounded-[28px] bg-paper px-8 py-10 shadow-[0_20px_60px_rgba(28,28,26,0.06)]">
          <p className="text-[12px] uppercase tracking-wide text-muted">One document</p>
          <p className="serif mt-3 max-w-2xl text-[32px] leading-tight">The page you edit is the page the preview and the PDF draw.</p>
          <p className="mt-4 max-w-2xl text-[15px] leading-7 text-muted">
            Windows, macOS, and Linux builds will host this same editor. Until a signed installer exists, the web application is the release. Unsigned files are not offered as downloads.
          </p>
        </div>
      </section>
    </div>
  )
}
