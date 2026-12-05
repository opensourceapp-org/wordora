import { FORMATS } from '@wordora/format-registry'
import type { ReactNode } from 'react'
import { appUrl, navigate } from './router'

export function Features() {
  return (
    <Article title="Product features" lede="Wordora is organised around the document. The assistant is optional.">
      <List
        items={[
          ['Writing', 'Styles, fonts, lists, tables, images, links, comments, find and replace, and page breaks.'],
          ['Layout', 'A4, Letter, margins, columns, headers, footers, page numbers, and a preview drawn from the same boxes as PDF export.'],
          ['Library', 'Documents stay in this browser. You can search, star, duplicate, trash, restore, and recover a saved version.'],
          ['Offline', 'Editing does not need a network. A production build caches the application shell and keeps documents locally.'],
        ]}
      />
    </Article>
  )
}

export function EditorPage() {
  return (
    <Article title="Document editor" lede="The editor is a view of the Wordora document, not the document itself.">
      <p>Import, agents, preview, and export all read the same model. While you type, the editor is the source of the body. Opening a version or accepting an agent proposal replaces the editor from the model.</p>
      <p>The page stays a warm paper colour. Chrome can be dark. Pagination in the editor marks where a block starts a new page. Breaks in the middle of a paragraph are exact in preview and PDF.</p>
      <button className="mt-6 rounded-full bg-accent px-4 py-2 text-[14px] text-white" onClick={() => navigate('/compatibility')}>
        File compatibility
      </button>
    </Article>
  )
}

export function Agents() {
  return (
    <Article title="AI agents" lede="Agents propose. You decide.">
      <p>Built-in agents run in the browser as deterministic tools: word count, a fixed clarity list, an extractive summary, a structure review, and a table summary. They are not a hosted language model.</p>
      <p>A remote agent can be registered by name and URL. This website and the editor do not ask for an API key, and the page does not call that URL. A future desktop or API host is where a credential would stay.</p>
      <p>Consequential edits wait for Accept. Reject leaves the document unchanged. The last accepted change can be undone.</p>
    </Article>
  )
}

