import { describe, expect, it } from 'vitest'
import { computeFavicon, stripFaviconBadge } from '../src/content/favicon'
import { DEFAULT_ASSETS, DEFAULT_SETTINGS } from '../src/shared/defaults'
import { presetIconUrl } from '../src/shared/presets'
import { mergeSettings } from '../src/shared/storage'

describe('stripFaviconBadge', () => {
  it('strips -pip before extension including query strings', () => {
    expect(stripFaviconBadge('//abs.twimg.com/favicons/twitter-pip.3.ico')).toBe(
      '//abs.twimg.com/favicons/twitter.3.ico',
    )
    expect(stripFaviconBadge('https://abs.twimg.com/favicons/twitter-pip.3.ico?v=2')).toBe(
      'https://abs.twimg.com/favicons/twitter.3.ico?v=2',
    )
  })

  it('does not touch -pip in directory segments', () => {
    expect(stripFaviconBadge('https://example.com/dir-pip/twitter.3.ico')).toBe(
      'https://example.com/dir-pip/twitter.3.ico',
    )
    expect(stripFaviconBadge('https://example.com/dir-pip.v1/twitter.3.ico')).toBe(
      'https://example.com/dir-pip.v1/twitter.3.ico',
    )
  })
})

describe('computeFavicon', () => {
  it('returns disabled state when extension is disabled', () => {
    const s = mergeSettings({ enabled: false })
    expect(computeFavicon(s, DEFAULT_ASSETS, false)).toEqual({ href: null, noBadge: false })
    expect(computeFavicon(s, DEFAULT_ASSETS, true)).toEqual({ href: null, noBadge: false })
  })

  it('returns preset icon when boss mode is active', () => {
    const s = mergeSettings({ disguise: { presetId: 'board' }, favicon: { mode: 'off' } })
    expect(computeFavicon(s, DEFAULT_ASSETS, true)).toEqual({
      href: presetIconUrl('board'),
      noBadge: false,
    })
  })

  it('handles off, noBadge, preset, and custom modes', () => {
    expect(
      computeFavicon(mergeSettings({ favicon: { mode: 'off' } }), DEFAULT_ASSETS, false),
    ).toEqual({ href: null, noBadge: false })

    expect(
      computeFavicon(mergeSettings({ favicon: { mode: 'noBadge' } }), DEFAULT_ASSETS, false),
    ).toEqual({ href: null, noBadge: true })

    expect(computeFavicon(DEFAULT_SETTINGS, DEFAULT_ASSETS, false)).toEqual({
      href: presetIconUrl('docs'),
      noBadge: false,
    })

    const customUrl = 'data:image/png;base64,AAAA'
    expect(
      computeFavicon(
        mergeSettings({ favicon: { mode: 'custom' } }),
        { faviconDataUrl: customUrl, logoDataUrl: null },
        false,
      ),
    ).toEqual({ href: customUrl, noBadge: false })

    expect(
      computeFavicon(
        mergeSettings({ disguise: { presetId: 'wiki' }, favicon: { mode: 'custom' } }),
        DEFAULT_ASSETS,
        false,
      ),
    ).toEqual({ href: presetIconUrl('wiki'), noBadge: false })
  })
})
