import { describe, expect, it } from 'vitest'
import { recommendDownload } from './detect'

describe('download recommendation', () => {
  it('picks a desktop page from the browser identity', () => {
    expect(recommendDownload('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32')).toBe('/download/windows')
    expect(recommendDownload('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel')).toBe('/download/macos-intel')
    expect(recommendDownload('Mozilla/5.0 (Macintosh; Mac OS X 14_0)', 'MacIntel')).toBe('/download/macos-apple-silicon')
    expect(recommendDownload('Mozilla/5.0 (X11; Linux x86_64)', 'Linux x86_64')).toBe('/download/linux-appimage')
    expect(recommendDownload('Mozilla/5.0 (iPhone)', 'iPhone')).toBe('/download')
  })
})
