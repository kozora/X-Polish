import { presetIconUrl } from '../shared/presets'
import { HANDLE_RE } from '../shared/storage'
import type { XPAssets, XPIdentity, XPSettings } from '../shared/types'
import { SEL, avatarOf, linkTo } from './selectors'

export interface CssInput {
  settings: XPSettings
  assets: XPAssets
  identity: XPIdentity | null
  boss: boolean
}

export function cssUrl(u: string): string {
  const escaped = u
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\d ')
    .replace(/\n/g, '\\a ')
  return `url("${escaped}")`
}

export function buildDynamicCss(i: CssInput): string {
  const { settings: s, assets, identity, boss } = i
  if (!s.enabled) return ''

  const H = identity && HANDLE_RE.test(identity.handle) ? identity.handle : null
  const rules: string[] = []

  // 1. 模糊强度变量
  rules.push(`:root{--xp-blur:${s.privacy.blurStrength}px}`)

  // 2. 媒体模糊
  if (s.privacy.blurMedia) {
    const mediaSel = `:is(${SEL.media.join(',')})`
    rules.push(`${mediaSel}{filter:blur(var(--xp-blur))!important;transition:filter .15s ease!important}`)
    if (s.privacy.revealOnHover) {
      rules.push(`${mediaSel}:hover{filter:none!important}`)
    }
  }

  // 3. 头像模糊
  if (s.privacy.blurAvatars) {
    rules.push(
      `${SEL.avatarAny}{filter:blur(var(--xp-blur))!important;transition:filter .15s ease!important}`,
    )
    if (s.privacy.revealOnHover) {
      rules.push(`${SEL.avatarAny}:hover{filter:none!important}`)
    }
  }

  // 4. 正文模糊
  if (s.privacy.blurText) {
    const textSel = `:is(${SEL.text.join(',')})`
    rules.push(`${textSel}{filter:blur(var(--xp-blur))!important;transition:filter .15s ease!important}`)
    if (s.privacy.revealOnHover) {
      rules.push(`${textSel}:hover{filter:none!important}`)
    }
  }

  // 5. 隐藏账号信息
  if (s.account.enabled) {
    const hideDecl =
      s.account.mode === 'blur' ? 'filter:blur(8px)!important;' : 'visibility:hidden!important;'

    if (s.account.hideSwitcher) {
      rules.push(`${SEL.switcher},${SEL.mobileProfile},${SEL.profileNavLink}{${hideDecl}}`)
    }
    if (s.account.hideAvatar && H) {
      rules.push(`${avatarOf(H)}{${hideDecl}}`)
    }
    if (s.account.hideIdentity && H) {
      rules.push(`${SEL.userName} ${linkTo(H)}{${hideDecl}}`)
    }
    if (s.account.hideBadges) {
      rules.push(`${SEL.navBadges}{display:none!important}`)
      if (H) {
        rules.push(`${SEL.userName}:has(${linkTo(H)}) ${SEL.verified}{${hideDecl}}`)
      }
    }
    if (s.account.hideOwnProfileHeader && H) {
      const userDescSel = SEL.text[1]
      rules.push(
        `${SEL.primaryColumn}:has(${linkTo(H, '/header_photo')}) :is(${SEL.profileUserName},${SEL.profileItems},${userDescSel},${linkTo(H, '/photo')},${linkTo(H, '/header_photo')}){${hideDecl}}`,
      )
    }
  }

  // 6. 低调模式
  if (s.privacy.stealthTheme) {
    rules.push('html{filter:grayscale(1) contrast(.92)!important}')
  }
  if (s.privacy.stealthHideSidebar) {
    rules.push(`${SEL.sidebar}{display:none!important}`)
  }

  // 7. 替换网页 Logo
  const effectiveLogoMode = boss ? 'preset' : s.logo.mode
  if (effectiveLogoMode !== 'off') {
    const logoSel = `:is(${SEL.logo.join(',')})`
    rules.push(`${logoSel} svg{opacity:0!important}`)
    rules.push(`${SEL.splash} svg{opacity:0!important}`)

    if (effectiveLogoMode === 'preset' || effectiveLogoMode === 'custom') {
      const fallbackUrl = presetIconUrl(s.disguise.presetId)
      const url = effectiveLogoMode === 'custom' ? (assets.logoDataUrl ?? fallbackUrl) : fallbackUrl
      const bgUrl = cssUrl(url)
      rules.push(
        `${logoSel}{background-image:${bgUrl}!important;background-repeat:no-repeat!important;background-position:center!important;background-size:30px 30px!important}`,
      )
      rules.push(
        `${SEL.splash}{background-image:${bgUrl}!important;background-repeat:no-repeat!important;background-position:center!important;background-size:72px 72px!important}`,
      )
    }
  }

  // 8. 老板键状态锁滚动
  if (boss) {
    rules.push('html,body{overflow:hidden!important}')
  }

  return rules.join('\n')
}
