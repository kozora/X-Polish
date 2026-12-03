import { stripFaviconBadge, type FaviconDesired } from './favicon'

export interface HeadDesired {
  title: ((original: string) => string | null) | null
  favicon: FaviconDesired
}

const HEAD_OBSERVER_OPTS: MutationObserverInit = {
  childList: true,
  subtree: true,
  characterData: true,
  attributes: true,
  attributeFilter: ['href', 'rel'],
}

export class HeadGuard {
  private readonly doc: Document
  private started = false
  private observer: MutationObserver | null = null
  private observingHead = false
  private desired: HeadDesired = {
    title: null,
    favicon: { href: null, noBadge: false },
  }
  private originalTitle: string | null = null
  private appliedTitle: string | null = null
  private lastAppliedFaviconHref: string | null = null
  private applying = false
  private scheduled = false

  constructor(doc: Document = document) {
    this.doc = doc
  }

  start(): void {
    if (this.started) return
    this.started = true
    this.attachObserver()
  }

  setDesired(d: HeadDesired): void {
    if (this.originalTitle === null && this.doc.title !== this.appliedTitle) {
      this.originalTitle = this.doc.title
    }
    this.desired = d
    this.apply()
  }

  stop(): void {
    if (this.observer) {
      this.observer.disconnect()
      this.observer = null
    }
    this.started = false
    this.observingHead = false
    this.desired = {
      title: null,
      favicon: { href: null, noBadge: false },
    }
    this.apply()
  }

  private attachObserver(): void {
    if (this.observer) {
      this.observer.disconnect()
    }

    this.observer = new MutationObserver(() => {
      if (this.applying) return
      if (!this.observingHead && this.doc.head) {
        this.observingHead = true
        this.observer?.disconnect()
        this.observer?.observe(this.doc.head, HEAD_OBSERVER_OPTS)
      }
      this.scheduleApply()
    })

    if (this.doc.head) {
      this.observingHead = true
      this.observer.observe(this.doc.head, HEAD_OBSERVER_OPTS)
    } else if (this.doc.documentElement) {
      this.observingHead = false
      this.observer.observe(this.doc.documentElement, { childList: true })
    }
  }

  private scheduleApply(): void {
    if (this.scheduled) return
    this.scheduled = true
    queueMicrotask(() => {
      this.scheduled = false
      if (!this.started) return
      this.apply()
    })
  }

  private apply(): void {
    if (this.applying) return
    this.applying = true
    try {
      this.applyTitle()
      this.applyFavicon()
      this.observer?.takeRecords()
    } finally {
      this.applying = false
    }
  }

  private applyTitle(): void {
    const current = this.doc.title
    if (this.originalTitle === null || current !== this.appliedTitle) {
      this.originalTitle = current
    }

    const compute = this.desired.title
    const target = compute ? compute(this.originalTitle) : null

    if (target === null) {
      if (this.appliedTitle !== null) {
        if (this.doc.title !== this.originalTitle) {
          this.doc.title = this.originalTitle
        }
        this.appliedTitle = null
      }
      return
    }

    if (this.doc.title !== target) {
      this.doc.title = target
    }
    this.appliedTitle = target
  }

  private applyFavicon(): void {
    const head = this.doc.head
    if (!head) return

    const allIcons = Array.from(head.querySelectorAll<HTMLLinkElement>('link[rel~="icon" i]'))
    const pageLinks: HTMLLinkElement[] = []
    const ownLinks: HTMLLinkElement[] = []

    for (const link of allIcons) {
      if (link.hasAttribute('data-xp-favicon')) {
        ownLinks.push(link)
      } else {
        pageLinks.push(link)
      }
    }

    const { href: targetHref, noBadge } = this.desired.favicon

    if (targetHref !== null) {
      for (const link of pageLinks) {
        const curHref = link.getAttribute('href') ?? ''
        if (curHref !== targetHref) {
          link.setAttribute('data-xp-orig-href', curHref)
          link.setAttribute('href', targetHref)
        }
      }

      let ownLink = ownLinks[0]
      for (let idx = 1; idx < ownLinks.length; idx++) {
        ownLinks[idx]?.remove()
      }

      if (!ownLink) {
        ownLink = this.doc.createElement('link')
        ownLink.setAttribute('rel', 'icon')
        ownLink.setAttribute('data-xp-favicon', '1')
        ownLink.setAttribute('href', targetHref)
        head.appendChild(ownLink)
      } else {
        if (ownLink.getAttribute('href') !== targetHref) {
          ownLink.setAttribute('href', targetHref)
        }
        const lastPage = pageLinks[pageLinks.length - 1]
        if (
          lastPage &&
          (ownLink.compareDocumentPosition(lastPage) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
        ) {
          head.appendChild(ownLink)
        }
      }

      this.lastAppliedFaviconHref = targetHref
      return
    }

    // href === null: 移除我们自己的 link
    for (const own of ownLinks) {
      own.remove()
    }

    if (noBadge) {
      for (const link of pageLinks) {
        const curHref = link.getAttribute('href') ?? ''
        const origAttr = link.getAttribute('data-xp-orig-href')
        let baseHref: string
        if (origAttr === null) {
          baseHref = curHref
        } else if (
          curHref !== this.lastAppliedFaviconHref &&
          curHref !== stripFaviconBadge(origAttr)
        ) {
          baseHref = curHref
        } else {
          baseHref = origAttr
        }

        const stripped = stripFaviconBadge(baseHref)
        if (stripped !== baseHref) {
          if (link.getAttribute('data-xp-orig-href') !== baseHref) {
            link.setAttribute('data-xp-orig-href', baseHref)
          }
        } else if (link.hasAttribute('data-xp-orig-href')) {
          link.removeAttribute('data-xp-orig-href')
        }

        if (curHref !== stripped) {
          link.setAttribute('href', stripped)
        }
      }
      this.lastAppliedFaviconHref = null
      return
    }

    // 两者均关闭：恢复所有被改写过的 link
    const modified = Array.from(head.querySelectorAll<HTMLLinkElement>('link[data-xp-orig-href]'))
    for (const link of modified) {
      const orig = link.getAttribute('data-xp-orig-href')
      if (orig !== null && link.getAttribute('href') !== orig) {
        link.setAttribute('href', orig)
      }
      link.removeAttribute('data-xp-orig-href')
    }
    this.lastAppliedFaviconHref = null
  }
}
