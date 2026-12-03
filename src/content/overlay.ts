import { presetIconUrl } from '../shared/presets'
import type { OverlayReason, Preset } from '../shared/types'

const OVERLAY_CSS = `
:host {
  all: initial;
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  display: block;
}
.xp-root {
  position: fixed;
  inset: 0;
  background: #ffffff;
  color: #1f2328;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
  display: flex;
  flex-direction: column;
  user-select: none;
  overflow: hidden;
}
.xp-topbar {
  height: 48px;
  padding: 0 20px;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  gap: 10px;
  background: #fafafa;
  flex-shrink: 0;
}
.xp-topbar-icon {
  width: 16px;
  height: 16px;
  display: block;
  flex-shrink: 0;
}
.xp-topbar-title {
  font-size: 14px;
  font-weight: 500;
  color: #374151;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.xp-body {
  flex: 1;
  padding: 28px 36px;
  overflow: hidden;
  background: #ffffff;
}
.xp-doc {
  max-width: 760px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.xp-doc-heading {
  height: 28px;
  width: 44%;
  border-radius: 6px;
  background: #d1d5db;
  margin-bottom: 12px;
}
.xp-doc-line {
  height: 12px;
  border-radius: 4px;
  background: #e5e7eb;
}
.xp-sheet {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 13px;
  color: #4b5563;
}
.xp-sheet th,
.xp-sheet td {
  border: 1px solid #e5e7eb;
  padding: 8px 10px;
  text-align: right;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.xp-sheet th {
  background: #f3f4f6;
  text-align: center;
  font-weight: 600;
  color: #6b7280;
}
.xp-list {
  max-width: 840px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.xp-list-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-bottom: 14px;
  border-bottom: 1px solid #f3f4f6;
}
.xp-list-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #cbd5e1;
  flex-shrink: 0;
}
.xp-list-bar-a {
  height: 12px;
  border-radius: 4px;
  background: #d1d5db;
  flex: 0 0 26%;
}
.xp-list-bar-b {
  height: 12px;
  border-radius: 4px;
  background: #e5e7eb;
  flex: 1;
}
`

const DOC_LINE_WIDTHS = [94, 88, 96, 76, 91, 62, 93, 85, 89, 71, 84, 54]
const SHEET_COLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']

export class Overlay {
  private readonly onDismissRequest: (reason: OverlayReason) => void
  private readonly activeReasons = new Set<OverlayReason>()
  private host: HTMLDivElement | null = null
  private shadow: ShadowRoot | null = null
  private requireClick = false
  private currentPreset: Preset | null = null
  private currentTitle = ''
  private keyBlocker: ((e: KeyboardEvent) => void) | null = null

  constructor(opts: { onDismissRequest: (reason: OverlayReason) => void }) {
    this.onDismissRequest = opts.onDismissRequest
  }

  show(reason: OverlayReason, preset: Preset, titleText: string): void {
    this.activeReasons.add(reason)
    this.currentPreset = preset
    this.currentTitle = titleText
    this.ensureMounted()
    this.renderContent(preset, titleText)
  }

  hide(reason: OverlayReason): void {
    this.activeReasons.delete(reason)
    if (this.activeReasons.size === 0) {
      this.unmount()
    }
  }

  update(preset: Preset, titleText: string): void {
    this.currentPreset = preset
    this.currentTitle = titleText
    if (this.isVisible()) {
      this.renderContent(preset, titleText)
    }
  }

  isVisible(): boolean {
    return this.activeReasons.size > 0 && this.host !== null
  }

  reasons(): ReadonlySet<OverlayReason> {
    return this.activeReasons
  }

  setRequireClick(v: boolean): void {
    this.requireClick = v
  }

