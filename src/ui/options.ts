import { DEFAULT_SETTINGS } from '../shared/defaults'
import { PRESETS, presetIconUrl } from '../shared/presets'
import {
  isValidAssetDataUrl,
  loadAssets,
  loadIdentity,
  loadSettings,
  onStorageChange,
  replaceSettings,
  saveAssets,
  saveIdentity,
  saveSettings,
} from '../shared/storage'
import type { XPIdentity } from '../shared/types'
import { mountAssetPicker } from './assets-ui'
import { bindForm } from './bind'

function renderPresetGrid(container: HTMLElement): void {
  while (container.firstChild) {
    container.removeChild(container.firstChild)
  }

  for (const preset of PRESETS) {
    const label = document.createElement('label')
    label.className = 'preset-card'

    const radio = document.createElement('input')
    radio.type = 'radio'
    radio.name = 'presetId'
    radio.value = preset.id
    radio.setAttribute('data-key', 'disguise.presetId')
    label.appendChild(radio)

    const body = document.createElement('div')
    body.className = 'preset-card-body'

    const icon = document.createElement('img')
    icon.className = 'preset-card-icon'
    icon.src = presetIconUrl(preset.id)
    icon.alt = preset.label
    body.appendChild(icon)

    const nameEl = document.createElement('div')
    nameEl.className = 'preset-card-label'
    nameEl.textContent = preset.label
    body.appendChild(nameEl)

    const titleEl = document.createElement('div')
    titleEl.className = 'preset-card-title'
    titleEl.textContent = preset.title
    body.appendChild(titleEl)

    label.appendChild(body)
    container.appendChild(label)
  }
}

function formatMaskedHandle(id: XPIdentity | null): string {
  if (!id) return '尚未识别（打开 x.com 后自动识别）'
  const first = id.handle.charAt(0)
  return `已识别账号：@${first}***`
}

