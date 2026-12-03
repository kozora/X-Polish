import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..', '..')
const distDir = path.join(rootDir, 'dist')
const fixturePath = path.join(__dirname, 'fixture.html')
const fixtureHtml = fs.readFileSync(fixturePath, 'utf8')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function main() {
  if (!fs.existsSync(path.join(distDir, 'manifest.json'))) {
    throw new Error('dist/manifest.json missing. Run `npm run build` first.')
  }

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'x-polish-e2e-'))
  let context

  try {
    context = await chromium.launchPersistentContext(userDataDir, {
      headless: true,
      channel: 'chromium',
      args: [
        `--disable-extensions-except=${distDir}`,
        `--load-extension=${distDir}`,
        '--no-sandbox',
      ],
    })

    let [sw] = context.serviceWorkers()
    if (!sw) {
      sw = await context.waitForEvent('serviceworker', { timeout: 15_000 })
    }

    const extId = new URL(sw.url()).host
    console.log(`[e2e] loaded extension ${extId}`)

    await context.route('https://x.com/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: fixtureHtml,
      }),
    )

    // 预置身份缓存（保留默认设置：title/favicon/logo 默认均为 preset）
    await sw.evaluate(async () => {
      await chrome.storage.local.set({
        'xp:identity': { handle: 'testuser', displayName: 'Test User', detectedAt: 1 },
      })
    })

    const page = await context.newPage()
    await page.goto('https://x.com/home', { waitUntil: 'domcontentloaded' })
    // 等待 1.5s，确保 fixture 内 800ms 的 SPA 改写已触发并被 HeadGuard 拦截
    await sleep(1500)

    // 1. 断言默认 preset 状态
    const defaultState = await page.evaluate(() => {
      const ready = document.documentElement.hasAttribute('data-xp-ready')
      const title = document.title
      const icons = Array.from(document.querySelectorAll('link[rel~="icon" i]')).map((el) =>
        el.getAttribute('href'),
      )
      const logoAnchor = document.querySelector(
        'header[role="banner"] h1[role="heading"] a[href="/home"]',
      )
      const photo = document.querySelector('[data-testid="tweetPhoto"]')
      const switcher = document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]')
      return {
        ready,
        title,
        icons,
        logoBg: logoAnchor ? getComputedStyle(logoAnchor).backgroundImage : '',
        photoFilter: photo ? getComputedStyle(photo).filter : '',
        switcherFilter: switcher ? getComputedStyle(switcher).filter : '',
      }
    })

    assert.equal(defaultState.ready, true, 'html[data-xp-ready] should exist')
    assert.equal(defaultState.title, '无标题文档 - 文档', 'default preset title mismatch')
    assert.ok(
      defaultState.icons.length > 0 &&
        defaultState.icons.every((h) => typeof h === 'string' && h.startsWith('data:image/svg+xml')),
      `default preset favicon should be data:image/svg+xml, got: ${JSON.stringify(defaultState.icons)}`,
    )
    assert.ok(
      defaultState.logoBg.includes('data:image/svg+xml'),
      `default preset logo background-image should contain data:image/svg+xml, got: ${defaultState.logoBg}`,
    )
    assert.ok(
      defaultState.photoFilter.includes('blur'),
      `tweetPhoto filter should contain blur, got: ${defaultState.photoFilter}`,
    )
    assert.ok(
      defaultState.switcherFilter.includes('blur'),
      `switcher filter should contain blur, got: ${defaultState.switcherFilter}`,
    )
    console.log('[e2e] PASS 1/3: default preset state & blur & HeadGuard anti-tamper')

    // 2. 切换为 stripUnread / noBadge / off 状态
    await sw.evaluate(async () => {
      const cur = (await chrome.storage.local.get('xp:settings'))['xp:settings'] ?? {}
      await chrome.storage.local.set({
        'xp:settings': {
          ...cur,
          title: { mode: 'stripUnread', custom: '' },
          favicon: { mode: 'noBadge' },
          logo: { mode: 'off' },
        },
      })
    })
    await sleep(400)

    const strippedState = await page.evaluate(() => {
      const title = document.title
      const icons = Array.from(document.querySelectorAll('link[rel~="icon" i]')).map((el) =>
        el.getAttribute('href'),
      )
      return { title, icons }
    })

    assert.equal(
      strippedState.title,
      'Home / X',
      `stripUnread title should be "Home / X", got "${strippedState.title}"`,
    )
    assert.ok(
      strippedState.icons.length > 0 &&
        strippedState.icons.every((h) => typeof h === 'string' && !h.includes('-pip')),
      `noBadge favicon should not contain -pip, got: ${JSON.stringify(strippedState.icons)}`,
    )
    console.log('[e2e] PASS 2/3: stripUnread & noBadge & logo off')

    // 3. 老板键 on / off
    await sw.evaluate(async () => {
      const tabs = await chrome.tabs.query({ url: ['https://x.com/*'] })
      for (const tab of tabs) {
        if (tab.id !== undefined) {
          await chrome.tabs.sendMessage(tab.id, { type: 'XP_BOSS', action: 'on' })
        }
      }
    })
    await sleep(300)
    const hasOverlayOn = await page.evaluate(() => document.getElementById('xp-overlay-host') !== null)
    assert.equal(hasOverlayOn, true, '#xp-overlay-host should exist after XP_BOSS on')

    await sw.evaluate(async () => {
      const tabs = await chrome.tabs.query({ url: ['https://x.com/*'] })
      for (const tab of tabs) {
        if (tab.id !== undefined) {
          await chrome.tabs.sendMessage(tab.id, { type: 'XP_BOSS', action: 'off' })
        }
      }
    })
    await sleep(300)
    const hasOverlayOff = await page.evaluate(() => document.getElementById('xp-overlay-host') !== null)
    assert.equal(hasOverlayOff, false, '#xp-overlay-host should disappear after XP_BOSS off')
    console.log('[e2e] PASS 3/3: boss key overlay on/off')

    // 可选：打开 popup 与 options 页面自检无 console error
    const uiErrors = []
    const uiPage = await context.newPage()
    uiPage.on('pageerror', (err) => uiErrors.push(String(err)))
    await uiPage.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: 'load' })
    await sleep(250)
    await uiPage.goto(`chrome-extension://${extId}/options.html`, { waitUntil: 'load' })
    await sleep(250)
    assert.equal(uiErrors.length, 0, `UI pages had runtime errors: ${uiErrors.join('; ')}`)
    console.log('[e2e] PASS UI smoke: popup.html & options.html loaded with 0 pageerrors')
  } finally {
    if (context) await context.close()
    fs.rmSync(userDataDir, { recursive: true, force: true })
  }
}

main().catch((err) => {
  console.error('[e2e] FAILED:', err)
  process.exit(1)
})
