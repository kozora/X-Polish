import { getPreset } from '../shared/presets'
import { HANDLE_RE } from '../shared/storage'
import type { XPIdentity, XPSettings } from '../shared/types'

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function stripUnread(t: string): string {
  return t.replace(/^\(\d+\+?\)\s*/, '')
}

export function scrubIdentity(t: string, id: XPIdentity | null): string {
  if (!id) return t
  let out = t

  if (HANDLE_RE.test(id.handle)) {
    const handleRe = new RegExp(`(?<![A-Za-z0-9_])@${escapeRegExp(id.handle)}\\b`, 'gi')
    out = out.replace(handleRe, '@***')
  }

  if (id.displayName.length >= 2) {
    const nameRe = new RegExp(escapeRegExp(id.displayName), 'g')
    out = out.replace(nameRe, '***')
  }

  return out
}

export function computeTitle(
  original: string,
  s: XPSettings,
  id: XPIdentity | null,
  boss: boolean,
): string | null {
  if (!s.enabled) return null

  const presetTitle = getPreset(s.disguise.presetId).title
  if (boss) return presetTitle

  const scrub = (t: string): string =>
    s.account.enabled && s.account.scrubTitle ? scrubIdentity(t, id) : t

  switch (s.title.mode) {
    case 'off': {
      const scrubbed = scrub(original)
      return scrubbed === original ? null : scrubbed
    }
    case 'stripUnread':
      return scrub(stripUnread(original))
    case 'preset':
      return presetTitle
    case 'custom':
      return s.title.custom.trim() || presetTitle
  }
}
