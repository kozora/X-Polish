// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { PRESETS, getPreset, presetIconUrl, svgToDataUrl } from '../src/shared/presets'
import type { PresetId } from '../src/shared/types'

describe('presets', () => {
  it('defines all 7 unique preset ids matching PresetId', () => {
    const expectedIds: PresetId[] = ['docs', 'sheets', 'mail', 'calendar', 'board', 'wiki', 'blank']
    const actualIds = PRESETS.map((p) => p.id)
    expect(actualIds).toHaveLength(7)
    expect(new Set(actualIds).size).toBe(7)
    expect(actualIds).toEqual(expectedIds)
  })

  it('contains valid SVG markup without parsererror for every preset', () => {
    const parser = new DOMParser()
    for (const preset of PRESETS) {
      const doc = parser.parseFromString(preset.svg, 'image/svg+xml')
      expect(doc.querySelector('parsererror')).toBeNull()
      expect(doc.documentElement.tagName.toLowerCase()).toBe('svg')
      expect(doc.documentElement.getAttribute('xmlns')).toBe('http://www.w3.org/2000/svg')
      expect(doc.documentElement.getAttribute('viewBox')).toBe('0 0 32 32')
    }
  })

  it('encodes SVG to data URL without double quotes', () => {
    for (const preset of PRESETS) {
      const url = svgToDataUrl(preset.svg)
      expect(url.startsWith('data:image/svg+xml,')).toBe(true)
      expect(url.includes('"')).toBe(false)
      expect(presetIconUrl(preset.id)).toBe(url)
    }
  })

  it('falls back to first preset when id is unknown', () => {
    expect(getPreset('unknown' as PresetId)).toEqual(PRESETS[0])
    expect(getPreset('sheets').id).toBe('sheets')
  })
})
