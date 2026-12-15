import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import { contentToDocument, createPageGapExtension, createWordoraExtensions, documentToContent, findInDocument, fontFamilyStack, WORDORA_FONT_GROUPS, WORDORA_FONTS, WORDORA_SIZES } from '@wordora/editor-core'
import { createApproximateMeasurer, createCanvasMeasurer, paginate, sectionGeometry, type PageBreakHint } from '@wordora/document-layout'
import { applyOperations, documentStatistics, headingsOf, inches, paperSize, resolveStyle, type WordoraDocument } from '@wordora/document-model'
import { exportHtml, exportMarkdown, exportPlainText } from '@wordora/document-export'
import { exportOdt } from '@wordora/odt-compatibility'
import { exportDocx } from '@wordora/docx-compatibility'
import { exportPdf } from '@wordora/pdf-engine'
import { createId } from '@wordora/shared'
import { useQuery } from '@tanstack/react-query'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Baseline,
  Bold,
  Calendar,
  CaseLower,
  CaseSensitive,
  CaseUpper,
  Columns3,
  Eraser,
  Eye,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  MessageSquarePlus,
  Minus,
  PanelLeft,
  Pilcrow,
  Plus,
  Redo2,
  Rows3,
  Search,
  SeparatorHorizontal,
  SlidersHorizontal,
  Sparkles,
  SquareSplitHorizontal,
  Strikethrough,
  Subscript,
  Superscript,
  Table2,
  Trash2,
  Underline,
  Undo2,
  Unlink,
  UnfoldVertical,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import { downloadFile, navigate, permissions, queryClient, runtime, useUi } from '../session'
import { TypeMenu, type TypeOption } from './TypeMenu'
import { getDocument, listVersions, rememberDocument, saveDocument, updateRecord, type VersionRecord } from '../storage/library'
import { Preview } from './Preview'

