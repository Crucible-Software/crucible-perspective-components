import { useEffect, useState } from 'react'

export type ThemeMode = 'light' | 'dark'

function parseRgbLuminance(colorStr: string): number | null {
  const match = colorStr.match(/rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/)
  if (!match) return null
  const r = Number(match[1]) / 255
  const g = Number(match[2]) / 255
  const b = Number(match[3]) / 255
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function detectPerspectiveThemeMode(el?: HTMLElement | null): ThemeMode {
  if (typeof document === 'undefined') return 'light'
  const root = document.documentElement
  const attr = (
    root.getAttribute('data-theme') ||
    document.body?.getAttribute('data-theme') ||
    root.className ||
    ''
  ).toLowerCase()

  if (attr.includes('dark')) return 'dark'
  if (attr.includes('light')) return 'light'

  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const target = el || document.body || root
    const bg = window.getComputedStyle(target).backgroundColor
    const lum = parseRgbLuminance(bg)
    if (lum !== null && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
      return lum < 0.45 ? 'dark' : 'light'
    }
  }
  return 'light'
}

export function usePerspectiveThemeMode(
  requested: string | Record<string, unknown> | undefined,
  ref?: React.RefObject<HTMLElement | null>,
): ThemeMode | Record<string, unknown> {
  const [detected, setDetected] = useState<ThemeMode>(() => detectPerspectiveThemeMode(ref?.current))

  useEffect(() => {
    if (requested !== 'auto' && requested !== undefined) return
    const update = () => setDetected(detectPerspectiveThemeMode(ref?.current))
    update()
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'style'],
    })
    return () => observer.disconnect()
  }, [requested, ref])

  if (requested && typeof requested === 'object') return requested
  if (requested === 'dark' || requested === 'light') return requested
  return detected
}
