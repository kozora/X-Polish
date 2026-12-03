// 唯一允许出现 data-testid 的选择器注册表；X.com DOM 改版时只需更新本文件
export const SEL = {
  /** 侧边栏左下角账号切换按钮 */
  switcher: '[data-testid="SideNav_AccountSwitcher_Button"]',
  /** 移动端顶部个人头像入口 */
  mobileProfile: '[data-testid="DashButton_ProfileIcon_Link"]',
  /** 左侧导航栏个人主页链接 */
  profileNavLink: 'a[data-testid="AppTabBar_Profile_Link"]',
  /** 任意用户头像容器（前缀匹配） */
  avatarAny: '[data-testid^="UserAvatar-Container-"]',
  /** 推文/卡片中的用户名区域 */
  userName: '[data-testid="User-Name"]',
  /** 个人主页头部用户名区域 */
  profileUserName: '[data-testid="UserName"]',
  /** 个人主页头部元信息（地区/链接/加入时间等） */
  profileItems: '[data-testid="UserProfileHeader_Items"]',
  /** 主内容列 */
  primaryColumn: '[data-testid="primaryColumn"]',
  /** 右侧边栏 */
  sidebar: '[data-testid="sidebarColumn"]',
  /** 导航栏未读消息角标 */
  navBadges: 'nav[role="navigation"] [aria-live="polite"]',
  /** 蓝标/认证徽章图标 */
  verified: '[data-testid="icon-verified"]',
  /** 推文及卡片媒体区域 */
  media: [
    '[data-testid="tweetPhoto"]',
    '[data-testid="videoPlayer"]',
    '[data-testid="videoComponent"]',
    '[data-testid="card.layoutLarge.media"]',
    '[data-testid="card.layoutSmall.media"]',
    'a[href$="/header_photo"]',
  ],
  /** 推文正文、简介与私信文本 */
  text: [
    '[data-testid="tweetText"]',
    '[data-testid="UserDescription"]',
    '[data-testid="messageEntry"]',
  ],
  /** 顶部/侧边栏 X 品牌 Logo 链接 */
  logo: [
    'header[role="banner"] h1[role="heading"] a[href="/home"]',
    'header[role="banner"] a[aria-label="X"][href="/home"]',
  ],
  /** X.com 首屏加载占位 Logo 容器 */
  splash: '#placeholder',
} as const

/** 指定 handle 的用户头像容器选择器 */
export const avatarOf = (h: string): string => `[data-testid="UserAvatar-Container-${h}"]`

/** 指向指定 handle 主页（或子路径）的链接选择器（大小写不敏感） */
export const linkTo = (h: string, suffix = ''): string => `a[href="/${h}${suffix}" i]`