export function Compatibility() {
  return (
    <Article title="File compatibility" lede="A format is listed here only with the capability Wordora actually has.">
      <p>Opening a file does not mean it can be edited natively or written back unchanged. Editing, when it exists, happens in the Wordora model.</p>
      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
          <thead className="text-muted">
            <tr>
              {['Format', 'Import', 'Editing', 'Export', 'Round trip', 'Limit'].map((heading) => (
                <th key={heading} className="border-b border-line py-2 pr-4 font-medium">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FORMATS.map((format) => (
              <tr key={format.id} className="align-top">
                <td className="border-b border-line py-3 pr-4 font-medium">{format.label}</td>
                <td className="border-b border-line py-3 pr-4">{format.import}</td>
                <td className="border-b border-line py-3 pr-4">{format.editing === 'model' ? 'Wordora model' : 'None'}</td>
                <td className="border-b border-line py-3 pr-4">{format.export}</td>
                <td className="border-b border-line py-3 pr-4">{format.roundTrip}</td>
                <td className="border-b border-line py-3 pr-4 text-muted">{format.limitations[0]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Article>
  )
}

export function Pricing() {
  return (
    <Article title="Pricing" lede="There is no subscription in this build.">
      <p>The browser application runs locally. Documents are not uploaded to a Wordora account, because there is no account. Desktop installers, when they are signed and published, will be listed on the download pages with their own licence terms.</p>
    </Article>
  )
}

export function Docs() {
  return (
    <Article title="Documentation" lede="How to run the workspace you have, and what it will and will not open.">
      <List
        items={[
          ['Run the editor', 'From the repository: pnpm install, then pnpm dev. The editor listens on 127.0.0.1:5173.'],
          ['Run this site', 'pnpm --filter @wordora/website dev listens on 127.0.0.1:5174.'],
          ['Files', 'Use Open for DOCX, ODT, HTML, Markdown, text, and Wordora JSON. DOC, PDF, RTF, and EPUB are refused with a reason.'],
          ['Offline', 'Documents live in IndexedDB. The production editor registers a service worker that caches the shell after the first load.'],
        ]}
      />
    </Article>
  )
}

export function Developers() {
  return (
    <Article title="Developer portal" lede="Agents talk to a document snapshot and a permission host, not to the editor’s internals.">
      <p>A manifest names the agent, the permissions it wants, and a connector. The schema rejects credential fields. Built-in agents call propose. Accept applies operations to the canonical document.</p>
      <p>The SDK surface includes reading the document or the selection, and proposing text, tables, images, and comments. The host drops operations the user did not grant.</p>
      <p>Package source lives in packages/agent-sdk and packages/agent-runtime. The format matrix that this site renders is packages/format-registry, so the product and the website cannot disagree about a file type.</p>
    </Article>
  )
}

export function Changelog() {
  return (
    <Article title="Changelog" lede="0.1.0 · 5 December 2026 · development channel">
      <p>First workspace: the document model, pagination, the editor, a tested DOCX subset, PDF export of layout pages, an OpenDocument text subset, the local library, and on-device agents.</p>
      <p>Desktop installers are not part of this version. The download pages say so, and they do not link to a file.</p>
    </Article>
  )
}

export function Community() {
  return (
    <Article title="Community" lede="The repository is the place for issues and changes.">
      <p>There is no separate forum or chat in this build. Report a compatibility failure with the file and the compatibility report the importer showed.</p>
      <a className="mt-4 inline-block text-[14px] text-accent" href="https://github.com/opensourceapp-org/wordora">opensourceapp-org/wordora</a>
    </Article>
  )
}

export function About() {
  return (
    <Article title="About" lede="Wordora is part of ORA — Organize. Realize. Achieve.">
      <p>The product is meant to feel quiet: a page, a small set of tools, and room to write. It shares one editor core across the browser and, later, the desktop shells, instead of keeping a second document implementation per platform.</p>
      <p>Legacy Office formats are not being recreated in isolation. A conversion engine such as LibreOffice or Collabora can sit behind an adapter. Wordora keeps the workspace, the library, and the agent host.</p>
    </Article>
  )
}

export function Contact() {
  return (
    <Article title="Contact" lede="There is no hosted contact form.">
      <p>This site does not send messages to a server. Write to the project through the repository, and include the document format and the report if the question is about a file.</p>
      <a className="mt-4 inline-block text-[14px] text-accent" href="https://github.com/opensourceapp-org/wordora">opensourceapp-org/wordora</a>
    </Article>
  )
}

export function Privacy() {
  return (
    <Article title="Privacy" lede="This build keeps documents on the machine that opened them.">
      <p>The editor stores documents in the browser’s IndexedDB database. They are not encrypted at rest. There is no account, no analytics beacon, and no upload to a Wordora service.</p>
      <p>An agent receives document text only after you grant that permission, and only for the run you start. Remote agents are not contacted by the page. API keys are not collected.</p>
      <p>The official site you are reading is static. It does not set an account cookie.</p>
    </Article>
  )
}

export function Terms() {
  return (
    <Article title="Terms of service" lede="Wordora 0.1.0 is a work in progress.">
      <p>The software is provided as it runs today. It is not a substitute for Microsoft Word, and a format row on the compatibility page is the limit of what that format can do. Do not rely on this build as the only copy of a document you cannot afford to lose.</p>
      <p>Desktop downloads, when they appear, will be signed releases with checksums. A file that is not listed with a checksum is not an official Wordora release.</p>
      <a className="mt-6 inline-block text-[14px] text-accent" href={appUrl}>Open the web app</a>
    </Article>
  )
}

function Article({ title, lede, children }: { title: string; lede: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-6 py-14">
      <h1 className="serif text-[44px] leading-tight tracking-tight">{title}</h1>
      <p className="mt-4 text-[18px] leading-8 text-muted">{lede}</p>
      <div className="mt-8 space-y-4 text-[15px] leading-7">{children}</div>
    </article>
  )
}

function List({ items }: { items: Array<[string, string]> }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map(([title, body]) => (
        <div key={title} className="grid gap-2 py-4 sm:grid-cols-[160px_1fr]">
          <h2 className="text-[14px] font-medium">{title}</h2>
          <p className="text-muted">{body}</p>
        </div>
      ))}
    </div>
  )
}
