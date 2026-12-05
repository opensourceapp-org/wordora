import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'

export interface TypeOption {
  value: string
  label: string
  group?: string
  fontFamily: string
  fontSize?: number
  fontWeight?: number
  fontStyle?: 'normal' | 'italic'
  color?: string
}

export function TypeMenu({
  label,
  value,
  options,
  onChange,
  searchable = false,
  menuWidth = 280,
}: {
  label: string
  value: string
  options: TypeOption[]
  onChange: (value: string) => void
  searchable?: boolean
  menuWidth?: number
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [highlight, setHighlight] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const listId = useId()
  const current = options.find((option) => option.value === value) ?? options[0]
  const filtered = options.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()))
  const filteredRef = useRef(filtered)
  const highlightRef = useRef(highlight)
  filteredRef.current = filtered
  highlightRef.current = highlight

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      const items = filteredRef.current
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
        return
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        event.stopPropagation()
        setHighlight((index) => {
          if (items.length === 0) return 0
          const next = event.key === 'ArrowDown' ? index + 1 : index - 1
          return (next + items.length) % items.length
        })
      }
      if (event.key === 'Enter') {
        const item = items[Math.min(highlightRef.current, Math.max(0, items.length - 1))]
        if (!item) return
        event.preventDefault()
        event.stopPropagation()
        onChange(item.value)
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open, onChange])

  const groups: Array<{ label?: string; options: TypeOption[] }> = []
  for (const option of filtered) {
    const last = groups.at(-1)
    if (last && last.label === option.group) last.options.push(option)
    else groups.push({ label: option.group, options: [option] })
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        className="flex h-8 max-w-40 items-center gap-1 rounded-md px-2 text-[13px] hover:bg-black/5"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          setQuery('')
          setOpen((next) => !next)
        }}
      >
        <span
          className="truncate"
          style={{
            fontFamily: current?.fontFamily,
            fontWeight: current?.fontWeight ?? 400,
            fontStyle: current?.fontStyle ?? 'normal',
          }}
        >
          {current?.label ?? label}
        </span>
        <ChevronDown size={14} className="shrink-0 text-muted" />
      </button>
      {open ? (
        <div className="absolute left-0 top-9 z-30 rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-black/10" style={{ width: menuWidth }}>
          {searchable ? (
            <input
              autoFocus
              aria-label={`Find a ${label.toLowerCase()}`}
              className="mb-1 h-8 w-full rounded-lg border border-line px-2 text-[13px] outline-none"
              placeholder="Find a font"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onMouseDown={(event) => event.stopPropagation()}
            />
          ) : null}
          <div id={listId} role="listbox" aria-label={label} className="max-h-80 overflow-auto">
            {filtered.length === 0 ? <p className="px-2 py-3 text-[13px] text-muted">No matching font.</p> : null}
            {groups.map((group) => (
              <div key={group.label ?? 'items'}>
                {group.label ? <p className="px-2 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted">{group.label}</p> : null}
                {group.options.map((option) => {
                  const index = filtered.indexOf(option)
                  const selected = option.value === value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left ${selected ? 'bg-accent text-white' : 'hover:bg-accent-soft'} ${index === highlight && !selected ? 'bg-accent-soft' : ''}`}
                      onMouseEnter={() => setHighlight(index)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        onChange(option.value)
                        setOpen(false)
                      }}
                    >
                      <Check size={14} className={selected ? 'shrink-0' : 'shrink-0 opacity-0'} />
                      <span
                        className="min-w-0 flex-1 truncate leading-tight"
                        style={{
                          fontFamily: option.fontFamily,
                          fontSize: option.fontSize ?? 15,
                          fontWeight: option.fontWeight ?? 400,
                          fontStyle: option.fontStyle ?? 'normal',
                          color: selected ? '#ffffff' : option.color,
                        }}
                      >
                        {option.label}
                      </span>
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
