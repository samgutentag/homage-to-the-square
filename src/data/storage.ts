/** Best-effort localStorage JSON: private mode, quota and bad data all read as "nothing saved". */

export const readJSON = <T>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export const writeJSON = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Quota or private mode: persistence only speeds up the next load.
  }
}

export const removeKey = (key: string): void => {
  try {
    localStorage.removeItem(key)
  } catch {
    // Same as above.
  }
}

/**
 * A capped least-recently-used set of JSON entries, tracked by one index key, so a
 * family of caches can't grow past `max` entries however it's used.
 */
export const lruCache = <T>(indexKey: string, max: number) => {
  const index = () => readJSON<string[]>(indexKey) ?? []
  const touch = (key: string) => {
    const keys = [...index().filter((k) => k !== key), key]
    while (keys.length > max) removeKey(keys.shift()!)
    writeJSON(indexKey, keys)
  }
  return {
    get: (key: string): T | null => {
      const value = readJSON<T>(key)
      if (value != null) touch(key)
      return value
    },
    put: (key: string, value: T): void => {
      touch(key)
      writeJSON(key, value)
    },
  }
}
