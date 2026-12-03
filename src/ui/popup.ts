import { isXUrl } from '../shared/hosts'
import { PRESETS } from '../shared/presets'
import { loadSettings, onStorageChange, saveSettings } from '../shared/storage'
import type { XPSettings } from '../shared/types'
import { bindForm } from './bind'

function isDisguiseActive(s: XPSettings): boolean {
  return (
    s.title.mode === 'preset' ||
    s.title.mode === 'custom' ||
    s.favicon.mode === 'preset' ||
    s.favicon.mode === 'custom' ||
    s.logo.mode === 'preset' ||
    s.logo.mode === 'custom'
  )
}

async function initPopup(): Promise<void> {
  // 1. 动态填充预设下拉选项
  const presetSelect = document.getElementById('presetSelect') as HTMLSelectElement | null
  if (presetSelect) {
    for (const preset of PRESETS) {
      const opt = document.createElement('option')
      opt.value = preset.id
      opt.textContent = `${preset.label} · ${preset.title}`
      presetSelect.appendChild(opt)
    }
  }

  // 2. 绑定所有带 data-key 的表单控件
  await bindForm(document)

  // 3. 老板键按钮与当前状态
  const bossBtn = document.getElementById('bossBtn') as HTMLButtonElement | null
  const updateBossBtn = (boss: boolean): void => {
    if (!bossBtn) return
    bossBtn.textContent = boss ? '🛡 恢复页面' : '🛡 立即伪装'
    bossBtn.classList.toggle('is-active', boss)
  }

  // 检查当前活动标签是否为 x.com，顺便探测当前 boss 状态
  const notXNotice = document.getElementById('notXNotice')
  try {
    const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
    const onX = isXUrl(activeTab?.url)
    if (notXNotice) {
      notXNotice.hidden = onX
    }
    if (onX && activeTab?.id !== undefined) {
      const state = (await chrome.tabs
        .sendMessage(activeTab.id, { type: 'XP_GET_STATE' })
        .catch(() => null)) as { boss?: boolean } | null
      updateBossBtn(Boolean(state?.boss))
    }
  } catch {
    // 忽略标签查询异常
  }

  bossBtn?.addEventListener('click', () => {
    void chrome.runtime
      .sendMessage({ type: 'XP_BOSS_ALL', action: 'toggle' })
      .then((resp: { boss?: boolean } | undefined) => {
        updateBossBtn(Boolean(resp?.boss))
      })
      .catch(() => {})
  })

  // 4. 快捷键显示与修改链接
  const shortcutValue = document.getElementById('shortcutValue')
  if (shortcutValue) {
    try {
      const commands = await chrome.commands.getAll()
      const bossCmd = commands.find((c) => c.name === 'toggle-boss')
      shortcutValue.textContent = bossCmd?.shortcut || '未设置'
    } catch {
      shortcutValue.textContent = '未设置'
    }
  }

  document.getElementById('editShortcutLink')?.addEventListener('click', (e) => {
    e.preventDefault()
    void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })
  })

  // 5. 组合开关：标签页与 Logo 伪装
  const disguiseToggle = document.getElementById('disguiseToggle') as HTMLInputElement | null
  const syncDisguiseToggle = (s: XPSettings): void => {
    if (disguiseToggle) {
      disguiseToggle.checked = isDisguiseActive(s)
    }
  }

  let latestSettings = await loadSettings()
  syncDisguiseToggle(latestSettings)

  onStorageChange((changes) => {
    if (changes.settings) {
      latestSettings = changes.settings
      syncDisguiseToggle(latestSettings)
    }
  })

  disguiseToggle?.addEventListener('change', () => {
    const checked = disguiseToggle.checked
    if (checked) {
      void saveSettings({
        title: { mode: latestSettings.title.mode === 'custom' ? 'custom' : 'preset' },
        favicon: { mode: latestSettings.favicon.mode === 'custom' ? 'custom' : 'preset' },
        logo: { mode: latestSettings.logo.mode === 'custom' ? 'custom' : 'preset' },
      })
    } else {
      void saveSettings({
        title: { mode: 'stripUnread' },
        favicon: { mode: 'noBadge' },
        logo: { mode: 'off' },
      })
    }
  })

  // 6. 打开全部设置
  document.getElementById('openOptionsBtn')?.addEventListener('click', () => {
    void chrome.runtime.openOptionsPage()
  })
}

void initPopup()
