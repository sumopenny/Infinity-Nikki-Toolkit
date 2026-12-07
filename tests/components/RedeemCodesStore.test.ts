import { afterEach, expect, it, vi } from 'vitest'
import {
  createRedeemCodesStore,
  REDEEM_CODES_REFRESH_MS
} from '../../src/composables/useRedeemCodes'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
const response = (codes: unknown[] = []) => ({ ok: true, json: async () => ({ codes }) })

it('deduplicates pending requests, caches even an empty result and refreshes after expiry', async () => {
  vi.useFakeTimers()
  const fetchMock = vi.fn().mockResolvedValue(response())
  vi.stubGlobal('fetch', fetchMock)
  const store = createRedeemCodesStore()
  const first = store.load()
  expect(store.load()).toBe(first)
  expect(store.load(true)).toBe(first)
  await first
  await store.load()
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(REDEEM_CODES_REFRESH_MS)
  await store.load()
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('preserves data on a failed refresh and lets manual retry bypass the fresh cache', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(response([{ id: 'one', code: '码', rewardsText: '奖励', expiresAt: null }]))
  vi.stubGlobal('fetch', fetchMock)
  const store = createRedeemCodesStore()
  await store.load()
  fetchMock.mockRejectedValueOnce(new Error('offline'))
  expect(await store.load(true)).toBe(false)
  expect(store.codes.value).toHaveLength(1)
  expect(store.error.value).not.toBe('')
  expect(await store.load(true)).toBe(true)
  expect(store.error.value).toBe('')
  expect(fetchMock).toHaveBeenCalledTimes(3)
})
