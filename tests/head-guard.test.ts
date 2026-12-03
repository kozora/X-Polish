// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { HeadGuard } from '../src/content/head-guard'

const flushMicrotasks = async (n = 2): Promise<void> => {
  for (let i = 0; i < n; i++) {
    await Promise.resolve()
  }
}

describe('HeadGuard', () => {
  let guard: HeadGuard

  beforeEach(() => {
    document.head.innerHTML = ''
    document.title = '(3) Home / X'
    guard = new HeadGuard(document)
    guard.start()
  })

  afterEach(() => {
    guard.stop()
  })

  it('re-applies desired title when page mutates document.title and tracks updated originalTitle', async () => {
    guard.setDesired({
      title: () => '无标题文档 - 文档',
      favicon: { href: null, noBadge: false },
    })
    expect(document.title).toBe('无标题文档 - 文档')

    // 模拟 SPA 改写标题
    document.title = '(5) Home / X'
    await flushMicrotasks(2)
    expect(document.title).toBe('无标题文档 - 文档')

    // 取消 desired 后应恢复为最新捕获到的页面原始标题
    guard.setDesired({
      title: null,
      favicon: { href: null, noBadge: false },
    })
    expect(document.title).toBe('(5) Home / X')
  })

  it('rewrites dynamically added shortcut icon link and records data-xp-orig-href', async () => {
    const fakeIcon = 'data:image/svg+xml,%3Csvg%3E%3C/svg%3E'
    guard.setDesired({
      title: null,
      favicon: { href: fakeIcon, noBadge: false },
    })

    const pageLink = document.createElement('link')
    pageLink.setAttribute('rel', 'shortcut icon')
    pageLink.setAttribute('href', 'https://abs.twimg.com/favicons/twitter-pip.3.ico')
    document.head.appendChild(pageLink)

    await flushMicrotasks(2)
    expect(pageLink.getAttribute('href')).toBe(fakeIcon)
    expect(pageLink.getAttribute('data-xp-orig-href')).toBe(
      'https://abs.twimg.com/favicons/twitter-pip.3.ico',
    )

    const icons = Array.from(document.head.querySelectorAll('link[rel~="icon" i]'))
    expect(icons[icons.length - 1]?.hasAttribute('data-xp-favicon')).toBe(true)
    expect(icons[icons.length - 1]?.getAttribute('href')).toBe(fakeIcon)
  })

  it('strips -pip in noBadge mode and removes own favicon link', async () => {
    const pageLink = document.createElement('link')
    pageLink.setAttribute('rel', 'shortcut icon')
    pageLink.setAttribute('href', 'https://abs.twimg.com/favicons/twitter-pip.3.ico')
    document.head.appendChild(pageLink)

    guard.setDesired({
      title: null,
      favicon: { href: null, noBadge: true },
    })

    expect(pageLink.getAttribute('href')).toBe('https://abs.twimg.com/favicons/twitter.3.ico')
    expect(document.head.querySelector('link[data-xp-favicon]')).toBeNull()

    // 页面再次推送带 -pip 的图标
    pageLink.setAttribute('href', 'https://abs.twimg.com/favicons/twitter-pip.3.ico?v=2')
    await flushMicrotasks(2)
    expect(pageLink.getAttribute('href')).toBe('https://abs.twimg.com/favicons/twitter.3.ico?v=2')
  })

  it('restores title and favicon href when desired is cleared', async () => {
    const pageLink = document.createElement('link')
    pageLink.setAttribute('rel', 'shortcut icon')
    pageLink.setAttribute('href', 'https://abs.twimg.com/favicons/twitter-pip.3.ico')
    document.head.appendChild(pageLink)

    const fakeIcon = 'data:image/svg+xml,%3Csvg%3E%3C/svg%3E'
    guard.setDesired({
      title: () => '假标题',
      favicon: { href: fakeIcon, noBadge: false },
    })
    expect(document.title).toBe('假标题')
    expect(pageLink.getAttribute('href')).toBe(fakeIcon)

    guard.setDesired({
      title: null,
      favicon: { href: null, noBadge: false },
    })
    expect(document.title).toBe('(3) Home / X')
    expect(pageLink.getAttribute('href')).toBe('https://abs.twimg.com/favicons/twitter-pip.3.ico')
    expect(pageLink.hasAttribute('data-xp-orig-href')).toBe(false)
    expect(document.head.querySelector('link[data-xp-favicon]')).toBeNull()
  })

  it('does not infinite loop on 50 consecutive title mutations (total writes <= 100)', async () => {
    const origDesc =
      Object.getOwnPropertyDescriptor(Document.prototype, 'title') ??
      Object.getOwnPropertyDescriptor(HTMLDocument.prototype, 'title')
    expect(origDesc?.get && origDesc?.set).toBeTruthy()

    let writeCount = 0
    Object.defineProperty(document, 'title', {
      configurable: true,
      get() {
        return origDesc!.get!.call(this)
      },
      set(v: string) {
        writeCount++
        origDesc!.set!.call(this, v)
      },
    })

    try {
      guard.setDesired({
        title: () => '无标题文档 - 文档',
        favicon: { href: null, noBadge: false },
      })

      for (let i = 1; i <= 50; i++) {
        document.title = `(${i}) Home / X`
      }
      await flushMicrotasks(5)

      expect(document.title).toBe('无标题文档 - 文档')
      expect(writeCount).toBeLessThanOrEqual(100)
    } finally {
      delete (document as unknown as Record<string, unknown>).title
    }
  })
})
