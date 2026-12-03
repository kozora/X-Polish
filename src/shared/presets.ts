import type { Preset, PresetId } from './types'

const wrapSvg = (inner: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${inner}</svg>`

export const PRESETS: readonly Preset[] = [
  {
    id: 'docs',
    label: '文档',
    title: '无标题文档 - 文档',
    body: 'doc',
    svg: wrapSvg(
      '<path d="M8 3h11l7 7v19H8z" fill="#4285F4"/><path d="M19 3v7h7z" fill="#A1C2FA"/><path d="M12 15h10M12 19h10M12 23h7" stroke="#fff" stroke-width="2"/>',
    ),
  },
  {
    id: 'sheets',
    label: '表格',
    title: 'Q4 预算汇总 - 表格',
    body: 'sheet',
    svg: wrapSvg(
      '<path d="M8 3h11l7 7v19H8z" fill="#0F9D58"/><path d="M19 3v7h7z" fill="#87CEAC"/><path d="M11 14h12v10H11zM11 19h12M17 14v10" fill="none" stroke="#fff" stroke-width="1.6"/>',
    ),
  },
  {
    id: 'mail',
    label: '邮件',
    title: '收件箱 - 邮件',
    body: 'list',
    svg: wrapSvg(
      '<rect x="3" y="7" width="26" height="18" rx="2" fill="#EA4335"/><path d="M4 9l12 9 12-9" fill="none" stroke="#fff" stroke-width="2.2"/>',
    ),
  },
  {
    id: 'calendar',
    label: '日历',
    title: '日历 - 本周',
    body: 'list',
    svg: wrapSvg(
      '<rect x="4" y="6" width="24" height="22" rx="3" fill="#fff" stroke="#1A73E8" stroke-width="2"/><path d="M4 9a3 3 0 0 1 3-3h18a3 3 0 0 1 3 3v3H4z" fill="#1A73E8"/><path d="M10 3v6M22 3v6" stroke="#1A73E8" stroke-width="2.4" stroke-linecap="round"/><rect x="9" y="16" width="5" height="4" fill="#1A73E8"/><rect x="18" y="16" width="5" height="4" fill="#9FC3F7"/>',
    ),
  },
  {
    id: 'board',
    label: '看板',
    title: 'Sprint 24 · 看板',
    body: 'list',
    svg: wrapSvg(
      '<rect x="3" y="4" width="26" height="24" rx="4" fill="#2684FF"/><rect x="7" y="8" width="5" height="16" rx="1.5" fill="#fff"/><rect x="13.5" y="8" width="5" height="11" rx="1.5" fill="#fff"/><rect x="20" y="8" width="5" height="7" rx="1.5" fill="#fff"/>',
    ),
  },
  {
    id: 'wiki',
    label: '知识库',
    title: '团队知识库 - Wiki',
    body: 'doc',
    svg: wrapSvg(
      '<path d="M5 6h8a3 3 0 0 1 3 3v18a2.5 2.5 0 0 0-2.5-2.5H5z" fill="#6554C0"/><path d="M27 6h-8a3 3 0 0 0-3 3v18a2.5 2.5 0 0 1 2.5-2.5H27z" fill="#8777D9"/>',
    ),
  },
  {
    id: 'blank',
    label: '空白页',
    title: '新标签页',
    body: 'blank',
    svg: wrapSvg(''),
  },
]

const PRESET_MAP = new Map<PresetId, Preset>(PRESETS.map((p) => [p.id, p]))

export function svgToDataUrl(svg: string): string {
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}

export function getPreset(id: PresetId): Preset {
  return PRESET_MAP.get(id) ?? PRESETS[0]!
}

export function presetIconUrl(id: PresetId): string {
  return svgToDataUrl(getPreset(id).svg)
}
