import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_ASSETS, DEFAULT_SETTINGS } from '../src/shared/defaults'
import {
  MAX_ASSET_DATAURL_LENGTH,
  getByPath,
  isValidAssetDataUrl,
  loadAssets,
  loadIdentity,
  loadSettings,
  mergeSettings,
  onStorageChange,
  replaceSettings,
  sanitizeAssets,
  sanitizeIdentity,
  saveAssets,
  saveIdentity,
  saveSettings,
  setByPath,
} from '../src/shared/storage'
import { installChromeMock, type ChromeMockHandle } from './helpers/chrome-mock'

describe('mergeSettings', () => {
  it('returns default settings for null, undefined, and garbage input', () => {
    expect(mergeSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(mergeSettings(undefined)).toEqual(DEFAULT_SETTINGS)
    expect(mergeSettings('garbage')).toEqual(DEFAULT_SETTINGS)
    expect(mergeSettings(12345)).toEqual(DEFAULT_SETTINGS)
    expect(mergeSettings([])).toEqual(DEFAULT_SETTINGS)
  })

  it('uses preset as default for title/favicon/logo modes', () => {
    const s = mergeSettings({})
    expect(s.disguise.presetId).toBe('docs')
    expect(s.title.mode).toBe('preset')
    expect(s.favicon.mode).toBe('preset')
    expect(s.logo.mode).toBe('preset')
  })

  it('drops unknown keys at root and nested levels', () => {
    const s = mergeSettings({
      extraRoot: 1,
      privacy: { blurMedia: false, extraPrivacy: 'x' },
      account: { unknownFlag: true },
    }) as unknown as Record<string, unknown>
    expect('extraRoot' in s).toBe(false)
    expect('extraPrivacy' in (s.privacy as Record<string, unknown>)).toBe(false)
    expect('unknownFlag' in (s.account as Record<string, unknown>)).toBe(false)
  })

  it('falls back to defaults on invalid enum values', () => {
    const s = mergeSettings({
      bossKey: { action: 'nuke' },
      account: { mode: 'invisible' },
      disguise: { presetId: 'twitter' },
      title: { mode: 'invalid' },
      favicon: { mode: 'invalid' },
      logo: { mode: 'invalid' },
    })
    expect(s.bossKey.action).toBe(DEFAULT_SETTINGS.bossKey.action)
    expect(s.account.mode).toBe(DEFAULT_SETTINGS.account.mode)
    expect(s.disguise.presetId).toBe(DEFAULT_SETTINGS.disguise.presetId)
    expect(s.title.mode).toBe(DEFAULT_SETTINGS.title.mode)
    expect(s.favicon.mode).toBe(DEFAULT_SETTINGS.favicon.mode)
    expect(s.logo.mode).toBe(DEFAULT_SETTINGS.logo.mode)
  })

  it('clamps blurStrength properly', () => {
    expect(mergeSettings({ privacy: { blurStrength: 1 } }).privacy.blurStrength).toBe(2)
    expect(mergeSettings({ privacy: { blurStrength: 2 } }).privacy.blurStrength).toBe(2)
    expect(mergeSettings({ privacy: { blurStrength: 40 } }).privacy.blurStrength).toBe(40)
    expect(mergeSettings({ privacy: { blurStrength: 99 } }).privacy.blurStrength).toBe(40)
    expect(mergeSettings({ privacy: { blurStrength: 'x' } }).privacy.blurStrength).toBe(
      DEFAULT_SETTINGS.privacy.blurStrength,
    )
    expect(mergeSettings({ privacy: { blurStrength: 12.6 } }).privacy.blurStrength).toBe(13)
  })

  it('clamps idleMaskSeconds properly', () => {
    expect(mergeSettings({ privacy: { idleMaskSeconds: -5 } }).privacy.idleMaskSeconds).toBe(0)
    expect(mergeSettings({ privacy: { idleMaskSeconds: 0 } }).privacy.idleMaskSeconds).toBe(0)
    expect(mergeSettings({ privacy: { idleMaskSeconds: 3 } }).privacy.idleMaskSeconds).toBe(10)
    expect(mergeSettings({ privacy: { idleMaskSeconds: 10 } }).privacy.idleMaskSeconds).toBe(10)
    expect(mergeSettings({ privacy: { idleMaskSeconds: 9999 } }).privacy.idleMaskSeconds).toBe(3600)
  })

  it('rejects non-http(s) redirectUrl such as javascript:alert(1)', () => {
    expect(mergeSettings({ bossKey: { redirectUrl: 'javascript:alert(1)' } }).bossKey.redirectUrl).toBe(
      DEFAULT_SETTINGS.bossKey.redirectUrl,
    )
    expect(mergeSettings({ bossKey: { redirectUrl: '  https://example.com/path  ' } }).bossKey.redirectUrl).toBe(
      'https://example.com/path',
    )
  })

  it('trims and truncates title.custom to 120 chars', () => {
    const longStr = '  ' + 'a'.repeat(150) + '  '
    const res = mergeSettings({ title: { custom: longStr } }).title.custom
    expect(res.length).toBe(120)
    expect(res).toBe('a'.repeat(120))
  })
})

describe('getByPath / setByPath', () => {
  it('reads and immutably updates nested paths', () => {
    const orig = structuredClone(DEFAULT_SETTINGS)
    expect(getByPath(orig, 'privacy.blurStrength')).toBe(16)
    expect(getByPath(orig, 'privacy.nonexistent')).toBeUndefined()

    const updated = setByPath(orig, 'privacy.blurStrength', 24)
    expect(updated.privacy.blurStrength).toBe(24)
    expect(orig.privacy.blurStrength).toBe(16)
    expect(updated).not.toBe(orig)
  })
})

describe('assets & identity sanitization', () => {
  it('validates asset data URLs', () => {
    const validPng = 'data:image/png;base64,iVBORw0KGgo='
    expect(isValidAssetDataUrl(validPng)).toBe(true)
    expect(isValidAssetDataUrl('data:text/html,<script>alert(1)</script>')).toBe(false)
    expect(isValidAssetDataUrl('https://example.com/icon.png')).toBe(false)
    const tooLong = 'data:image/png;base64,' + 'A'.repeat(MAX_ASSET_DATAURL_LENGTH)
    expect(isValidAssetDataUrl(tooLong)).toBe(false)

    expect(sanitizeAssets({ faviconDataUrl: validPng, logoDataUrl: 'bad' })).toEqual({
      faviconDataUrl: validPng,
      logoDataUrl: null,
    })
  })

  it('sanitizes identity and rejects invalid handles like a"b', () => {
    expect(sanitizeIdentity({ handle: 'a"b', displayName: 'Test', detectedAt: 1 })).toBeNull()
    expect(sanitizeIdentity({ handle: 'alice_123', displayName: '  Alice  ', detectedAt: 42 })).toEqual({
      handle: 'alice_123',
      displayName: 'Alice',
      detectedAt: 42,
    })
    const longName = 'N'.repeat(80)
    expect(sanitizeIdentity({ handle: 'bob', displayName: longName, detectedAt: 1 })?.displayName.length).toBe(
      50,
    )
  })
})

describe('chrome.storage.local wrappers', () => {
  let mock: ChromeMockHandle

  beforeEach(() => {
    mock = installChromeMock()
  })

  it('loads, patches, and replaces settings', async () => {
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS)
    const saved = await saveSettings({ privacy: { blurStrength: 99 } })
    expect(saved.privacy.blurStrength).toBe(40)
    expect((await loadSettings()).privacy.blurStrength).toBe(40)

    const replaced = await replaceSettings({ enabled: false })
    expect(replaced.enabled).toBe(false)
    expect(replaced.privacy.blurStrength).toBe(16)
  })

  it('loads, saves, and rejects invalid assets', async () => {
    expect(await loadAssets()).toEqual(DEFAULT_ASSETS)
    const png = 'data:image/png;base64,AAAA'
    expect(await saveAssets({ logoDataUrl: png })).toEqual({
      faviconDataUrl: null,
      logoDataUrl: png,
    })
    await expect(saveAssets({ faviconDataUrl: 'data:text/html,oops' })).rejects.toThrow('invalid asset')
  })

  it('loads, saves, and clears identity', async () => {
    expect(await loadIdentity()).toBeNull()
    await saveIdentity({ handle: 'alice', displayName: 'Alice', detectedAt: 100 })
    expect(await loadIdentity()).toEqual({ handle: 'alice', displayName: 'Alice', detectedAt: 100 })
    await saveIdentity(null)
    expect(await loadIdentity()).toBeNull()
  })

  it('notifies onStorageChange only for local area and known keys', async () => {
    const cb = vi.fn()
    const unsub = onStorageChange(cb)

    mock.emitChange({ 'xp:settings': { newValue: { enabled: false } } }, 'sync')
    expect(cb).not.toHaveBeenCalled()

    await saveSettings({ enabled: false })
    expect(cb).toHaveBeenCalledTimes(1)
    expect(cb.mock.calls[0]?.[0]?.settings?.enabled).toBe(false)

    unsub()
    await saveSettings({ enabled: true })
    expect(cb).toHaveBeenCalledTimes(1)
  })
})