  private ensureMounted(): void {
    if (this.host && this.shadow) {
      if (!this.host.isConnected) {
        document.documentElement.appendChild(this.host)
      }
      return
    }

    const host = document.createElement('div')
    host.id = 'xp-overlay-host'
    const shadow = host.attachShadow({ mode: 'closed' })

    const styleEl = document.createElement('style')
    styleEl.textContent = OVERLAY_CSS
    shadow.appendChild(styleEl)

    const rootEl = document.createElement('div')
    rootEl.className = 'xp-root'
    rootEl.addEventListener('dblclick', () => {
      if (this.activeReasons.has('boss')) {
        this.onDismissRequest('boss')
      }
    })
    rootEl.addEventListener('click', () => {
      if (!this.requireClick) return
      const dismissible: OverlayReason[] = ['blur', 'idle']
      for (const reason of dismissible) {
        if (this.activeReasons.has(reason)) {
          this.onDismissRequest(reason)
        }
      }
    })
    shadow.appendChild(rootEl)

    document.documentElement.appendChild(host)
    this.host = host
    this.shadow = shadow

    this.keyBlocker = (e: KeyboardEvent) => {
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', this.keyBlocker, true)
  }

  private unmount(): void {
    if (this.keyBlocker) {
      window.removeEventListener('keydown', this.keyBlocker, true)
      this.keyBlocker = null
    }
    if (this.host) {
      this.host.remove()
      this.host = null
    }
    this.shadow = null
  }

  private renderContent(preset: Preset, titleText: string): void {
    if (!this.shadow) return
    const rootEl = this.shadow.querySelector('.xp-root')
    if (!rootEl) return

    while (rootEl.firstChild) {
      rootEl.removeChild(rootEl.firstChild)
    }

    // 顶栏
    const topbar = document.createElement('div')
    topbar.className = 'xp-topbar'

    const icon = document.createElement('img')
    icon.className = 'xp-topbar-icon'
    icon.src = presetIconUrl(preset.id)
    icon.alt = ''
    topbar.appendChild(icon)

    const titleSpan = document.createElement('span')
    titleSpan.className = 'xp-topbar-title'
    titleSpan.textContent = titleText
    topbar.appendChild(titleSpan)

    rootEl.appendChild(topbar)

    // 主体
    const body = document.createElement('div')
    body.className = 'xp-body'

    if (preset.body === 'doc') {
      const wrap = document.createElement('div')
      wrap.className = 'xp-doc'

      const heading = document.createElement('div')
      heading.className = 'xp-doc-heading'
      wrap.appendChild(heading)

      for (const pct of DOC_LINE_WIDTHS) {
        const line = document.createElement('div')
        line.className = 'xp-doc-line'
        line.style.width = `${pct}%`
        wrap.appendChild(line)
      }
      body.appendChild(wrap)
    } else if (preset.body === 'sheet') {
      const table = document.createElement('table')
      table.className = 'xp-sheet'

      const thead = document.createElement('thead')
      const headRow = document.createElement('tr')
      for (const col of SHEET_COLS) {
        const th = document.createElement('th')
        th.textContent = col
        headRow.appendChild(th)
      }
      thead.appendChild(headRow)
      table.appendChild(thead)

      const tbody = document.createElement('tbody')
      for (let r = 0; r < 14; r++) {
        const tr = document.createElement('tr')
        for (let c = 0; c < SHEET_COLS.length; c++) {
          const td = document.createElement('td')
          td.textContent = (((r * 7 + c * 13) % 900) + 100).toLocaleString()
          tr.appendChild(td)
        }
        tbody.appendChild(tr)
      }
      table.appendChild(tbody)
      body.appendChild(table)
    } else if (preset.body === 'list') {
      const list = document.createElement('div')
      list.className = 'xp-list'
      for (let r = 0; r < 10; r++) {
        const row = document.createElement('div')
        row.className = 'xp-list-row'

        const dot = document.createElement('div')
        dot.className = 'xp-list-dot'
        row.appendChild(dot)

        const barA = document.createElement('div')
        barA.className = 'xp-list-bar-a'
        row.appendChild(barA)

        const barB = document.createElement('div')
        barB.className = 'xp-list-bar-b'
        row.appendChild(barB)

        list.appendChild(row)
      }
      body.appendChild(list)
    }
    // blank: 纯白，不添加额外骨架节点

    rootEl.appendChild(body)
  }
}
