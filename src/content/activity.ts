import type { Preset, XPSettings } from '../shared/types'
import type { Overlay } from './overlay'

const ACTIVITY_EVENTS = ['mousemove', 'keydown', 'wheel', 'pointerdown', 'touchstart'] as const

export class ActivityMonitor {
  private readonly overlay: Overlay
  private readonly getPreset: () => { preset: Preset; title: string }

  private blurActive = false
  private idleSeconds = 0
  private requireClick = false
  private lastActivity = Date.now()
  private lastRecordedAt = 0
  private idleInterval: ReturnType<typeof setInterval> | null = null

  private readonly handleWindowBlur = (): void => {
    if (document.activeElement instanceof HTMLIFrameElement) return
    const { preset, title } = this.getPreset()
    this.overlay.show('blur', preset, title)
  }

  private readonly handleVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden') {
      const { preset, title } = this.getPreset()
      this.overlay.show('blur', preset, title)
    }
  }

  private readonly handleWindowFocus = (): void => {
    if (!this.requireClick) {
      this.overlay.hide('blur')
    }
  }

  private readonly handleUserActivity = (): void => {
    const now = Date.now()
    if (now - this.lastRecordedAt >= 1000) {
      this.lastRecordedAt = now
      this.lastActivity = now
    }
    if (!this.requireClick && this.overlay.reasons().has('idle')) {
      this.lastActivity = now
      this.overlay.hide('idle')
    }
  }

  constructor(overlay: Overlay, getPreset: () => { preset: Preset; title: string }) {
    this.overlay = overlay
    this.getPreset = getPreset
  }

  configure(p: XPSettings['privacy'], enabled: boolean): void {
    this.requireClick = p.requireClickToUnmask

    if (!enabled) {
      this.unbindBlur()
      this.unbindIdle()
      this.overlay.hide('blur')
      this.overlay.hide('idle')
      return
    }

    if (p.maskOnBlur) {
      this.bindBlur()
    } else {
      this.unbindBlur()
      this.overlay.hide('blur')
    }

    if (p.idleMaskSeconds > 0) {
      this.idleSeconds = p.idleMaskSeconds
      this.bindIdle()
    } else {
      this.unbindIdle()
      this.overlay.hide('idle')
    }
  }

  destroy(): void {
    this.unbindBlur()
    this.unbindIdle()
    this.overlay.hide('blur')
    this.overlay.hide('idle')
  }

  private bindBlur(): void {
    if (this.blurActive) return
    this.blurActive = true
    window.addEventListener('blur', this.handleWindowBlur)
    window.addEventListener('focus', this.handleWindowFocus)
    document.addEventListener('visibilitychange', this.handleVisibilityChange)
  }

  private unbindBlur(): void {
    if (!this.blurActive) return
    this.blurActive = false
    window.removeEventListener('blur', this.handleWindowBlur)
    window.removeEventListener('focus', this.handleWindowFocus)
    document.removeEventListener('visibilitychange', this.handleVisibilityChange)
  }

  private bindIdle(): void {
    if (this.idleInterval !== null) return
    this.lastActivity = Date.now()
    this.lastRecordedAt = this.lastActivity
    for (const evt of ACTIVITY_EVENTS) {
      window.addEventListener(evt, this.handleUserActivity, { passive: true, capture: true })
    }
    this.idleInterval = setInterval(() => {
      if (this.idleSeconds <= 0) return
      if (Date.now() - this.lastActivity >= this.idleSeconds * 1000) {
        const { preset, title } = this.getPreset()
        this.overlay.show('idle', preset, title)
      }
    }, 5000)
  }

  private unbindIdle(): void {
    this.idleSeconds = 0
    if (this.idleInterval !== null) {
      clearInterval(this.idleInterval)
      this.idleInterval = null
    }
    for (const evt of ACTIVITY_EVENTS) {
      window.removeEventListener(evt, this.handleUserActivity, { capture: true })
    }
  }
}
