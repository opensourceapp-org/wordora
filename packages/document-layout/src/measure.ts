export interface FontPaint {
  family: string
  sizePx: number
  weight: number
  italic: boolean
  letterSpacingPx: number
  color: string
  underline: boolean
  strike: boolean
  highlight?: string
}

export interface Measurer {
  measure(text: string, font: FontPaint): number
}

export function createFixedMeasurer(pxPerChar: number): Measurer {
  return {
    measure(text) {
      return [...text].length * pxPerChar
    },
  }
}

const ADVANCE: Record<string, number> = {
  ' ': 0.33,
  i: 0.28,
  l: 0.28,
  I: 0.32,
  j: 0.3,
  t: 0.36,
  f: 0.36,
  r: 0.38,
  m: 0.9,
  w: 0.84,
  M: 0.92,
  W: 0.98,
}

export function createApproximateMeasurer(): Measurer {
  return {
    measure(text, font) {
      let em = 0
      for (const ch of text) em += ADVANCE[ch] ?? (ch === ' ' ? 0.33 : 0.52)
      const weight = font.weight >= 600 ? 1.05 : 1
      return em * font.sizePx * weight + [...text].length * font.letterSpacingPx
    },
  }
}

export function createCanvasMeasurer(): Measurer | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) return null
  return {
    measure(text, font) {
      context.font = `${font.italic ? 'italic ' : ''}${font.weight} ${font.sizePx}px ${cssFamily(font.family)}`
      return context.measureText(text).width + [...text].length * font.letterSpacingPx
    },
  }
}

const SERIF = new Set([
  'georgia',
  'times new roman',
  'palatino linotype',
  'palatino',
  'cormorant garamond',
  'crimson pro',
  'eb garamond',
  'fraunces',
  'ibm plex serif',
  'libre baskerville',
  'literata',
  'lora',
  'merriweather',
  'newsreader',
  'noto serif',
  'playfair display',
  'pt serif',
  'spectral',
])

const MONO = new Set([
  'courier new',
  'courier',
  'ibm plex mono',
  'inconsolata',
  'jetbrains mono',
  'roboto mono',
  'source code pro',
])

function cssFamily(family: string): string {
  const name = family.trim().replace(/^["']+|["']+$/g, '')
  const key = name.toLowerCase()
  const quoted = `"${name.replace(/"/g, '')}"`
  if (MONO.has(key) || key.includes('mono')) return `${quoted}, ui-monospace, monospace`
  if (SERIF.has(key)) return `${quoted}, Georgia, serif`
  return `${quoted}, Inter, sans-serif`
}

export interface ShapedLine {
  text: string
  width: number
  start: number
  end: number
}

export function shapeText(text: string, maxWidth: number, measure: (value: string) => number): ShapedLine[] {
  const limit = Math.max(1, maxWidth)
  if (text.length === 0) return [{ text: '', width: 0, start: 0, end: 0 }]
  const parts = text.split(/(\s+)/)
  const lines: ShapedLine[] = []
  let current = ''
  let currentWidth = 0
  let origin = 0
  let consumed = 0

  const commit = () => {
    const visible = current.replace(/\s+$/g, '')
    lines.push({
      text: visible,
      width: measure(visible),
      start: origin,
      end: origin + visible.length,
    })
    current = ''
    currentWidth = 0
  }

  for (const part of parts) {
    if (part.length === 0) continue
    const partWidth = measure(part)
    const whitespace = /^\s+$/.test(part)
    if (!whitespace && partWidth > limit) {
      if (current.trim().length > 0) commit()
      let chunk = ''
      for (const ch of part) {
        const next = chunk + ch
        if (chunk.length > 0 && measure(next) > limit) {
          lines.push({ text: chunk, width: measure(chunk), start: consumed, end: consumed + chunk.length })
          consumed += chunk.length
          origin = consumed
          chunk = ch
        } else {
          chunk = next
        }
      }
      current = chunk
      currentWidth = measure(chunk)
      consumed += part.length
      origin = consumed - chunk.length
      continue
    }
    if (currentWidth + partWidth > limit && current.trim().length > 0) {
      commit()
      if (whitespace) {
        consumed += part.length
        origin = consumed
        continue
      }
      origin = consumed
    }
    if (current.length === 0) origin = consumed
    current += part
    currentWidth += partWidth
    consumed += part.length
  }
  if (current.trim().length > 0 || lines.length === 0) commit()
  return lines
}
