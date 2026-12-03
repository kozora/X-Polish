import { HANDLE_RE } from '../shared/storage'
import { SEL } from './selectors'

export interface DetectedIdentity {
  handle: string
  displayName: string
}

const PROFILE_HREF_RE = /^\/([A-Za-z0-9_]{1,15})$/
const AVATAR_PREFIX = 'UserAvatar-Container-'

function extractDisplayName(doc: Document): string {
  const switcher = doc.querySelector(SEL.switcher)
  if (!switcher) return ''

  const spans = switcher.querySelectorAll('span')
  for (const span of spans) {
    const isLeaf = Array.from(span.children).every((child) => child.tagName.toLowerCase() === 'img')
    if (!isLeaf) continue
    const text = (span.textContent ?? '').trim()
    if (text.length > 0 && !text.startsWith('@')) {
      return text.slice(0, 50)
    }
  }
  return ''
}

export function detectIdentity(doc: Document): DetectedIdentity | null {
  let handle: string | null = null

  const profileLink = doc.querySelector(SEL.profileNavLink)
  const href = profileLink?.getAttribute('href')
  if (href) {
    const match = PROFILE_HREF_RE.exec(href)
    if (match?.[1] && HANDLE_RE.test(match[1])) {
      handle = match[1]
    }
  }

  if (!handle) {
    const avatarEl =
      doc.querySelector(`${SEL.switcher} ${SEL.avatarAny}`) ??
      doc.querySelector(`${SEL.mobileProfile} ${SEL.avatarAny}`)
    const testId = avatarEl?.getAttribute('data-testid')
    if (testId && testId.startsWith(AVATAR_PREFIX)) {
      const candidate = testId.slice(AVATAR_PREFIX.length)
      if (HANDLE_RE.test(candidate)) {
        handle = candidate
      }
    }
  }

  if (!handle) return null

  return {
    handle,
    displayName: extractDisplayName(doc),
  }
}

export class IdentityWatcher {
  private readonly onFound: (id: DetectedIdentity) => void
  private readonly doc: Document
  private observer: MutationObserver | null = null
  private throttleTimer: ReturnType<typeof setTimeout> | null = null
  private stopTimer: ReturnType<typeof setTimeout> | null = null
  private domReadyListener: (() => void) | null = null
  private stopped = false

  constructor(onFound: (id: DetectedIdentity) => void, doc: Document = document) {
    this.onFound = onFound
    this.doc = doc
  }

  start(): void {
    this.stopped = false
    if (this.doc.body) {
      this.beginObserve()
      return
    }
    this.domReadyListener = () => {
      this.domReadyListener = null
      if (!this.stopped) this.beginObserve()
    }
    this.doc.addEventListener('DOMContentLoaded', this.domReadyListener, { once: true })
  }

  stop(): void {
    this.stopped = true
    if (this.domReadyListener) {
      this.doc.removeEventListener('DOMContentLoaded', this.domReadyListener)
      this.domReadyListener = null
    }
    if (this.observer) {
      this.observer.disconnect()
      this.observer = null
    }
    if (this.throttleTimer !== null) {
      clearTimeout(this.throttleTimer)
      this.throttleTimer = null
    }
    if (this.stopTimer !== null) {
      clearTimeout(this.stopTimer)
      this.stopTimer = null
    }
  }

  private beginObserve(): void {
    if (this.tryDetect()) return
    const body = this.doc.body
    if (!body) return

    this.observer = new MutationObserver(() => {
      if (this.stopped || this.throttleTimer !== null) return
      this.throttleTimer = setTimeout(() => {
        this.throttleTimer = null
        if (!this.stopped) this.tryDetect()
      }, 500)
    })

    this.observer.observe(body, { childList: true, subtree: true })

    this.stopTimer = setTimeout(() => {
      this.stop()
    }, 60_000)
  }

  private tryDetect(): boolean {
    const found = detectIdentity(this.doc)
    if (!found) return false
    this.stop()
    this.onFound(found)
    return true
  }
}
