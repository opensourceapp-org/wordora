import { AgentRuntime, builtinAgents } from '@wordora/agent-runtime'
import { PermissionRegistry } from '@wordora/permissions'
import { QueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { create } from 'zustand'

export const permissions = new PermissionRegistry()
export const runtime = new AgentRuntime(permissions, [...builtinAgents])
export const queryClient = new QueryClient()

export type ThemeName = 'light' | 'dark' | 'system'

interface UiState {
  theme: ThemeName
  sidebar: boolean
  distractionFree: boolean
  assistant: boolean
  palette: boolean
  preview: boolean
  zoom: number
  author: string
  patch: (value: Partial<Omit<UiState, 'patch'>>) => void
}

function storedUi(): Partial<UiState> {
  try {
    return JSON.parse(localStorage.getItem('wordora-ui') ?? '{}') as Partial<UiState>
  } catch {
    return {}
  }
}

export const useUi = create<UiState>((set, get) => ({
  theme: 'system',
  sidebar: true,
  distractionFree: false,
  assistant: true,
  palette: false,
  preview: false,
  zoom: 1,
  author: 'Local author',
  ...storedUi(),
  patch(value) {
    set(value)
    const next = get()
    localStorage.setItem(
      'wordora-ui',
      JSON.stringify({
        theme: next.theme,
        sidebar: next.sidebar,
        assistant: next.assistant,
        zoom: next.zoom,
        author: next.author,
      }),
    )
    applyTheme(next.theme)
  },
}))

export function applyTheme(theme: ThemeName) {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}

export function usePath() {
  const [path, setPath] = useState(() => window.location.pathname)
  useEffect(() => {
    const sync = () => setPath(window.location.pathname)
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])
  return path
}

export function navigate(to: string) {
  if (window.location.pathname === to) return
  window.history.pushState({}, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function downloadFile(filename: string, mime: string, data: Uint8Array | string) {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const blob = new Blob([copy], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}
