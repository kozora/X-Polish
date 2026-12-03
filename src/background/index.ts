import { X_MATCH_PATTERNS, isXUrl } from '../shared/hosts'
import type { BackgroundMessage } from '../shared/messages'
import { loadSettings } from '../shared/storage'

const onVisited = async (item: chrome.history.HistoryItem): Promise<void> => {
  if (!isXUrl(item.url)) return
  const s = await loadSettings()
  if (s.enabled && s.privacy.clearHistory && item.url) {
    await chrome.history.deleteUrl({ url: item.url })
  }
}

function attachHistory(): void {
  if (chrome.history && !chrome.history.onVisited.hasListener(onVisited)) {
    chrome.history.onVisited.addListener(onVisited)
  }
}

attachHistory()
chrome.permissions.onAdded.addListener(attachHistory)

async function handleBoss(action: 'toggle' | 'on' | 'off'): Promise<{ boss: boolean }> {
  const settings = await loadSettings()
  if (!settings.enabled) return { boss: false }

  const [xTabs, activeTabs] = await Promise.all([
    chrome.tabs.query({ url: X_MATCH_PATTERNS }),
    chrome.tabs.query({ active: true, lastFocusedWindow: true }),
  ])
  const activeTab = activeTabs[0]
  const activeIsX = activeTab?.id !== undefined && isXUrl(activeTab.url)

  let nextState: boolean
  if (action === 'on') {
    nextState = true
  } else if (action === 'off') {
    nextState = false
  } else {
    const probeTab = activeIsX ? activeTab : xTabs[0]
    let current = false
    if (probeTab?.id !== undefined) {
      try {
        const resp = (await chrome.tabs.sendMessage(probeTab.id, {
          type: 'XP_GET_STATE',
        })) as { boss?: boolean } | undefined
        current = Boolean(resp?.boss)
      } catch {
        current = false
      }
    }
    nextState = !current
  }

  const tasks: Promise<unknown>[] = []
  if (
    settings.bossKey.action === 'redirect' &&
    nextState &&
    activeIsX &&
    activeTab?.id !== undefined
  ) {
    tasks.push(
      chrome.tabs
        .update(activeTab.id, { url: settings.bossKey.redirectUrl })
        .catch(() => {}),
    )
    for (const tab of xTabs) {
      if (tab.id !== undefined && tab.id !== activeTab.id) {
        tasks.push(
          chrome.tabs
            .sendMessage(tab.id, { type: 'XP_BOSS', action: 'on' })
            .catch(() => {}),
        )
      }
    }
  } else {
    const cmd = nextState ? 'on' : 'off'
    for (const tab of xTabs) {
      if (tab.id !== undefined) {
        tasks.push(
          chrome.tabs
            .sendMessage(tab.id, { type: 'XP_BOSS', action: cmd })
            .catch(() => {}),
        )
      }
    }
  }

  await Promise.all(tasks)
  return { boss: nextState }
}

async function clearHistoryNow(): Promise<{ deleted: number } | { error: string }> {
  if (!chrome.history) {
    return { error: 'no-permission' }
  }

  const urls = new Set<string>()
  for (const domain of ['x.com', 'twitter.com']) {
    const items = await chrome.history.search({
      text: domain,
      startTime: 0,
      maxResults: 10000,
    })
    for (const item of items) {
      if (item.url && isXUrl(item.url)) {
        urls.add(item.url)
      }
    }
  }

  let deleted = 0
  for (const url of urls) {
    await chrome.history.deleteUrl({ url })
    deleted++
  }

  return { deleted }
}

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    void chrome.runtime.openOptionsPage()
  }
})

chrome.commands.onCommand.addListener((command) => {
  if (command === 'toggle-boss') {
    void handleBoss('toggle')
  }
})

chrome.runtime.onMessage.addListener((msg: BackgroundMessage, _sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return
  if (msg.type === 'XP_BOSS_ALL') {
    void handleBoss(msg.action).then(sendResponse)
    return true
  }
  if (msg.type === 'XP_CLEAR_HISTORY_NOW') {
    void clearHistoryNow().then(sendResponse)
    return true
  }
})
