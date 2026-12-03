import { DEFAULT_ASSETS, DEFAULT_SETTINGS } from './defaults'
import type {
  AccountHideMode,
  BossAction,
  DeepPartial,
  FaviconMode,
  LogoMode,
  PresetId,
  TitleMode,
  XPAssets,
  XPIdentity,
  XPSettings,
} from './types'

export const STORAGE_KEYS = {
  settings: 'xp:settings',
  assets: 'xp:assets',
  identity: 'xp:identity',
} as const

export const MAX_ASSET_DATAURL_LENGTH = 400_000 // 约等于 290KB 的二进制文件
export const ASSET_DATAURL_RE =
  /^data:image\/(png|jpeg|gif|webp|svg\+xml|x-icon|vnd\.microsoft\.icon)(;[^,]*)?,/i
export const HANDLE_RE = /^[A-Za-z0-9_]{1,15}$/

const REDIRECT_URL_RE = /^https?:\/\/\S+$/i
const PRESET_IDS: readonly PresetId[] = [
  'docs',
  'sheets',
  'mail',
  'calendar',
  'board',
  'wiki',
  'blank',
]
const ACCOUNT_HIDE_MODES: readonly AccountHideMode[] = ['blur', 'hidden']
const TITLE_MODES: readonly TitleMode[] = ['off', 'stripUnread', 'preset', 'custom']
const FAVICON_MODES: readonly FaviconMode[] = ['off', 'noBadge', 'preset', 'custom']
const LOGO_MODES: readonly LogoMode[] = ['off', 'hide', 'preset', 'custom']
const BOSS_ACTIONS: readonly BossAction[] = ['overlay', 'redirect']

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function asBool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback
}

function asEnum<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback
}

function clampBlurStrength(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
  const n = Math.round(v)
  if (n < 2) return 2
  if (n > 40) return 40
  return n
}

function clampIdleSeconds(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
  const n = Math.round(v)
  if (n <= 0) return 0
  if (n < 10) return 10
  if (n > 3600) return 3600
  return n
}

function sanitizeRedirectUrl(v: unknown, fallback: string): string {
  if (typeof v !== 'string') return fallback
  const trimmed = v.trim()
  return REDIRECT_URL_RE.test(trimmed) ? trimmed : fallback
}

function sanitizeCustomTitle(v: unknown, fallback: string): string {
  if (typeof v !== 'string') return fallback
  return v.trim().slice(0, 120)
}

