import {
  getByPath,
  loadSettings,
  onStorageChange,
  saveSettings,
  setByPath,
} from '../shared/storage'
import type { DeepPartial, XPSettings } from '../shared/types'

type FormControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

function updateRangeOutput(input: HTMLInputElement): void {
  if (!input.hasAttribute('data-show-value')) return
  const next = input.nextElementSibling
  const output =
    next && next.tagName === 'OUTPUT'
      ? (next as HTMLOutputElement)
      : input.parentElement?.querySelector<HTMLOutputElement>('output')
  if (output) {
    const suffix = input.getAttribute('data-unit') ?? ''
    output.textContent = `${input.value}${suffix}`
  }
}

function writeControl(el: FormControl, value: unknown): void {
  if (el instanceof HTMLInputElement) {
    if (el.type === 'checkbox') {
      el.checked = Boolean(value)
      return
    }
    if (el.type === 'radio') {
      el.checked = el.value === String(value ?? '')
      return
    }
    if (el.type === 'range') {
      el.valueAsNumber = Number(value ?? 0)
      updateRangeOutput(el)
      return
    }
    if (el.type === 'number') {
      el.value = String(value ?? 0)
      return
    }
    el.value = String(value ?? '')
    return
  }
  el.value = String(value ?? '')
}

function readControl(el: FormControl): unknown {
  if (el instanceof HTMLInputElement) {
    if (el.type === 'checkbox') return el.checked
    if (el.type === 'radio') return el.value
    if (el.type === 'range') return el.valueAsNumber
    if (el.type === 'number') {
      const trimmed = el.value.trim()
      if (trimmed === '') return 0
      return Number(trimmed)
    }
    return el.value
  }
  return el.value
}

function updateVisibility(root: ParentNode, settings: XPSettings): void {
  const nodes = root.querySelectorAll<HTMLElement>('[data-visible-when]')
  for (const el of nodes) {
    const expr = el.getAttribute('data-visible-when') ?? ''
    const eqIdx = expr.indexOf('=')
    if (eqIdx <= 0) continue
    const path = expr.slice(0, eqIdx).trim()
    const allowed = expr
      .slice(eqIdx + 1)
      .split('|')
      .map((s) => s.trim())
    const current = String(getByPath(settings, path) ?? '')
    el.hidden = !allowed.includes(current)
  }
}

export async function bindForm(root: ParentNode): Promise<void> {
  const controls = Array.from(
    root.querySelectorAll<FormControl>('input[data-key], select[data-key], textarea[data-key]'),
  )
  const timers = new WeakMap<FormControl, ReturnType<typeof setTimeout>>()

  const applyAll = (settings: XPSettings, skipFocused: boolean): void => {
    for (const el of controls) {
      const key = el.getAttribute('data-key')
      if (!key) continue
      if (
        skipFocused &&
        document.activeElement === el &&
        !(el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio'))
      ) {
        continue
      }
      writeControl(el, getByPath(settings, key))
    }
    updateVisibility(root, settings)
  }

  const commit = async (el: FormControl, key: string): Promise<void> => {
    const patch = setByPath({}, key, readControl(el)) as DeepPartial<XPSettings>
    const saved = await saveSettings(patch)
    const normalized = getByPath(saved, key)
    if (document.activeElement !== el || el instanceof HTMLInputElement && el.type === 'range') {
      writeControl(el, normalized)
    } else if (el instanceof HTMLInputElement && el.type === 'checkbox') {
      writeControl(el, normalized)
    }
    updateVisibility(root, saved)
  }

  const initial = await loadSettings()
  applyAll(initial, false)

  for (const el of controls) {
    const key = el.getAttribute('data-key')
    if (!key) continue

    if (el instanceof HTMLSelectElement) {
      el.addEventListener('change', () => {
        void commit(el, key)
      })
    } else if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
      el.addEventListener('change', () => {
        if (el.type === 'radio' && !el.checked) return
        void commit(el, key)
      })
    } else if (el instanceof HTMLInputElement && el.type === 'range') {
      el.addEventListener('input', () => {
        updateRangeOutput(el)
        void commit(el, key)
      })
    } else {
      el.addEventListener('input', () => {
        const prev = timers.get(el)
        if (prev) clearTimeout(prev)
        timers.set(
          el,
          setTimeout(() => {
            timers.delete(el)
            void commit(el, key)
          }, 300),
        )
      })
      el.addEventListener('blur', () => {
        const prev = timers.get(el)
        if (prev) {
          clearTimeout(prev)
          timers.delete(el)
        }
        void commit(el, key)
      })
    }
  }

  onStorageChange((changes) => {
    if (changes.settings) {
      applyAll(changes.settings, true)
    }
  })
}
