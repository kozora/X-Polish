// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { buildDynamicCss, cssUrl } from '../src/content/css-builder'
import { DEFAULT_ASSETS, DEFAULT_SETTINGS } from '../src/shared/defaults'
import { presetIconUrl } from '../src/shared/presets'
import { mergeSettings } from '../src/shared/storage'

describe('buildDynamicCss', () => {
  it('returns empty string when disabled', () => {
    const css = buildDynamicCss({
      settings: mergeSettings({ enabled: false }),
      assets: DEFAULT_ASSETS,
      identity: { handle: 'alice', displayName: 'Alice', detectedAt: 1 },
      boss: false,
    })
    expect(css).toBe('')
  })

  it('builds default rules with blur variable, media selectors, and preset logo', () => {
    const css = buildDynamicCss({
      settings: DEFAULT_SETTINGS,
      assets: DEFAULT_ASSETS,
      identity: null,
      boss: false,
    })
    expect(css).toContain('--xp-blur:16px')
    expect(css).toContain('[data-testid="tweetPhoto"]')
    expect(css).not.toContain('UserAvatar-Container-alice')
    expect(css).toContain(cssUrl(presetIconUrl('docs')))
  })

  it('includes valid handle selectors with case-insensitive flag inside brackets', () => {
    const css = buildDynamicCss({
      settings: DEFAULT_SETTINGS,
      assets: DEFAULT_ASSETS,
      identity: { handle: 'alice', displayName: 'Alice', detectedAt: 1 },
      boss: false,
    })
    expect(css).toContain('[data-testid="UserAvatar-Container-alice"]')
    expect(css).toContain('a[href="/alice" i]')
  })

  it('excludes invalid handles to prevent CSS injection', () => {
    const css = buildDynamicCss({
      settings: DEFAULT_SETTINGS,
      assets: DEFAULT_ASSETS,
      identity: { handle: 'a"]{}', displayName: 'Evil', detectedAt: 1 },
      boss: false,
    })
    expect(css).not.toContain('a"]{}')
    expect(css).not.toContain('UserAvatar-Container-a')
  })

  it('uses custom logo asset via cssUrl when mode is custom', () => {
    const logo = 'data:image/png;base64,iVBORw0KGgo='
    const css = buildDynamicCss({
      settings: mergeSettings({ logo: { mode: 'custom' } }),
      assets: { faviconDataUrl: null, logoDataUrl: logo },
      identity: null,
      boss: false,
    })
    expect(css).toContain(cssUrl(logo))
  })

  it('uses preset icon and locks overflow in boss mode', () => {
    const css = buildDynamicCss({
      settings: mergeSettings({ disguise: { presetId: 'sheets' }, logo: { mode: 'off' } }),
      assets: DEFAULT_ASSETS,
      identity: null,
      boss: true,
    })
    expect(css).toContain(cssUrl(presetIconUrl('sheets')))
    expect(css).toContain('overflow:hidden!important')
  })

  it('produces valid CSS parseable by jsdom without throwing', () => {
    const css = buildDynamicCss({
      settings: mergeSettings({
        privacy: { blurMedia: true, blurAvatars: true, blurText: true, stealthTheme: true, stealthHideSidebar: true },
        account: { enabled: true, mode: 'hidden' },
        logo: { mode: 'preset' },
      }),
      assets: DEFAULT_ASSETS,
      identity: { handle: 'alice', displayName: 'Alice', detectedAt: 1 },
      boss: true,
    })
    const style = document.createElement('style')
    style.textContent = css
    document.head.appendChild(style)
    try {
      expect(style.sheet).not.toBeNull()
      expect(style.sheet!.cssRules.length).toBeGreaterThan(0)
    } finally {
      style.remove()
    }
  })
})
