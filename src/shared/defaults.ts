import type { XPAssets, XPSettings } from './types'

export const DEFAULT_SETTINGS: XPSettings = {
  schemaVersion: 1,
  enabled: true,
  privacy: {
    blurMedia: true,
    blurAvatars: false,
    blurText: false,
    blurStrength: 16,
    revealOnHover: true,
    maskOnBlur: false,
    idleMaskSeconds: 0,
    requireClickToUnmask: false,
    stealthTheme: false,
    stealthHideSidebar: false,
    clearHistory: false,
  },
  bossKey: {
    action: 'overlay',
    redirectUrl: 'https://www.google.com/',
    muteMedia: true,
  },
  account: {
    enabled: true,
    mode: 'blur',
    hideSwitcher: true,
    hideAvatar: true,
    hideIdentity: true,
    hideBadges: true,
    hideOwnProfileHeader: true,
    scrubTitle: true,
  },
  disguise: {
    presetId: 'docs',
  },
  title: {
    mode: 'preset',
    custom: '',
  },
  favicon: {
    mode: 'preset',
  },
  logo: {
    mode: 'preset',
  },
}

export const DEFAULT_ASSETS: XPAssets = {
  faviconDataUrl: null,
  logoDataUrl: null,
}
