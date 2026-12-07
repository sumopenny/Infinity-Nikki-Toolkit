import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { readLocalStorage, writeLocalStorage } from '../utils/localStorage'
import { REDEEM_CODES_REFRESH_MS, useRedeemCodes } from './useRedeemCodes'

type NoticeCode = { id: string; expiresAt: string | null }
const seenKey = 'nikki-seen-codes'
const revision = ref(0)
const sessionSeen = new Set<string>()

function readIds(key: string): string[] {
  try {
    const value: unknown = JSON.parse(readLocalStorage(key) || '[]')
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function markRedeemCodesSeen(codes: NoticeCode[]) {
  const now = Date.now()
  for (const code of codes) {
    if (!code.expiresAt || Date.parse(code.expiresAt) > now) sessionSeen.add(code.id)
  }
  writeLocalStorage(seenKey, JSON.stringify([...new Set([...readIds(seenKey), ...sessionSeen])]))
  revision.value++
}

export function useRedeemCodeNotice() {
  const { codes, load } = useRedeemCodes()
  const now = ref(Date.now())
  let timer: ReturnType<typeof setInterval>
  let lastAttempt = 0
  const count = computed(() => {
    void revision.value
    const seen = new Set([...readIds(seenKey), ...sessionSeen, ...readIds('nikki-claimed-codes')])
    return codes.value.filter(
      (code) => !seen.has(code.id) && (!code.expiresAt || Date.parse(code.expiresAt) > now.value)
    ).length
  })
  async function refresh() {
    if (document.visibilityState === 'hidden') return
    lastAttempt = Date.now()
    await load()
    now.value = Date.now()
  }
  function tick() {
    now.value = Date.now()
    revision.value++
    if (now.value - lastAttempt >= REDEEM_CODES_REFRESH_MS) void refresh()
  }
  function storageChanged(event: StorageEvent) {
    if (!event.key || event.key === seenKey || event.key === 'nikki-claimed-codes') revision.value++
  }
  onMounted(() => {
    void refresh()
    timer = setInterval(tick, 30000)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('storage', storageChanged)
  })
  onBeforeUnmount(() => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', tick)
    window.removeEventListener('storage', storageChanged)
  })
  return count
}