export function EditorScreen({ id }: { id: string }) {
  const loaded = useQuery({
    queryKey: ['document', id],
    queryFn: () => getDocument(id),
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  })
  const mountedAt = useRef(Date.now())
  const [document, setDocument] = useState<WordoraDocument | null>(null)
  const documentRef = useRef<WordoraDocument | null>(null)
  const hintsRef = useRef<PageBreakHint[]>([])
  const hintSignature = useRef('')
  const appliedLoad = useRef('')
  const [pages, setPages] = useState(1)
  const [status, setStatus] = useState('Saved')
  const [find, setFind] = useState('')
  const [replace, setReplace] = useState('')
  const [setup, setSetup] = useState(false)
  const [versions, setVersions] = useState<VersionRecord[] | null>(null)
  const [report, setReport] = useState<string[] | null>(null)
  const patch = useUi((state) => state.patch)
  const preview = useUi((state) => state.preview)
  const assistant = useUi((state) => state.assistant)
  const distractionFree = useUi((state) => state.distractionFree)
  const zoom = useUi((state) => state.zoom)
  const author = useUi((state) => state.author)

  const extensions = useMemo(() => [...createWordoraExtensions(), createPageGapExtension(hintsRef)], [])

  const editor = useEditor({
    extensions,
    content: document ? documentToContent(document) : { type: 'doc', content: [{ type: 'paragraph' }] },
    editorProps: { attributes: { class: 'wordora-prose', spellcheck: 'true' } },
    onUpdate: ({ editor: current }) => {
      const base = documentRef.current
      if (!base) return
      const next = contentToDocument(current.getJSON(), base)
      documentRef.current = next
      rememberDocument(next)
      setDocument(next)
    },
  })

  useEffect(() => {
    if (!document || !editor || editor.isDestroyed) return
    const laid = paginate(document, createCanvasMeasurer() ?? createApproximateMeasurer())
    const signature = laid.hints.map((hint) => `${hint.blockId}:${hint.textOffset}:${hint.pageIndex}`).join('|')
    setPages(laid.pages.length)
    if (signature === hintSignature.current) return
    hintSignature.current = signature
    hintsRef.current = laid.hints
    try {
      editor.view.dispatch(editor.state.tr.setMeta('layout', true))
    } catch {
      // The editor view is attached after the first paint.
    }
  }, [document, editor])

  useEffect(() => {
    if (!loaded.data || !editor || loaded.dataUpdatedAt < mountedAt.current) return
    const token = `${loaded.data.document.id}:${loaded.dataUpdatedAt}`
    if (appliedLoad.current === token) return
    const incoming = loaded.data.document
    const current = documentRef.current
    appliedLoad.current = token
    if (current && current.metadata.updatedAt > incoming.metadata.updatedAt) return
    documentRef.current = incoming
    rememberDocument(incoming)
    setDocument(incoming)
    editor.commands.setContent(documentToContent(incoming), { emitUpdate: false })
  }, [loaded.data, loaded.dataUpdatedAt, editor])

  useEffect(() => {
    if (!document) return
    setStatus('Saving')
    const handle = window.setTimeout(() => {
      void saveDocument(document)
        .then(() => {
          setStatus('Saved')
          void queryClient.invalidateQueries({ queryKey: ['library'] })
        })
        .catch(() => setStatus('Not saved'))
    }, 700)
    return () => window.clearTimeout(handle)
  }, [document])

  useEffect(() => {
    return () => {
      const current = documentRef.current
      if (current) void saveDocument(current)
    }
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        if (!document) return
        void saveDocument(document, { version: true, label: 'Saved' }).then(() => setStatus('Saved'))
      }
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault()
        editor?.chain().focus().insertContent({ type: 'pageBreak', attrs: { id: createId('pb') } }).run()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [document, editor])

  if (loaded.isError || (loaded.isFetched && !loaded.data && loaded.dataUpdatedAt >= mountedAt.current)) return <div className="p-8 text-[13px] text-danger">This document is not in the library.</div>
  if (loaded.dataUpdatedAt < mountedAt.current) return <div className="p-8 text-[13px] text-muted">Opening document…</div>
  if (!document || !editor) return <div className="p-8 text-[13px] text-muted">Opening document…</div>

  const geometry = sectionGeometry(document.sections[0]!.properties)
  const stats = documentStatistics(document)
  const selectedText = editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, ' ')
  const selectedWords = selectedText.trim() ? selectedText.trim().split(/\s+/).length : 0
  const headings = headingsOf(document)
  const filename = document.metadata.title.replace(/[^\w\- ]+/g, '').trim() || 'document'

  const exportAs = async (kind: 'docx' | 'pdf' | 'html' | 'md' | 'txt' | 'odt') => {
    if (kind === 'docx') {
      const result = exportDocx(document)
      downloadFile(`${filename}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', result.data)
      setReport(result.report.issues.map((issue) => issue.message))
    } else if (kind === 'pdf') {
      const result = await exportPdf(document, createCanvasMeasurer() ?? createApproximateMeasurer())
      downloadFile(`${filename}.pdf`, 'application/pdf', result.data)
      setReport(result.report.issues.map((issue) => issue.message))
    } else if (kind === 'html') {
      const result = exportHtml(document)
      downloadFile(`${filename}.html`, 'text/html', result.text)
    } else if (kind === 'md') {
      const result = exportMarkdown(document)
      downloadFile(`${filename}.md`, 'text/markdown', result.text)
    } else if (kind === 'odt') {
      const result = exportOdt(document)
      downloadFile(`${filename}.odt`, 'application/vnd.oasis.opendocument.text', result.data)
      setReport(result.report.issues.map((issue) => issue.message))
    } else {
      const result = exportPlainText(document)
      downloadFile(`${filename}.txt`, 'text/plain', result.text)
    }
  }

  const applyStyle = (styleId: string) => {
    if (/^heading[1-6]$/.test(styleId)) {
      editor.chain().focus().setHeading({ level: Number(styleId.slice(-1)) as 1 | 2 | 3 | 4 | 5 | 6 }).updateAttributes('heading', { styleId }).run()
      return
    }
    editor.chain().focus().setParagraph().updateAttributes('paragraph', { styleId }).run()
  }

  const currentFont = String(editor.getAttributes('textStyle').fontFamily || 'Georgia').replace(/^["']+|["']+$/g, '').split(',')[0]?.trim() || 'Georgia'
  const fontOptions: TypeOption[] = WORDORA_FONT_GROUPS.flatMap((group) => group.fonts.map((font) => ({
    value: font,
    label: font,
    group: group.label,
    fontFamily: fontFamilyStack(font),
    fontSize: 22,
    fontWeight: 400,
  })))
  if (!WORDORA_FONTS.some((font) => font === currentFont)) {
    fontOptions.unshift({ value: currentFont, label: currentFont, group: 'In this document', fontFamily: fontFamilyStack(currentFont), fontSize: 22, fontWeight: 400 })
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <header className="flex h-12 items-center gap-2 border-b border-line bg-sidebar px-3">
        {!distractionFree ? (
          <button aria-label="Back" className="rounded-md p-1.5 hover:bg-black/5" onClick={() => navigate('/')}>
            <ArrowLeft size={16} />
          </button>
        ) : null}
        <button aria-label="Toggle sidebar" className="rounded-md p-1.5 hover:bg-black/5" onClick={() => patch({ sidebar: !useUi.getState().sidebar })}>
          <PanelLeft size={16} />
        </button>
        <input
          className="min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none"
          value={document.metadata.title}
          onChange={(event) => {
            const next = { ...document, metadata: { ...document.metadata, title: event.target.value, updatedAt: new Date().toISOString() } }
            documentRef.current = next
            rememberDocument(next)
            setDocument(next)
            void updateRecord(document.id, { title: event.target.value })
          }}
        />
        <span className="text-[13px] text-muted">{status}</span>
        <button className="flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] hover:bg-black/5" onClick={() => patch({ preview: true })}>
          <Eye size={16} /> Preview
        </button>
        <select className="h-8 rounded-md bg-transparent text-[13px]" defaultValue="" onChange={(event) => { if (event.target.value) void exportAs(event.target.value as 'docx' | 'pdf' | 'html' | 'md' | 'txt' | 'odt'); event.target.value = '' }}>
          <option value="" disabled>Export</option>
          <option value="docx">DOCX</option>
          <option value="pdf">PDF</option>
          <option value="html">HTML</option>
          <option value="md">Markdown</option>
          <option value="txt">Plain text</option>
          <option value="odt">ODT</option>
        </select>
        <button className="flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] hover:bg-black/5" onClick={() => patch({ assistant: !assistant })}>
          <Sparkles size={16} /> Assistant
        </button>
        <button className="flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] hover:bg-black/5" onClick={() => patch({ distractionFree: !distractionFree })}>
          <UnfoldVertical size={16} /> {distractionFree ? 'Exit focus' : 'Focus'}
        </button>
      </header>
      {!distractionFree ? (
        <div className="flex flex-wrap items-center gap-1 border-b border-line bg-sidebar px-2 py-1.5">
          <Group>
            <TypeMenu
              label="Style"
              menuWidth={240}
              value={editor.getAttributes('heading').styleId || editor.getAttributes('paragraph').styleId || 'normal'}
              options={STYLES.map(([id, name]) => {
                const resolved = resolveStyle(document.styles, { styleId: id })
                return {
                  value: id,
                  label: name,
                  fontFamily: fontFamilyStack(resolved.fontFamily),
                  fontSize: Math.round(Math.min(28, Math.max(13, resolved.fontSizePx * 0.78))),
                  fontWeight: resolved.bold ? 700 : 400,
                  fontStyle: resolved.italic ? 'italic' : 'normal',
                  color: resolved.color,
                }
              })}
              onChange={applyStyle}
            />
            <TypeMenu
              label="Font"
              searchable
              menuWidth={300}
              value={currentFont}
              options={fontOptions}
              onChange={(font) => editor.chain().focus().setFontFamily(font).run()}
            />
            <select className="h-8 rounded-md bg-transparent text-[13px]" aria-label="Font size" value={String(editor.getAttributes('textStyle').fontSize || '12pt').replace('pt', '')} onChange={(event) => editor.chain().focus().setFontSize(`${event.target.value}pt`).run()}>
              {WORDORA_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </Group>
          <Group>
            <Tool label="Bold" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}><Bold size={16} /></Tool>
            <Tool label="Italic" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic size={16} /></Tool>
            <Tool label="Underline" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}><Underline size={16} /></Tool>
            <Tool label="Strikethrough" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough size={16} /></Tool>
            <Tool label="Superscript" active={editor.isActive('superscript')} onClick={() => editor.chain().focus().toggleSuperscript().run()}><Superscript size={16} /></Tool>
            <Tool label="Subscript" active={editor.isActive('subscript')} onClick={() => editor.chain().focus().toggleSubscript().run()}><Subscript size={16} /></Tool>
            <Tool label="Lower case" onClick={() => transformSelection(editor, 'lower')}><CaseLower size={16} /></Tool>
            <Tool label="Upper case" onClick={() => transformSelection(editor, 'upper')}><CaseUpper size={16} /></Tool>
            <Tool label="Capitalise words" onClick={() => transformSelection(editor, 'title')}><CaseSensitive size={16} /></Tool>
          </Group>
          <Group>
            <label className="flex h-8 items-center gap-1 rounded-md px-1 text-muted" title="Font colour">
              <Baseline size={16} />
              <input type="color" className="h-5 w-5 cursor-pointer bg-transparent" aria-label="Font colour" onChange={(event) => editor.chain().focus().setColor(event.target.value).run()} />
            </label>
            <label className="flex h-8 items-center gap-1 rounded-md px-1 text-muted" title="Highlight">
              <Highlighter size={16} />
              <input type="color" className="h-5 w-5 cursor-pointer bg-transparent" aria-label="Highlight colour" defaultValue="#f6e7b2" onChange={(event) => editor.chain().focus().setHighlight({ color: event.target.value }).run()} />
            </label>
            <Tool label="Clear highlight" onClick={() => editor.chain().focus().unsetHighlight().run()}><Eraser size={16} /></Tool>
            <select className="h-8 rounded-md bg-transparent text-[13px]" aria-label="Character spacing" defaultValue="" onChange={(event) => {
              const value = event.target.value
              if (!value) editor.chain().focus().unsetCharacterSpacing().run()
              else editor.chain().focus().setCharacterSpacing(value).run()
            }}>
              <option value="">Spacing</option>
              <option value="0.25pt">Tight</option>
              <option value="0.5pt">Open</option>
              <option value="1pt">Wide</option>
            </select>
          </Group>
          <Group>
            <Tool label="Align left" active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()}><AlignLeft size={16} /></Tool>
            <Tool label="Align centre" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()}><AlignCenter size={16} /></Tool>
            <Tool label="Align right" active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()}><AlignRight size={16} /></Tool>
            <Tool label="Justify" active={editor.isActive({ textAlign: 'justify' })} onClick={() => editor.chain().focus().setTextAlign('justify').run()}><AlignJustify size={16} /></Tool>
            <select className="h-8 rounded-md bg-transparent text-[13px]" defaultValue="1.15" aria-label="Line spacing" onChange={(event) => {
              const lineSpacing = event.target.value
              editor.chain().focus().updateAttributes('paragraph', { lineSpacing }).updateAttributes('heading', { lineSpacing }).run()
            }}>
              <option value="1">1.0</option>
              <option value="1.15">1.15</option>
              <option value="1.5">1.5</option>
              <option value="2">2.0</option>
            </select>
            <select className="h-8 rounded-md bg-transparent text-[13px]" aria-label="Space before" defaultValue="" onChange={(event) => setBlockSpace(editor, 'spaceBefore', event.target.value)}>
              <option value="">Before</option>
              <option value="0">0 pt</option>
              <option value="6">6 pt</option>
              <option value="12">12 pt</option>
              <option value="18">18 pt</option>
            </select>
            <select className="h-8 rounded-md bg-transparent text-[13px]" aria-label="Space after" defaultValue="" onChange={(event) => setBlockSpace(editor, 'spaceAfter', event.target.value)}>
              <option value="">After</option>
              <option value="0">0 pt</option>
              <option value="6">6 pt</option>
              <option value="12">12 pt</option>
              <option value="18">18 pt</option>
            </select>
            <select className="h-8 rounded-md bg-transparent text-[13px]" aria-label="First line indent" defaultValue="" onChange={(event) => {
              const firstLine = event.target.value === '' ? null : Number(event.target.value)
              editor.chain().focus().updateAttributes('paragraph', { firstLine }).updateAttributes('heading', { firstLine }).run()
            }}>
              <option value="">First line</option>
              <option value="0">None</option>
              <option value="0.25">0.25 in</option>
              <option value="0.5">0.5 in</option>
            </select>
          </Group>
          <Group>
            <Tool label="Bulleted list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}><List size={16} /></Tool>
            <Tool label="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered size={16} /></Tool>
            <Tool label="Decrease indent" onClick={() => editor.chain().focus().liftListItem('listItem').run() || editor.chain().focus().updateAttributes('paragraph', { indentLeft: Math.max(0, Number(editor.getAttributes('paragraph').indentLeft ?? 0) - 0.25) }).run()}><IndentDecrease size={16} /></Tool>
            <Tool label="Increase indent" onClick={() => editor.chain().focus().sinkListItem('listItem').run() || editor.chain().focus().updateAttributes('paragraph', { indentLeft: Number(editor.getAttributes('paragraph').indentLeft ?? 0) + 0.25 }).run()}><IndentIncrease size={16} /></Tool>
          </Group>
          <Group>
            <Tool label="Insert table" onClick={() => {
              let guard = 0
              while (editor.isActive('listItem') && guard < 6) {
                if (!editor.chain().focus().liftListItem('listItem').run()) break
                guard += 1
              }
              editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
            }}><Table2 size={16} /></Tool>
            {editor.isActive('table') ? (
              <>
                <Tool label="Add row" onClick={() => editor.chain().focus().addRowAfter().run()}><Rows3 size={16} /></Tool>
                <Tool label="Add column" onClick={() => editor.chain().focus().addColumnAfter().run()}><Columns3 size={16} /></Tool>
                <Tool label="Delete row" onClick={() => editor.chain().focus().deleteRow().run()}><Minus size={16} /></Tool>
                <Tool label="Delete column" onClick={() => editor.chain().focus().deleteColumn().run()}><Minus size={16} className="rotate-90" /></Tool>
                <Tool label="Delete table" onClick={() => editor.chain().focus().deleteTable().run()}><Trash2 size={16} /></Tool>
                <Tool label="Merge cells" onClick={() => editor.chain().focus().mergeCells().run()}><SquareSplitHorizontal size={16} /></Tool>
                <Tool label="Split cell" onClick={() => editor.chain().focus().splitCell().run()}><Plus size={16} /></Tool>
                <label className="flex h-8 items-center gap-1 px-1 text-muted" title="Cell colour">
                  <Pilcrow size={16} />
                  <input type="color" className="h-5 w-5 cursor-pointer bg-transparent" aria-label="Cell colour" defaultValue="#f8f9fa" onChange={(event) => editor.chain().focus().setCellAttribute('backgroundColor', event.target.value).run()} />
                </label>
              </>
            ) : null}
          </Group>
          <Group>
          <label className="flex h-8 cursor-pointer items-center rounded-md px-1.5 hover:bg-black/5" title="Image">
            <ImagePlus size={16} />
            <input type="file" accept="image/png,image/jpeg" className="hidden" aria-label="Insert image" onChange={(event) => {
              const file = event.target.files?.[0]
              if (!file) return
              if (file.size > 2_000_000) {
                setReport(['Images larger than 2 MB are not inserted.'])
                return
              }
              const reader = new FileReader()
              reader.onload = () => {
                const alt = window.prompt('Alternative text', file.name) ?? ''
                editor.chain().focus().insertContent({ type: 'figure', attrs: { id: createId('img'), src: String(reader.result), alt, width: 420, layout: 'topAndBottom', caption: '' } }).run()
              }
              reader.readAsDataURL(file)
            }} />
          </label>
          <Tool label="Link" onClick={() => {
            const href = window.prompt('Link address', String(editor.getAttributes('link').href || 'https://'))
            if (!href) return
            editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
          }}><Link2 size={16} /></Tool>
          <Tool label="Remove link" onClick={() => editor.chain().focus().unsetLink().run()}><Unlink size={16} /></Tool>
          <Tool label="Insert date" onClick={() => editor.chain().focus().insertContent(new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })).run()}><Calendar size={16} /></Tool>
          <Tool label="Page break" onClick={() => editor.chain().focus().insertContent({ type: 'pageBreak', attrs: { id: createId('pb') } }).run()}><SeparatorHorizontal size={16} /></Tool>
          <Tool label="Section break" onClick={() => editor.chain().focus().insertContent({ type: 'sectionBreak', attrs: { id: createId('sb') } }).run()}><SeparatorHorizontal size={16} /></Tool>
          <Tool label="Comment" onClick={() => {
            const { from, to } = editor.state.selection
            if (from === to) return
            const body = window.prompt('Comment')
            if (!body) return
            const threadId = createId('c')
            editor.chain().focus().setMark('comment', { threadId }).run()
            const message = { id: createId('m'), author, createdAt: new Date().toISOString(), body }
            const next = documentRef.current
            if (!next) return
            const updated = {
              ...next,
              comments: next.comments.map((thread) => (thread.id === threadId ? { ...thread, comments: [message] } : thread)),
            }
            documentRef.current = updated
            setDocument(updated)
          }}><MessageSquarePlus size={16} /></Tool>
          <Tool label="Page setup" onClick={() => setSetup(true)}><SlidersHorizontal size={16} /></Tool>
          <Tool label="Clear formatting" onClick={() => editor.chain().focus().unsetAllMarks().setParagraph().updateAttributes('paragraph', { styleId: 'normal', lineSpacing: null, spaceBefore: null, spaceAfter: null, indentLeft: null, firstLine: null, textAlign: null }).run()}><Eraser size={16} /></Tool>
          </Group>
          <Group>
          <Tool label="Undo" onClick={() => editor.chain().focus().undo().run()}><Undo2 size={16} /></Tool>
          <Tool label="Redo" onClick={() => editor.chain().focus().redo().run()}><Redo2 size={16} /></Tool>
          <label className="flex h-8 items-center gap-1 rounded-md bg-black/5 px-2">
            <Search size={14} className="text-muted" />
            <input value={find} onChange={(event) => setFind(event.target.value)} placeholder="Find" aria-label="Find" className="w-24 bg-transparent text-[13px] outline-none" />
          </label>
          <Tool label="Find next" onClick={() => findNext(editor, find)}><Search size={16} /></Tool>
          <input value={replace} onChange={(event) => setReplace(event.target.value)} placeholder="Replace" aria-label="Replace" className="h-8 w-24 rounded-md bg-black/5 px-2 text-[13px] outline-none" />
          <Tool label="Replace all" onClick={() => {
            const matches = [...findInDocument(document, find)].reverse()
            if (!find || matches.length === 0) return
            let next = document
            for (const match of matches) next = applyOperations(next, [{ type: 'replace-text', blockId: match.blockId, from: match.from, to: match.to, text: replace }]).document
            documentRef.current = next
            setDocument(next)
            editor.commands.setContent(documentToContent(next))
          }}>All</Tool>
          </Group>
        </div>
      ) : null}
      {report ? (
        <div className="flex items-start justify-between gap-3 bg-accent-soft px-4 py-2 text-[12px]">
          <ul>{report.map((item) => <li key={item}>{item}</li>)}</ul>
          <button onClick={() => setReport(null)}>Dismiss</button>
        </div>
      ) : null}
      <div className="flex min-h-0 flex-1">
        {!distractionFree ? (
          <aside className="hidden w-52 shrink-0 overflow-auto border-r border-line px-3 py-3 min-[1400px]:block">
            <div className="mb-2 text-[11px] uppercase tracking-wide text-muted">Contents</div>
            {headings.length === 0 ? <p className="text-[12px] text-muted">Headings you add appear here.</p> : null}
            {headings.map((heading) => (
              <button key={heading.id} className="block w-full truncate py-1 text-left text-[13px] hover:text-accent" style={{ paddingLeft: heading.level * 8 }} onClick={() => focusBlock(editor, heading.id)}>
                {heading.text || 'Untitled'}
              </button>
            ))}
            <div className="mb-2 mt-6 text-[11px] uppercase tracking-wide text-muted">Comments</div>
            {document.comments.filter((thread) => !thread.resolved).map((thread) => (
              <div key={thread.id} className="mb-3 text-[12px]">
                <div className="text-muted">“{thread.quote}”</div>
                {thread.comments.map((comment) => <p key={comment.id} className="mt-1">{comment.body}</p>)}
                <button className="mt-1 text-accent" onClick={() => {
                  const body = window.prompt('Reply')
                  if (!body) return
                  const next = { ...document, comments: document.comments.map((item) => item.id === thread.id ? { ...item, comments: [...item.comments, { id: createId('m'), author, createdAt: new Date().toISOString(), body }] } : item) }
                  documentRef.current = next
                  setDocument(next)
                }}>Reply</button>
                <button className="ml-2 text-muted" onClick={() => {
                  const next = { ...document, comments: document.comments.map((item) => item.id === thread.id ? { ...item, resolved: true } : item) }
                  documentRef.current = next
                  setDocument(next)
                }}>Resolve</button>
              </div>
            ))}
            <button className="mt-4 text-[12px] text-accent" onClick={() => void listVersions(document.id).then(setVersions)}>Version history</button>
          </aside>
        ) : null}
        <div className="min-w-0 flex-1 overflow-auto px-6 py-8" onClick={() => editor.commands.focus()}>
          <div className="mx-auto" style={{ width: geometry.width * zoom }}>
            <Ruler width={geometry.width} left={geometry.marginLeft} right={geometry.marginRight} zoom={zoom} onChange={(side, value) => updateMargin(document, documentRef, setDocument, side, value)} />
            <div
              className="bg-paper shadow-[0_1px_1px_rgba(28,28,26,0.04),0_16px_40px_rgba(28,28,26,0.08)]"
              style={{ zoom, padding: `${geometry.marginTop}px ${geometry.marginRight}px ${geometry.marginBottom}px ${geometry.marginLeft}px`, ['--page-pad-x' as string]: `${geometry.marginLeft}px` }}
            >
              <EditorContent editor={editor} />
            </div>
          </div>
        </div>
        {assistant && !distractionFree ? <Assistant document={document} onApply={(next) => { documentRef.current = next; rememberDocument(next); setDocument(next); editor.commands.setContent(documentToContent(next), { emitUpdate: false }) }} /> : null}
      </div>
      <footer className="flex h-9 items-center justify-between border-t border-line bg-sidebar px-3 text-[13px] text-muted">
        <span>
          {pages} {pages === 1 ? 'page' : 'pages'} · {stats.words} words · {stats.characters} characters
          {selectedWords > 0 ? ` · ${selectedWords} selected` : ''}
        </span>
        <span className="flex items-center gap-1">
          <button aria-label="Zoom out" className="rounded-md p-1 hover:bg-black/5" onClick={() => patch({ zoom: Math.max(0.7, Math.round((zoom - 0.1) * 10) / 10) })}><ZoomOut size={16} /></button>
          <span className="w-12 text-center">{Math.round(zoom * 100)}%</span>
          <button aria-label="Zoom in" className="rounded-md p-1 hover:bg-black/5" onClick={() => patch({ zoom: Math.min(1.6, Math.round((zoom + 0.1) * 10) / 10) })}><ZoomIn size={16} /></button>
        </span>
      </footer>
      {preview ? <Preview document={document} onClose={() => patch({ preview: false })} /> : null}
      {setup ? <PageSetup document={document} onClose={() => setSetup(false)} onApply={(next) => { documentRef.current = next; setDocument(next) }} /> : null}
      {versions ? (
        <div className="absolute right-4 top-16 z-20 w-72 rounded-lg bg-sidebar p-3 shadow-xl">
          <div className="mb-2 flex justify-between text-[13px] font-medium">Versions <button onClick={() => setVersions(null)}>Close</button></div>
          {versions.length === 0 ? <p className="text-[12px] text-muted">Snapshots appear as you write, and when you press ⌘S.</p> : null}
          {versions.map((version) => (
            <button key={version.id} className="block w-full py-1 text-left text-[12px] hover:text-accent" onClick={() => {
              documentRef.current = version.document
              setDocument(version.document)
              editor.commands.setContent(documentToContent(version.document))
              setVersions(null)
            }}>{version.label} · {new Date(version.createdAt).toLocaleString()}</button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

const STYLES = [
  ['normal', 'Body'],
  ['title', 'Title'],
  ['subtitle', 'Subtitle'],
  ['heading1', 'Heading 1'],
  ['heading2', 'Heading 2'],
  ['heading3', 'Heading 3'],
  ['heading4', 'Heading 4'],
  ['heading5', 'Heading 5'],
  ['heading6', 'Heading 6'],
] as const

function Group({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-0.5 border-r border-line pr-1.5">{children}</div>
}

function Tool({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} className={`flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-[13px] hover:bg-black/6 ${active ? 'bg-accent-soft text-accent' : ''}`} onMouseDown={(event) => event.preventDefault()} onClick={onClick}>
      {children}
    </button>
  )
}

function setBlockSpace(editor: Editor, key: 'spaceBefore' | 'spaceAfter', value: string) {
  const next = value === '' ? null : Number(value)
  editor.chain().focus().updateAttributes('paragraph', { [key]: next }).updateAttributes('heading', { [key]: next }).run()
}

function transformSelection(editor: Editor, mode: 'lower' | 'upper' | 'title') {
  const { from, to } = editor.state.selection
  if (from === to) return
  const text = editor.state.doc.textBetween(from, to, '\n')
  const next = mode === 'upper' ? text.toUpperCase() : mode === 'lower' ? text.toLowerCase() : text.toLowerCase().replace(/\b\p{L}/gu, (letter) => letter.toUpperCase())
  editor.chain().focus().command(({ tr }) => {
    tr.insertText(next, from, to)
    return true
  }).run()
}

function findNext(editor: Editor, query: string) {
  if (!query) return
  const needle = query.toLowerCase()
  const start = editor.state.selection.to
  const hit = locate(editor, needle, start) ?? locate(editor, needle, 0)
  if (!hit) return
  editor.chain().focus().setTextSelection(hit).scrollIntoView().run()
}

function locate(editor: Editor, needle: string, start: number): { from: number; to: number } | null {
  let found: { from: number; to: number } | null = null
  editor.state.doc.descendants((node, pos) => {
    if (found || !node.isText || !node.text) return
    const index = node.text.toLowerCase().indexOf(needle)
    if (index < 0) return
    const from = pos + index
    if (from < start) return
    found = { from, to: from + needle.length }
  })
  return found
}

function Ruler({ width, left, right, zoom, onChange }: { width: number; left: number; right: number; zoom: number; onChange: (side: 'left' | 'right', inchesValue: number) => void }) {
  const ticks = []
  for (let inch = 0; inch <= width / 96; inch += 0.5) ticks.push(inch)
  return (
    <div className="relative mb-2 h-6 text-[10px] text-muted" style={{ width: width * zoom }}>
      <div className="absolute inset-x-0 top-3 h-px bg-line" />
      {ticks.map((inch) => (
        <span key={inch} className="absolute top-0" style={{ left: inch * 96 * zoom }}>{Number.isInteger(inch) ? inch : ''}</span>
      ))}
      <Handle left={left * zoom} label="Left margin" onDrag={(px) => onChange('left', Math.max(0.4, px / zoom / 96))} />
      <Handle left={(width - right) * zoom} label="Right margin" onDrag={(px) => onChange('right', Math.max(0.4, (width - px / zoom) / 96))} />
    </div>
  )
}

function Handle({ left, label, onDrag }: { left: number; label: string; onDrag: (px: number) => void }) {
  return (
    <button
      aria-label={label}
      className="absolute top-2 h-3 w-3 -translate-x-1/2 rounded-sm bg-accent"
      style={{ left }}
      onPointerDown={(event) => {
        const parent = event.currentTarget.parentElement
        if (!parent) return
        const move = (next: PointerEvent) => onDrag(next.clientX - parent.getBoundingClientRect().left)
        const up = () => {
          window.removeEventListener('pointermove', move)
          window.removeEventListener('pointerup', up)
        }
        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', up)
      }}
    />
  )
}

function updateMargin(document: WordoraDocument, ref: MutableRefObject<WordoraDocument | null>, setDocument: (document: WordoraDocument) => void, side: 'left' | 'right', value: number) {
  const section = document.sections[0]
  if (!section) return
  const next: WordoraDocument = {
    ...document,
    sections: document.sections.map((item, index) => index === 0 ? { ...item, properties: { ...item.properties, margins: { ...item.properties.margins, [side]: inches(Math.round(value * 20) / 20) } } } : item),
  }
  ref.current = next
  setDocument(next)
}

function focusBlock(editor: NonNullable<ReturnType<typeof useEditor>>, id: string) {
  let position: number | null = null
  editor.state.doc.descendants((node, pos) => {
    if (node.attrs?.id === id) position = pos
  })
  if (position != null) editor.chain().focus().setTextSelection(position + 1).scrollIntoView().run()
}

function PageSetup({ document, onClose, onApply }: { document: WordoraDocument; onClose: () => void; onApply: (document: WordoraDocument) => void }) {
  const section = document.sections[0]!
  const [paper, setPaper] = useState(section.properties.page.paper)
  const [orientation, setOrientation] = useState(section.properties.page.orientation)
  const [columns, setColumns] = useState(section.properties.columns.count)
  const [numbers, setNumbers] = useState(section.properties.pageNumbers.enabled)
  const [header, setHeader] = useState(section.header.blocks[0]?.type === 'paragraph' ? section.header.blocks[0].inlines.map((inline) => (inline.type === 'text' ? inline.text : '')).join('') : '')
  const [footer, setFooter] = useState(section.footer.blocks[0]?.type === 'paragraph' ? section.footer.blocks[0].inlines.map((inline) => (inline.type === 'text' ? inline.text : '')).join('') : '')
  const [watermark, setWatermark] = useState(section.properties.watermark?.text ?? '')
  const [border, setBorder] = useState(section.properties.pageBorder)
  const [first, setFirst] = useState(section.properties.differentFirstPage)
  return (
    <div className="fixed inset-0 z-40 bg-[#1c1c1a]/30" onMouseDown={onClose}>
      <form
        className="mx-auto mt-[10vh] w-[min(420px,calc(100vw-2rem))] rounded-xl bg-sidebar p-5"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault()
          const size = paper === 'custom' ? section.properties.page : paperSize(paper)
          const next: WordoraDocument = {
            ...document,
            sections: [{
              ...section,
              properties: {
                ...section.properties,
                page: { paper, width: size.width, height: size.height, orientation },
                columns: { ...section.properties.columns, count: columns },
                pageNumbers: { ...section.properties.pageNumbers, enabled: numbers },
                pageBorder: border,
                differentFirstPage: first,
                watermark: watermark ? { text: watermark } : undefined,
              },
              header: { ...section.header, blocks: [{ type: 'paragraph', id: section.header.blocks[0]?.id ?? createId('p'), properties: { styleId: 'normal' }, inlines: header ? [{ type: 'text', id: createId('run'), text: header, properties: {} }] : [] }] },
              footer: { ...section.footer, blocks: [{ type: 'paragraph', id: section.footer.blocks[0]?.id ?? createId('p'), properties: { styleId: 'normal' }, inlines: footer ? [{ type: 'text', id: createId('run'), text: footer, properties: {} }] : [] }] },
            }],
          }
          onApply(next)
          onClose()
        }}
      >
        <h2 className="text-[15px] font-semibold">Page setup</h2>
        <label className="mt-3 block text-[12px] text-muted">Paper<select className="field mt-1 h-8 w-full rounded-md border border-line px-2" value={paper} onChange={(event) => setPaper(event.target.value as typeof paper)}><option value="a4">A4</option><option value="letter">Letter</option><option value="legal">Legal</option></select></label>
        <label className="mt-3 block text-[12px] text-muted">Orientation<select className="field mt-1 h-8 w-full rounded-md border border-line px-2" value={orientation} onChange={(event) => setOrientation(event.target.value as typeof orientation)}><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>
        <label className="mt-3 block text-[12px] text-muted">Columns<input type="number" min={1} max={3} className="field mt-1 h-8 w-full rounded-md border border-line px-2" value={columns} onChange={(event) => setColumns(Number(event.target.value))} /></label>
        <label className="mt-3 flex items-center gap-2 text-[13px]"><input type="checkbox" checked={numbers} onChange={(event) => setNumbers(event.target.checked)} /> Page numbers</label>
        <label className="mt-3 flex items-center gap-2 text-[13px]"><input type="checkbox" checked={first} onChange={(event) => setFirst(event.target.checked)} /> Different first page</label>
        <label className="mt-3 flex items-center gap-2 text-[13px]"><input type="checkbox" checked={border} onChange={(event) => setBorder(event.target.checked)} /> Page border</label>
        <label className="mt-3 block text-[12px] text-muted">Header<input className="field mt-1 h-8 w-full rounded-md border border-line px-2" value={header} onChange={(event) => setHeader(event.target.value)} /></label>
        <label className="mt-3 block text-[12px] text-muted">Footer<input className="field mt-1 h-8 w-full rounded-md border border-line px-2" value={footer} onChange={(event) => setFooter(event.target.value)} /></label>
        <label className="mt-3 block text-[12px] text-muted">Watermark<input className="field mt-1 h-8 w-full rounded-md border border-line px-2" value={watermark} onChange={(event) => setWatermark(event.target.value)} /></label>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="h-8 rounded-md px-2 text-[13px]" onClick={onClose}>Cancel</button>
          <button className="btn-primary h-8 rounded-md px-3 text-[13px]">Apply</button>
        </div>
      </form>
    </div>
  )
}

function Assistant({ document, onApply }: { document: WordoraDocument; onApply: (document: WordoraDocument) => void }) {
  const [agentId, setAgentId] = useState(() => runtime.listAgents()[0]?.manifest.id ?? 'wordora.word-count')
  const [prompt, setPrompt] = useState('')
  const [message, setMessage] = useState('Choose an agent. Suggestions wait for you to accept them.')
  const [proposalId, setProposalId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const agents = runtime.listAgents()
  const agent = agents.find((item) => item.manifest.id === agentId) ?? agents[0]!
  const run = async () => {
    setBusy(true)
    try {
      const missing = agent.manifest.permissions.filter((permission) => !permissions.has(agent.manifest.id, document.id, permission))
      if (missing.length > 0) {
        const allowed = window.confirm(`${agent.manifest.name} is asking to ${missing.join(', ')}. Allow this for the current document?`)
        if (!allowed) {
          setMessage('Nothing was shared with the agent.')
          return
        }
        permissions.grant(agent.manifest.id, document.id, missing)
      }
      const selection = window.getSelection()?.toString() ?? ''
      const outcome = await runtime.run({
        agentId: agent.manifest.id,
        document,
        prompt,
        selection: selection ? { text: selection, anchorBlockId: null, ranges: [] } : null,
      })
      setMessage(outcome.message)
      setProposalId(outcome.proposal && outcome.proposal.operations.length > 0 ? outcome.proposal.id : null)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The agent stopped.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-line bg-sidebar">
      <div className="border-b border-line px-3 py-3">
        <div className="text-[13px] font-medium">Assistant</div>
        <p className="mt-1 text-[12px] leading-5 text-muted">Agents propose changes. The document stays as it is until you accept.</p>
      </div>
      <div className="flex-1 overflow-auto px-3 py-3">
        <select className="field h-8 w-full rounded-md border border-line px-2 text-[13px]" value={agentId} onChange={(event) => setAgentId(event.target.value)}>
          {agents.map((item) => <option key={item.manifest.id} value={item.manifest.id}>{item.manifest.name}</option>)}
        </select>
        <p className="mt-2 text-[12px] leading-5 text-muted">{agent.manifest.description}</p>
        <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Optional note to the agent" className="field mt-3 h-20 w-full resize-none rounded-md border border-line p-2 text-[13px] outline-none" />
        <button className="btn-primary mt-2 h-8 rounded-md px-3 text-[13px] disabled:opacity-50" disabled={busy} onClick={() => void run()}>{busy ? 'Working' : 'Run'}</button>
        <p className="mt-3 text-[13px] leading-5">{message}</p>
        {proposalId ? (
          <div className="mt-3 flex gap-2">
            <button className="btn-primary h-8 rounded-md px-3 text-[13px]" onClick={() => { const result = runtime.accept(proposalId, document); setProposalId(null); onApply(result.document); setMessage(result.warnings[0] ?? 'Applied. You can undo this agent change from the activity below if needed.') }}>Accept</button>
            <button className="h-8 rounded-md px-3 text-[13px]" onClick={() => { runtime.reject(proposalId); setProposalId(null); setMessage('Rejected. The document was not changed.') }}>Reject</button>
          </div>
        ) : null}
        <button className="mt-4 text-[12px] text-accent" onClick={() => { const restored = runtime.undoAgentChange(document.id); if (restored) onApply(restored) }}>Undo last accepted agent change</button>
        <div className="mt-4 text-[11px] uppercase tracking-wide text-muted">Activity</div>
        <ul className="mt-1 space-y-1 text-[12px] text-muted">
          {runtime.audit.slice(-6).reverse().map((event) => <li key={event.id}>{event.action}: {event.detail}</li>)}
        </ul>
      </div>
    </aside>
  )
}