export function mergeSettings(raw: unknown): XPSettings {
  const src = isRecord(raw) ? raw : {}
  const p = isRecord(src.privacy) ? src.privacy : {}
  const b = isRecord(src.bossKey) ? src.bossKey : {}
  const a = isRecord(src.account) ? src.account : {}
  const d = isRecord(src.disguise) ? src.disguise : {}
  const t = isRecord(src.title) ? src.title : {}
  const f = isRecord(src.favicon) ? src.favicon : {}
  const l = isRecord(src.logo) ? src.logo : {}

  const def = DEFAULT_SETTINGS

  return {
    schemaVersion: 1,
    enabled: asBool(src.enabled, def.enabled),
    privacy: {
      blurMedia: asBool(p.blurMedia, def.privacy.blurMedia),
      blurAvatars: asBool(p.blurAvatars, def.privacy.blurAvatars),
      blurText: asBool(p.blurText, def.privacy.blurText),
      blurStrength: clampBlurStrength(p.blurStrength, def.privacy.blurStrength),
      revealOnHover: asBool(p.revealOnHover, def.privacy.revealOnHover),
      maskOnBlur: asBool(p.maskOnBlur, def.privacy.maskOnBlur),
      idleMaskSeconds: clampIdleSeconds(p.idleMaskSeconds, def.privacy.idleMaskSeconds),
      requireClickToUnmask: asBool(p.requireClickToUnmask, def.privacy.requireClickToUnmask),
      stealthTheme: asBool(p.stealthTheme, def.privacy.stealthTheme),
      stealthHideSidebar: asBool(p.stealthHideSidebar, def.privacy.stealthHideSidebar),
      clearHistory: asBool(p.clearHistory, def.privacy.clearHistory),
    },
    bossKey: {
      action: asEnum(b.action, BOSS_ACTIONS, def.bossKey.action),
      redirectUrl: sanitizeRedirectUrl(b.redirectUrl, def.bossKey.redirectUrl),
      muteMedia: asBool(b.muteMedia, def.bossKey.muteMedia),
    },
    account: {
      enabled: asBool(a.enabled, def.account.enabled),
      mode: asEnum(a.mode, ACCOUNT_HIDE_MODES, def.account.mode),
      hideSwitcher: asBool(a.hideSwitcher, def.account.hideSwitcher),
      hideAvatar: asBool(a.hideAvatar, def.account.hideAvatar),
      hideIdentity: asBool(a.hideIdentity, def.account.hideIdentity),
      hideBadges: asBool(a.hideBadges, def.account.hideBadges),
      hideOwnProfileHeader: asBool(a.hideOwnProfileHeader, def.account.hideOwnProfileHeader),
      scrubTitle: asBool(a.scrubTitle, def.account.scrubTitle),
    },
    disguise: {
      presetId: asEnum(d.presetId, PRESET_IDS, def.disguise.presetId),
    },
    title: {
      mode: asEnum(t.mode, TITLE_MODES, def.title.mode),
      custom: sanitizeCustomTitle(t.custom, def.title.custom),
    },
    favicon: {
      mode: asEnum(f.mode, FAVICON_MODES, def.favicon.mode),
    },
    logo: {
      mode: asEnum(l.mode, LOGO_MODES, def.logo.mode),
    },
  }
}

export function isValidAssetDataUrl(s: unknown): s is string {
  return (
    typeof s === 'string' && s.length <= MAX_ASSET_DATAURL_LENGTH && ASSET_DATAURL_RE.test(s)
  )
}

export function sanitizeAssets(raw: unknown): XPAssets {
  const src = isRecord(raw) ? raw : {}
  return {
    faviconDataUrl: isValidAssetDataUrl(src.faviconDataUrl) ? src.faviconDataUrl : null,
    logoDataUrl: isValidAssetDataUrl(src.logoDataUrl) ? src.logoDataUrl : null,
  }
}

export function sanitizeIdentity(raw: unknown): XPIdentity | null {
  if (!isRecord(raw)) return null
  if (typeof raw.handle !== 'string' || !HANDLE_RE.test(raw.handle)) return null
  const displayName = typeof raw.displayName === 'string' ? raw.displayName.trim().slice(0, 50) : ''
  const detectedAt =
    typeof raw.detectedAt === 'number' && Number.isFinite(raw.detectedAt) ? raw.detectedAt : 0
  return {
    handle: raw.handle,
    displayName,
    detectedAt,
  }
}

export function getByPath(obj: object, path: string): unknown {
  const parts = path.split('.').filter(Boolean)
  let cur: unknown = obj
  for (const key of parts) {
    if (FORBIDDEN_KEYS.has(key) || !isRecord(cur)) return undefined
    cur = cur[key]
  }
  return cur
}

export function setByPath<T extends object>(obj: T, path: string, value: unknown): T {
  const clone = structuredClone(obj)
  const parts = path.split('.').filter(Boolean)
  if (parts.length === 0) return clone

  let cur: Record<string, unknown> = clone as Record<string, unknown>
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i]!
    if (FORBIDDEN_KEYS.has(key)) return clone
    const next = cur[key]
    if (!isRecord(next)) {
      const created: Record<string, unknown> = {}
      cur[key] = created
      cur = created
    } else {
      cur = next
    }
  }
  const lastKey = parts[parts.length - 1]!
  if (!FORBIDDEN_KEYS.has(lastKey)) {
    cur[lastKey] = value
  }
  return clone
}

