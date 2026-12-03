export type PresetId = 'docs' | 'sheets' | 'mail' | 'calendar' | 'board' | 'wiki' | 'blank'
export type AccountHideMode = 'blur' | 'hidden'
export type TitleMode = 'off' | 'stripUnread' | 'preset' | 'custom'
export type FaviconMode = 'off' | 'noBadge' | 'preset' | 'custom'
export type LogoMode = 'off' | 'hide' | 'preset' | 'custom'
export type BossAction = 'overlay' | 'redirect'
export type OverlayReason = 'boss' | 'blur' | 'idle'
export type OverlayBody = 'doc' | 'sheet' | 'list' | 'blank'

export interface XPSettings {
  schemaVersion: 1
  enabled: boolean
  privacy: {
    blurMedia: boolean
    blurAvatars: boolean
    blurText: boolean
    blurStrength: number // 整数 px
    revealOnHover: boolean
    maskOnBlur: boolean // 失焦遮罩
    idleMaskSeconds: number // 0 = 关闭
    requireClickToUnmask: boolean
    stealthTheme: boolean // 低调模式（灰度）
    stealthHideSidebar: boolean
    clearHistory: boolean // 需要可选权限 history
  }
  bossKey: {
    action: BossAction
    redirectUrl: string
    muteMedia: boolean
  }
  account: {
    enabled: boolean
    mode: AccountHideMode
    hideSwitcher: boolean
    hideAvatar: boolean
    hideIdentity: boolean
    hideBadges: boolean
    hideOwnProfileHeader: boolean
    scrubTitle: boolean
  }
  disguise: {
    presetId: PresetId
  }
  title: {
    mode: TitleMode
    custom: string
  }
  favicon: {
    mode: FaviconMode
  }
  logo: {
    mode: LogoMode
  }
}

export interface XPAssets {
  faviconDataUrl: string | null
  logoDataUrl: string | null
}

export interface XPIdentity {
  handle: string
  displayName: string
  detectedAt: number
}

export interface Preset {
  id: PresetId
  label: string
  title: string
  svg: string
  body: OverlayBody
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K]
}
