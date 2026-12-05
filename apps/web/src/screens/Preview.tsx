import { createApproximateMeasurer, createCanvasMeasurer, paginate, type LaidPage } from '@wordora/document-layout'
import type { WordoraDocument } from '@wordora/document-model'
import { useMemo } from 'react'

export function Preview({ document, onClose }: { document: WordoraDocument; onClose: () => void }) {
  const laid = useMemo(() => paginate(document, createCanvasMeasurer() ?? createApproximateMeasurer()), [document])
  return (
    <div className="absolute inset-0 z-30 overflow-auto bg-canvas">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-sidebar/95 px-4 py-2 backdrop-blur">
        <div className="text-[13px]">Print preview · {laid.pages.length} {laid.pages.length === 1 ? 'page' : 'pages'}</div>
        <div className="flex gap-2">
          <button className="h-8 rounded-md bg-black/5 px-2.5 text-[13px]" onClick={() => window.print()}>
            Print
          </button>
          <button className="btn-primary h-8 rounded-md px-2.5 text-[13px]" onClick={onClose}>
            Back to editing
          </button>
        </div>
      </div>
      <div className="flex flex-col items-center gap-8 px-6 py-8">
        {laid.pages.map((page) => (
          <Page key={page.index} page={page} />
        ))}
      </div>
    </div>
  )
}

function Page({ page }: { page: LaidPage }) {
  return (
    <div className="preview-page" style={{ width: page.width, height: page.height }}>
      {page.pageBorder ? <div className="absolute border border-[#c8c4ba]" style={{ inset: 28 }} /> : null}
      {page.watermark ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[64px] tracking-[0.2em] text-[#ddd]" style={{ transform: 'rotate(-28deg)' }}>
          {page.watermark.text}
        </div>
      ) : null}
      {page.items.map((item, index) => {
        if (item.kind === 'line') {
          return (
            <div
              key={index}
              style={{
                position: 'absolute',
                left: item.x,
                top: item.y,
                fontFamily: item.font.family,
                fontSize: item.font.sizePx,
                fontWeight: item.font.weight,
                fontStyle: item.font.italic ? 'italic' : undefined,
                color: item.font.color,
                letterSpacing: item.font.letterSpacingPx,
                textDecoration: [item.font.underline ? 'underline' : '', item.font.strike ? 'line-through' : ''].filter(Boolean).join(' '),
                background: item.font.highlight,
                whiteSpace: 'pre',
                lineHeight: `${item.height}px`,
              }}
            >
              {item.text}
            </div>
          )
        }
        if (item.kind === 'rect') {
          return <div key={index} style={{ position: 'absolute', left: item.x, top: item.y, width: item.width, height: item.height, background: item.fill, outline: item.stroke ? `1px solid ${item.stroke}` : undefined }} />
        }
        return <img key={index} alt={item.alt} src={item.src} style={{ position: 'absolute', left: item.x, top: item.y, width: item.width, height: item.height, objectFit: 'contain' }} />
      })}
      {page.footnotes.map((note, index) => (
        <div key={note.blockId + index} style={{ position: 'absolute', left: note.x, top: note.y, fontSize: 10, color: '#3f3f3a', fontFamily: 'Georgia, serif' }}>
          {note.text}
        </div>
      ))}
      {page.pageNumber ? (
        <div style={{ position: 'absolute', left: page.pageNumber.x, top: page.pageNumber.y, fontSize: 12, color: '#6d6c66', fontFamily: 'Georgia, serif' }}>{page.pageNumber.text}</div>
      ) : null}
    </div>
  )
}
