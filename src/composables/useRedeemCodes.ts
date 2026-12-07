import { computed, ref } from 'vue'

export type RedeemCode = {
  id: string
  code: string
  rewardsText: string
  expiresAt: string | null
}
type Catalog = { codes: RedeemCode[]; stale: boolean; dataUpdatedAt: string }
export const REDEEM_CODES_REFRESH_MS = 5 * 60 * 1000

// One store per browser page. Components do not own or abort the shared request.
export function createRedeemCodesStore() {
  const catalog = ref<Catalog | null>(null)
  const loading = ref(false)
  const error = ref('')
  let fetchedAt: number | null = null
  let pending: Promise<boolean> | null = null

  function load(force = false): Promise<boolean> {
    if (pending) return pending
    if (!force && fetchedAt !== null && Date.now() - fetchedAt < REDEEM_CODES_REFRESH_MS)
      return Promise.resolve(true)
    loading.value = true
    error.value = ''
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10000)
    pending = (async () => {
      try {
        const response = await fetch('/api/redeem-codes', { signal: controller.signal })
        if (!response.ok) throw new Error('Request failed')
        const data = await response.json()
        if (!Array.isArray(data.codes) || controller.signal.aborted)
          throw new Error('Invalid catalog')
        const valid = data.codes.every(
          (code: RedeemCode) =>
            code &&
            typeof code.id === 'string' &&
            typeof code.code === 'string' &&
            typeof code.rewardsText === 'string' &&
            (code.expiresAt === null ||
              (typeof code.expiresAt === 'string' && Number.isFinite(Date.parse(code.expiresAt))))
        )
        if (!valid) throw new Error('Invalid code')
        catalog.value = {
          codes: [
            ...new Map<string, RedeemCode>(
              data.codes.map((code: RedeemCode) => [code.id, code])
            ).values()
          ],
          stale: data.stale === true,
          dataUpdatedAt:
            typeof data.dataUpdatedAt === 'string' &&
            Number.isFinite(Date.parse(data.dataUpdatedAt))
              ? data.dataUpdatedAt
              : ''
        }
        fetchedAt = Date.now()
        return true
      } catch {
        error.value = '暂时无法获取兑换码，请重试。'
        return false
      } finally {
        clearTimeout(timeout)
        loading.value = false
        pending = null
      }
    })()
    return pending
  }
  return {
    catalog,
    codes: computed(() => catalog.value?.codes ?? []),
    stale: computed(() => catalog.value?.stale ?? false),
    updated: computed(() => catalog.value?.dataUpdatedAt ?? ''),
    loading,
    error,
    load
  }
}

const shared = createRedeemCodesStore()
export const useRedeemCodes = () => shared
