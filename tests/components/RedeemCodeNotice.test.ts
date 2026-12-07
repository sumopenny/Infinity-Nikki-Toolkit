import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent } from 'vue'
let notice: typeof import('../../src/composables/useRedeemCodeNotice')

let wrapper: ReturnType<typeof mount>
const sample = (id: string, expiresAt: string | null = null) => ({
  id,
  code: id,
  rewardsText: '',
  expiresAt
})
const fetchMock = vi.fn()
beforeEach(async () => {
  vi.resetModules()
  notice = await import('../../src/composables/useRedeemCodeNotice')
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-07T00:00:00Z'))
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
})
afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
async function start(codes: ReturnType<typeof sample>[]) {
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ codes }) })
  wrapper = mount(
    defineComponent({
      setup() {
        return { count: notice.useRedeemCodeNotice() }
      },
      template: '<span>{{ count }}</span>'
    })
  )
  await flushPromises()
}
it('excludes read, claimed, expired and duplicate codes; expires while home remains open', async () => {
  localStorage.setItem('nikki-seen-codes', '["seen"]')
  localStorage.setItem('nikki-claimed-codes', '["claimed"]')
  await start([
    sample('seen'),
    sample('claimed'),
    sample('expired', '2000-01-01'),
    sample('live', '2026-12-07T00:00:20Z'),
    sample('live', '2026-12-07T00:00:20Z')
  ])
  expect(wrapper.text()).toBe('1')
  await vi.advanceTimersByTimeAsync(30000)
  expect(wrapper.text()).toBe('0')
})
it('clears only successfully viewed codes and detects a later batch', async () => {
  await start([sample('batch-one')])
  expect(wrapper.text()).toBe('1')
  notice.markRedeemCodesSeen([sample('batch-one')])
  await flushPromises()
  expect(wrapper.text()).toBe('0')
  expect(JSON.parse(localStorage.getItem('nikki-seen-codes')!)).toContain('batch-one')
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ codes: [sample('batch-one'), sample('batch-two')] })
  })
  await vi.advanceTimersByTimeAsync(300000)
  expect(wrapper.text()).toBe('1')
})
it('keeps the reminder on request failure and responds to read state from another tab', async () => {
  await start([sample('cross-tab')])
  fetchMock.mockRejectedValue(new Error('offline'))
  await vi.advanceTimersByTimeAsync(300000)
  expect(wrapper.text()).toBe('1')
  localStorage.setItem('nikki-seen-codes', '["cross-tab"]')
  window.dispatchEvent(new StorageEvent('storage', { key: 'nikki-seen-codes' }))
  await flushPromises()
  expect(wrapper.text()).toBe('0')
})