function deepMergeRaw(base: Record<string, unknown>, patch: unknown): Record<string, unknown> {
  if (!isRecord(patch)) return base
  const out: Record<string, unknown> = { ...base }
  for (const [k, v] of Object.entries(patch)) {
    if (FORBIDDEN_KEYS.has(k) || v === undefined) continue
    const existing = out[k]
    if (isRecord(existing) && isRecord(v)) {
      out[k] = deepMergeRaw(existing, v)
    } else {
      out[k] = v
    }
  }
  return out
}

export async function loadSettings(): Promise<XPSettings> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.settings)
  return mergeSettings(res[STORAGE_KEYS.settings])
}

export async function saveSettings(patch: DeepPartial<XPSettings>): Promise<XPSettings> {
  const current = await loadSettings()
  const merged = mergeSettings(deepMergeRaw(current as unknown as Record<string, unknown>, patch))
  await chrome.storage.local.set({ [STORAGE_KEYS.settings]: merged })
  return merged
}

export async function replaceSettings(next: unknown): Promise<XPSettings> {
  const merged = mergeSettings(next)
  await chrome.storage.local.set({ [STORAGE_KEYS.settings]: merged })
  return merged
}

export async function loadAssets(): Promise<XPAssets> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.assets)
  return sanitizeAssets(res[STORAGE_KEYS.assets])
}

export async function saveAssets(patch: Partial<XPAssets>): Promise<XPAssets> {
  const current = await loadAssets()
  const next: XPAssets = { ...DEFAULT_ASSETS, ...current }

  if ('faviconDataUrl' in patch && patch.faviconDataUrl !== undefined) {
    if (patch.faviconDataUrl !== null && !isValidAssetDataUrl(patch.faviconDataUrl)) {
      throw new Error('invalid asset')
    }
    next.faviconDataUrl = patch.faviconDataUrl
  }
  if ('logoDataUrl' in patch && patch.logoDataUrl !== undefined) {
    if (patch.logoDataUrl !== null && !isValidAssetDataUrl(patch.logoDataUrl)) {
      throw new Error('invalid asset')
    }
    next.logoDataUrl = patch.logoDataUrl
  }

  await chrome.storage.local.set({ [STORAGE_KEYS.assets]: next })
  return next
}

export async function loadIdentity(): Promise<XPIdentity | null> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.identity)
  return sanitizeIdentity(res[STORAGE_KEYS.identity])
}

export async function saveIdentity(id: XPIdentity | null): Promise<void> {
  if (id === null) {
    await chrome.storage.local.remove(STORAGE_KEYS.identity)
    return
  }
  const clean = sanitizeIdentity(id)
  if (!clean) {
    await chrome.storage.local.remove(STORAGE_KEYS.identity)
    return
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.identity]: clean })
}

export interface StorageChangePayload {
  settings?: XPSettings
  assets?: XPAssets
  identity?: XPIdentity | null
}

export function onStorageChange(cb: (c: StorageChangePayload) => void): () => void {
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string,
  ): void => {
    if (areaName !== 'local') return
    const payload: StorageChangePayload = {}
    let hasChange = false

    if (STORAGE_KEYS.settings in changes) {
      payload.settings = mergeSettings(changes[STORAGE_KEYS.settings]?.newValue)
      hasChange = true
    }
    if (STORAGE_KEYS.assets in changes) {
      payload.assets = sanitizeAssets(changes[STORAGE_KEYS.assets]?.newValue)
      hasChange = true
    }
    if (STORAGE_KEYS.identity in changes) {
      payload.identity = sanitizeIdentity(changes[STORAGE_KEYS.identity]?.newValue)
      hasChange = true
    }

    if (hasChange) {
      cb(payload)
    }
  }

  chrome.storage.onChanged.addListener(listener)
  return () => {
    chrome.storage.onChanged.removeListener(listener)
  }
}
