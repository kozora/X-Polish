type StorageChangeListener = (
  changes: Record<string, chrome.storage.StorageChange>,
  areaName: string,
) => void

export interface ChromeMockHandle {
  store: Map<string, unknown>
  reset: () => void
  emitChange: (changes: Record<string, chrome.storage.StorageChange>, areaName?: string) => void
}

export function installChromeMock(): ChromeMockHandle {
  const store = new Map<string, unknown>()
  const listeners = new Set<StorageChangeListener>()

  const emitChange = (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName = 'local',
  ): void => {
    for (const fn of [...listeners]) {
      fn(changes, areaName)
    }
  }

  const local = {
    async get(keys?: string | string[] | Record<string, unknown> | null): Promise<Record<string, unknown>> {
      const out: Record<string, unknown> = {}
      if (keys == null) {
        for (const [k, v] of store.entries()) {
          out[k] = structuredClone(v)
        }
        return out
      }
      if (typeof keys === 'string') {
        if (store.has(keys)) out[keys] = structuredClone(store.get(keys))
        return out
      }
      if (Array.isArray(keys)) {
        for (const k of keys) {
          if (store.has(k)) out[k] = structuredClone(store.get(k))
        }
        return out
      }
      for (const [k, defVal] of Object.entries(keys)) {
        out[k] = store.has(k) ? structuredClone(store.get(k)) : defVal
      }
      return out
    },
    async set(items: Record<string, unknown>): Promise<void> {
      const changes: Record<string, chrome.storage.StorageChange> = {}
      for (const [k, v] of Object.entries(items)) {
        const oldValue = store.has(k) ? structuredClone(store.get(k)) : undefined
        const newValue = structuredClone(v)
        store.set(k, newValue)
        changes[k] = { oldValue, newValue }
      }
      if (Object.keys(changes).length > 0) {
        emitChange(changes, 'local')
      }
    },
    async remove(keys: string | string[]): Promise<void> {
      const list = Array.isArray(keys) ? keys : [keys]
      const changes: Record<string, chrome.storage.StorageChange> = {}
      for (const k of list) {
        if (store.has(k)) {
          const oldValue = structuredClone(store.get(k))
          store.delete(k)
          changes[k] = { oldValue, newValue: undefined }
        }
      }
      if (Object.keys(changes).length > 0) {
        emitChange(changes, 'local')
      }
    },
    async clear(): Promise<void> {
      const changes: Record<string, chrome.storage.StorageChange> = {}
      for (const [k, v] of store.entries()) {
        changes[k] = { oldValue: structuredClone(v), newValue: undefined }
      }
      store.clear()
      if (Object.keys(changes).length > 0) {
        emitChange(changes, 'local')
      }
    },
  }

  const onChanged = {
    addListener(fn: StorageChangeListener): void {
      listeners.add(fn)
    },
    removeListener(fn: StorageChangeListener): void {
      listeners.delete(fn)
    },
    hasListener(fn: StorageChangeListener): boolean {
      return listeners.has(fn)
    },
  }

  ;(globalThis as unknown as { chrome: unknown }).chrome = {
    storage: {
      local,
      onChanged,
    },
  }

  return {
    store,
    reset() {
      store.clear()
      listeners.clear()
    },
    emitChange,
  }
}
