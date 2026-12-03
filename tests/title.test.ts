import { describe, expect, it } from 'vitest'
import { computeTitle, scrubIdentity, stripUnread } from '../src/content/title'
import { DEFAULT_SETTINGS } from '../src/shared/defaults'
import { getPreset } from '../src/shared/presets'
import { mergeSettings } from '../src/shared/storage'
import type { XPIdentity } from '../src/shared/types'

const ALICE: XPIdentity = { handle: 'alice', displayName: 'Alice', detectedAt: 1 }

describe('stripUnread', () => {
  it('strips numeric and plus-suffixed unread counts', () => {
    expect(stripUnread('(3) Home / X')).toBe('Home / X')
    expect(stripUnread('(99+) 通知 / X')).toBe('通知 / X')
    expect(stripUnread('Home / X')).toBe('Home / X')
  })
})

describe('scrubIdentity', () => {
  it('scrubs @handle and displayName', () => {
    expect(scrubIdentity('Alice (@alice) / X', ALICE)).toBe('*** (@***) / X')
    expect(scrubIdentity('Profile of @ALICE on X', ALICE)).toBe('Profile of @*** on X')
  })

  it('does not replace 1-character displayName', () => {
    const shortId: XPIdentity = { handle: 'bob', displayName: 'A', detectedAt: 1 }
    expect(scrubIdentity('A (@bob) / X', shortId)).toBe('A (@***) / X')
  })

  it('returns original text when identity is null', () => {
    expect(scrubIdentity('Alice (@alice) / X', null)).toBe('Alice (@alice) / X')
  })
})

describe('computeTitle', () => {
  it('returns null when disabled', () => {
    const s = mergeSettings({ enabled: false })
    expect(computeTitle('(3) Home / X', s, ALICE, false)).toBeNull()
    expect(computeTitle('(3) Home / X', s, ALICE, true)).toBeNull()
  })

  it('returns preset title when boss mode is active', () => {
    const s = mergeSettings({ disguise: { presetId: 'sheets' }, title: { mode: 'off' } })
    expect(computeTitle('(3) Home / X', s, ALICE, true)).toBe(getPreset('sheets').title)
  })

  it('handles off mode with and without identity scrubbing', () => {
    const s = mergeSettings({ title: { mode: 'off' } })
    expect(computeTitle('Home / X', s, ALICE, false)).toBeNull()
    expect(computeTitle('Alice (@alice) / X', s, ALICE, false)).toBe('*** (@***) / X')

    const noScrub = mergeSettings({ title: { mode: 'off' }, account: { scrubTitle: false } })
    expect(computeTitle('Alice (@alice) / X', noScrub, ALICE, false)).toBeNull()
  })

  it('handles stripUnread mode', () => {
    const s = mergeSettings({ title: { mode: 'stripUnread' } })
    expect(computeTitle('(3) Home / X', s, ALICE, false)).toBe('Home / X')
    expect(computeTitle('(5) Alice (@alice) / X', s, ALICE, false)).toBe('*** (@***) / X')
  })

  it('handles preset and custom modes', () => {
    expect(computeTitle('(3) Home / X', DEFAULT_SETTINGS, ALICE, false)).toBe(
      getPreset('docs').title,
    )

    const customSet = mergeSettings({ title: { mode: 'custom', custom: '内部文档' } })
    expect(computeTitle('(3) Home / X', customSet, ALICE, false)).toBe('内部文档')

    const customEmpty = mergeSettings({
      disguise: { presetId: 'mail' },
      title: { mode: 'custom', custom: '   ' },
    })
    expect(computeTitle('(3) Home / X', customEmpty, ALICE, false)).toBe(getPreset('mail').title)
  })
})
