import { DEFAULT_ASSETS, DEFAULT_SETTINGS } from '../shared/defaults'
import type { ContentMessage } from '../shared/messages'
import { getPreset } from '../shared/presets'
import {
  loadAssets,
  loadIdentity,
  loadSettings,
  onStorageChange,
  saveIdentity,
} from '../shared/storage'
import type { XPAssets, XPIdentity, XPSettings } from '../shared/types'
import { ActivityMonitor } from './activity'
import { buildDynamicCss } from './css-builder'
import { computeFavicon } from './favicon'
import { HeadGuard } from './head-guard'
import { IdentityWatcher } from './identity'
import { Overlay } from './overlay'
import { computeTitle } from './title'

function boot(): void {
  if (document.documentElement.hasAttribute('data-xp-booted')) return
  document.documentElement.setAttribute('data-xp-booted', '1')

  const styleEl = document.createElement('style')
  styleEl.id = 'xp-dynamic'
  document.documentElement.appendChild(styleEl)

  const guard = new HeadGuard()
  guard.start()

  const state: {
    settings: XPSettings
    assets: XPAssets
    identity: XPIdentity | null
    boss: boolean
  } = {
    settings: DEFAULT_SETTINGS,
    assets: DEFAULT_ASSETS,
    identity: null,
    boss: false,
  }

  const getPresetInfo = () => {
    const preset = getPreset(state.settings.disguise.presetId)
    return { preset, title: preset.title }
  }

  const overlay = new Overlay({
    onDismissRequest: (reason) => {
      if (reason === 'boss') {
        setBoss(false)
      } else {
        overlay.hide(reason)
      }
    },
  })

  const activity = new ActivityMonitor(overlay, getPresetInfo)

  function render(): void {
    if (!state.settings.enabled && state.boss) {
      setBoss(false)
      return
    }

    const css = buildDynamicCss(state)
    if (styleEl.textContent !== css) {
      styleEl.textContent = css
    }

    guard.setDesired({
      title: (orig) => computeTitle(orig, state.settings, state.identity, state.boss),
      favicon: computeFavicon(state.settings, state.assets, state.boss),
    })

    activity.configure(state.settings.privacy, state.settings.enabled)
    overlay.setRequireClick(state.settings.privacy.requireClickToUnmask)

    if (overlay.isVisible()) {
      const { preset, title } = getPresetInfo()
      overlay.update(preset, title)
    }
  }

  function setBoss(v: boolean): void {
    const next = v && state.settings.enabled
    state.boss = next
    if (next) {
      const { preset, title } = getPresetInfo()
      overlay.show('boss', preset, title)
      if (state.settings.bossKey.muteMedia) {
        const videos = document.querySelectorAll('video')
        for (const vid of videos) {
          try {
            vid.pause()
          } catch {
            // 忽略媒体暂停异常
          }
        }
      }
    } else {
      overlay.hide('boss')
    }
    render()
  }

  void (async () => {
    try {
      const [settings, assets, identity] = await Promise.all([
        loadSettings(),
        loadAssets(),
        loadIdentity(),
      ])
      state.settings = settings
      state.assets = assets
      state.identity = identity
    } catch {
      // 读取失败时使用默认值
    } finally {
      render()
      document.documentElement.setAttribute('data-xp-ready', '1')
    }
  })()

  onStorageChange((changes) => {
    if (changes.settings) state.settings = changes.settings
    if (changes.assets) state.assets = changes.assets
    if ('identity' in changes) state.identity = changes.identity ?? null
    render()
  })

  new IdentityWatcher((id) => {
    const cur = state.identity
    if (
      !cur ||
      cur.handle.toLowerCase() !== id.handle.toLowerCase() ||
      cur.displayName !== id.displayName
    ) {
      void saveIdentity({ ...id, detectedAt: Date.now() })
    }
  }).start()

  chrome.runtime.onMessage.addListener(
    (msg: ContentMessage, _sender, sendResponse) => {
      if (!msg || typeof msg !== 'object') return
      if (msg.type === 'XP_BOSS') {
        const next =
          msg.action === 'on' ? true : msg.action === 'off' ? false : !state.boss
        setBoss(next)
        sendResponse({ boss: state.boss })
      } else if (msg.type === 'XP_GET_STATE') {
        sendResponse({ boss: state.boss })
      }
    },
  )
}

boot()
