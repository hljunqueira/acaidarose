const CHANNEL_NAME = 'acai_site_config_sync'
const STORAGE_KEY = 'acai_site_config_updated_at'

export function notifySiteConfigUpdated(version?: number): void {
  if (typeof window === 'undefined') return
  const payload = { version: version || Date.now(), ts: Date.now() }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME)
      ch.postMessage(payload)
      ch.close()
    }
  } catch {}
  try {
    localStorage.setItem(STORAGE_KEY, String(payload.ts))
  } catch {}
}

export function subscribeSiteConfigSync(onUpdate: () => void): () => void {
  if (typeof window === 'undefined') return () => {}

  let ch: BroadcastChannel | null = null
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(CHANNEL_NAME)
      ch.onmessage = () => onUpdate()
    }
  } catch {}

  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) onUpdate()
  }

  const onVisibility = () => {
    if (document.visibilityState === 'visible') onUpdate()
  }

  window.addEventListener('storage', onStorage)
  document.addEventListener('visibilitychange', onVisibility)

  return () => {
    try {
      ch?.close()
    } catch {}
    window.removeEventListener('storage', onStorage)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
