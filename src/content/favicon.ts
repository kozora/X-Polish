import { presetIconUrl } from '../shared/presets'
import type { XPAssets, XPSettings } from '../shared/types'

export interface FaviconDesired {
  href: string | null
  noBadge: boolean
}

export function stripFaviconBadge(href: string): string {
  return href.replace(/-pip(?=\.[^/]*$)/, '')
}

export function computeFavicon(s: XPSettings, a: XPAssets, boss: boolean): FaviconDesired {
  if (!s.enabled) return { href: null, noBadge: false }

  const presetUrl = presetIconUrl(s.disguise.presetId)
  if (boss) return { href: presetUrl, noBadge: false }

  switch (s.favicon.mode) {
    case 'off':
      return { href: null, noBadge: false }
    case 'noBadge':
      return { href: null, noBadge: true }
    case 'preset':
      return { href: presetUrl, noBadge: false }
    case 'custom':
      return { href: a.faviconDataUrl ?? presetUrl, noBadge: false }
  }
}
