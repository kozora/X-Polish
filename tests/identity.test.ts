// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { detectIdentity } from '../src/content/identity'

describe('detectIdentity', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('detects handle from profile nav link and displayName from switcher spans', () => {
    document.body.innerHTML = `
      <a data-testid="AppTabBar_Profile_Link" href="/alice">Profile</a>
      <button data-testid="SideNav_AccountSwitcher_Button">
        <div data-testid="UserAvatar-Container-alice"></div>
        <div>
          <span>Alice 🌸</span>
          <span>@alice</span>
        </div>
      </button>
    `
    expect(detectIdentity(document)).toEqual({
      handle: 'alice',
      displayName: 'Alice 🌸',
    })
  })

  it('falls back to avatar container testid when profile link is absent', () => {
    document.body.innerHTML = `
      <button data-testid="SideNav_AccountSwitcher_Button">
        <div data-testid="UserAvatar-Container-bob_42"></div>
        <div>
          <span><span>Bob</span></span>
          <span>@bob_42</span>
        </div>
      </button>
    `
    expect(detectIdentity(document)).toEqual({
      handle: 'bob_42',
      displayName: 'Bob',
    })
  })

  it('returns null when handle is invalid or missing', () => {
    document.body.innerHTML = `
      <a data-testid="AppTabBar_Profile_Link" href="/invalid&quot;handle">Profile</a>
      <button data-testid="SideNav_AccountSwitcher_Button">
        <div data-testid="UserAvatar-Container-too_long_handle_123456"></div>
      </button>
    `
    expect(detectIdentity(document)).toBeNull()
  })
})