async function initOptions(): Promise<void> {
  // 1. 先渲染伪装预设单选卡片网格，再绑定表单
  const presetGrid = document.getElementById('presetGrid')
  if (presetGrid) {
    renderPresetGrid(presetGrid)
  }

  await bindForm(document)

  // 2. 挂载自定义图标上传器
  const faviconPicker = document.getElementById('faviconPicker')
  if (faviconPicker) {
    mountAssetPicker(faviconPicker, 'faviconDataUrl', { allowSvgPaste: false })
  }
  const logoPicker = document.getElementById('logoPicker')
  if (logoPicker) {
    mountAssetPicker(logoPicker, 'logoDataUrl', { allowSvgPaste: true })
  }

  // 3. 隐身浏览：自动清除历史（按需申请 history 权限）
  const clearHistoryEl = document.getElementById('clearHistoryToggle') as HTMLInputElement | null
  const historyStatus = document.getElementById('historyStatus')
  const setHistoryStatus = (msg: string, isError = false): void => {
    if (!historyStatus) return
    historyStatus.textContent = msg
    historyStatus.classList.toggle('is-error', isError)
  }

  const initialSettings = await loadSettings()
  if (clearHistoryEl) {
    clearHistoryEl.checked = initialSettings.privacy.clearHistory
  }

  clearHistoryEl?.addEventListener('change', () => {
    if (clearHistoryEl.checked) {
      void chrome.permissions
        .request({ permissions: ['history'] })
        .then(async (granted) => {
          if (granted) {
            await saveSettings({ privacy: { clearHistory: true } })
            setHistoryStatus('已开启：访问 x.com / twitter.com 后将自动从历史记录清除。')
          } else {
            clearHistoryEl.checked = false
            await saveSettings({ privacy: { clearHistory: false } })
            setHistoryStatus('未授予浏览器历史记录权限，已取消开启。', true)
          }
        })
        .catch(() => {
          clearHistoryEl.checked = false
          setHistoryStatus('申请权限失败。', true)
        })
    } else {
      void saveSettings({ privacy: { clearHistory: false } }).then(() => {
        setHistoryStatus('已关闭自动清理（不会撤销已有权限）。')
      })
    }
  })

  // 立即清除历史按钮
  const clearHistoryNowBtn = document.getElementById('clearHistoryNowBtn') as HTMLButtonElement | null
  clearHistoryNowBtn?.addEventListener('click', () => {
    setHistoryStatus('正在清除 X / Twitter 历史记录…')
    const runClear = async (): Promise<void> => {
      const resp = (await chrome.runtime.sendMessage({ type: 'XP_CLEAR_HISTORY_NOW' })) as
        | { deleted: number }
        | { error: string }
      if ('error' in resp && resp.error === 'no-permission') {
        const granted = await chrome.permissions.request({ permissions: ['history'] })
        if (!granted) {
          setHistoryStatus('未授予历史记录权限，无法清除。', true)
          return
        }
        const retry = (await chrome.runtime.sendMessage({ type: 'XP_CLEAR_HISTORY_NOW' })) as
          | { deleted: number }
          | { error: string }
        if ('deleted' in retry) {
          setHistoryStatus(`已清除 ${retry.deleted} 条 X / Twitter 浏览历史。`)
        } else {
          setHistoryStatus(`清除失败：${retry.error}`, true)
        }
      } else if ('deleted' in resp) {
        setHistoryStatus(`已清除 ${resp.deleted} 条 X / Twitter 浏览历史。`)
      } else {
        setHistoryStatus(`清除失败：${resp.error}`, true)
      }
    }
    void runClear().catch(() => {
      setHistoryStatus('清除历史时发生异常。', true)
    })
  })

  // 4. 老板键快捷键展示与修改
  const shortcutBadge = document.getElementById('optionsShortcutValue')
  if (shortcutBadge) {
    try {
      const cmds = await chrome.commands.getAll()
      const boss = cmds.find((c) => c.name === 'toggle-boss')
      shortcutBadge.textContent = boss?.shortcut || '未设置'
    } catch {
      shortcutBadge.textContent = '未设置'
    }
  }
  document.getElementById('optionsEditShortcutBtn')?.addEventListener('click', () => {
    void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })
  })

  // 5. 已识别账号信息 & 清除识别缓存
  const identityText = document.getElementById('identityStatusText')
  const clearIdentityBtn = document.getElementById('clearIdentityBtn') as HTMLButtonElement | null
  const renderIdentity = (id: XPIdentity | null): void => {
    if (identityText) {
      identityText.textContent = formatMaskedHandle(id)
    }
    if (clearIdentityBtn) {
      clearIdentityBtn.disabled = id === null
    }
  }
  renderIdentity(await loadIdentity())

  clearIdentityBtn?.addEventListener('click', () => {
    void saveIdentity(null).then(() => renderIdentity(null))
  })

  // 订阅外部存储变化
  onStorageChange((changes) => {
    if (changes.settings && clearHistoryEl) {
      clearHistoryEl.checked = changes.settings.privacy.clearHistory
    }
    if ('identity' in changes) {
      renderIdentity(changes.identity ?? null)
    }
  })

  // 6. 数据导出 / 导入 / 恢复默认
  const dataStatus = document.getElementById('dataStatus')
  const setDataStatus = (msg: string, isError = false): void => {
    if (!dataStatus) return
    dataStatus.textContent = msg
    dataStatus.classList.toggle('is-error', isError)
  }

  document.getElementById('exportBtn')?.addEventListener('click', () => {
    void (async () => {
      const [settings, assets] = await Promise.all([loadSettings(), loadAssets()])
      const payload = JSON.stringify({ settings, assets }, null, 2)
      const blob = new Blob([payload], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'x-polish-backup.json'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      setDataStatus('已导出备份文件 x-polish-backup.json。')
    })()
  })

  const importInput = document.getElementById('importFileInput') as HTMLInputElement | null
  importInput?.addEventListener('change', () => {
    const file = importInput.files?.[0]
    importInput.value = ''
    if (!file) return
    void file
      .text()
      .then(async (text) => {
        let parsed: unknown
        try {
          parsed = JSON.parse(text)
        } catch {
          setDataStatus('导入失败：JSON 格式不正确。', true)
          return
        }
        if (typeof parsed !== 'object' || parsed === null) {
          setDataStatus('导入失败：备份文件内容无效。', true)
          return
        }
        const record = parsed as Record<string, unknown>
        await replaceSettings(record.settings)

        const rawAssets =
          typeof record.assets === 'object' && record.assets !== null
            ? (record.assets as Record<string, unknown>)
            : {}
        const dropped: string[] = []
        let faviconDataUrl: string | null = null
        let logoDataUrl: string | null = null

        if (rawAssets.faviconDataUrl != null) {
          if (isValidAssetDataUrl(rawAssets.faviconDataUrl)) {
            faviconDataUrl = rawAssets.faviconDataUrl
          } else {
            dropped.push('自定义标签页图标')
          }
        }
        if (rawAssets.logoDataUrl != null) {
          if (isValidAssetDataUrl(rawAssets.logoDataUrl)) {
            logoDataUrl = rawAssets.logoDataUrl
          } else {
            dropped.push('自定义网页 Logo')
          }
        }

        await saveAssets({ faviconDataUrl, logoDataUrl })
        if (dropped.length > 0) {
          setDataStatus(`配置已导入，但丢弃了不合法的资源：${dropped.join('、')}。`, true)
        } else {
          setDataStatus('配置与自定义资源已成功导入。')
        }
      })
      .catch(() => {
        setDataStatus('导入失败：无法读取文件。', true)
      })
  })

  document.getElementById('resetBtn')?.addEventListener('click', () => {
    if (!window.confirm('确定要恢复全部默认设置，并清空自定义图标与账号识别缓存吗？')) {
      return
    }
    void (async () => {
      await replaceSettings(DEFAULT_SETTINGS)
      await saveAssets({ faviconDataUrl: null, logoDataUrl: null })
      await saveIdentity(null)
      setDataStatus('已恢复全部默认设置。')
    })()
  })
}

void initOptions()
