export function recommendDownload(userAgent: string, platform: string): string {
  const agent = `${userAgent} ${platform}`
  if (/Windows|Win32|Win64/i.test(agent)) return '/download/windows'
  if (/Macintosh|MacIntel|Mac OS/i.test(agent)) {
    return /Intel/i.test(userAgent) ? '/download/macos-intel' : '/download/macos-apple-silicon'
  }
  if (/Linux/i.test(agent) && !/Android/i.test(agent)) return '/download/linux-appimage'
  return '/download'
}
