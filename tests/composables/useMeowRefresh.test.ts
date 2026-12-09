// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { defineComponent, shallowRef } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMeowRefresh } from '../../src/composables/useMeowRefresh'
import type { MeowSession } from '../../src/utils/meowStarSession'

let wrapper: ReturnType<typeof mount>
beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
})
afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
function setup() {
  const session = shallowRef({} as MeowSession | null)
  const blocked = vi.fn(() => false)
  const refresh = vi.fn(async () => true)
  let queue!: ReturnType<typeof useMeowRefresh>
  wrapper = mount(
    defineComponent({
      setup() {
        queue = useMeowRefresh({ session, blocked, refresh })
        return () => null
      }
    })
  )
  return { session, blocked, refresh, request: queue.request }
}
it('merges scan events, scan completion and operation confirmation into one awaited read', async () => {
  const t = setup()
  t.blocked.mockReturnValue(true)
  const event = t.request()
  await vi.advanceTimersByTimeAsync(800)
  expect(t.refresh).not.toHaveBeenCalled()
  t.blocked.mockReturnValue(false)
  const scan = t.request(),
    operation = t.request(true)
  expect(scan).toBe(event)
  expect(operation).toBe(event)
  await vi.advanceTimersByTimeAsync(400)
  await operation
  expect(t.refresh).toHaveBeenCalledTimes(1)
  expect(t.refresh).toHaveBeenCalledWith(t.session.value, true)
})
it('keeps exactly one subsequent read for changes received during a read', async () => {
  const t = setup()
  let finish!: (applied: boolean) => void
  t.refresh.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const first = t.request()
  await vi.advanceTimersByTimeAsync(400)
  const second = t.request()
  expect(t.request()).toBe(second)
  expect(t.request(true)).toBe(second)
  finish(true)
  await first
  await vi.advanceTimersByTimeAsync(400)
  await second
  expect(t.refresh).toHaveBeenCalledTimes(2)
})
it('retries a response deferred by editing and preserves every waiter', async () => {
  const t = setup()
  let finish!: (applied: boolean) => void
  t.refresh.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const first = t.request()
  const settled = vi.fn()
  first.then(settled)
  await vi.advanceTimersByTimeAsync(400)
  t.blocked.mockReturnValue(true)
  const second = t.request()
  finish(false)
  await vi.advanceTimersByTimeAsync(800)
  expect(settled).not.toHaveBeenCalled()
  expect(t.refresh).toHaveBeenCalledTimes(1)
  t.blocked.mockReturnValue(false)
  await vi.advanceTimersByTimeAsync(400)
  await Promise.all([first, second])
  expect(t.refresh).toHaveBeenCalledTimes(2)
})
it('isolates a new session from an old in-flight request and settles cancelled waiters', async () => {
  const t = setup()
  let finish!: (applied: boolean) => void
  t.refresh.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const first = t.request()
  await vi.advanceTimersByTimeAsync(400)
  const oldQueued = t.request()
  t.session.value = {} as MeowSession
  await Promise.all([first, oldQueued])
  const next = t.request()
  finish(false)
  await vi.advanceTimersByTimeAsync(400)
  await next
  expect(t.refresh).toHaveBeenCalledTimes(2)
  expect(t.refresh).toHaveBeenLastCalledWith(t.session.value, false)
})
it('uses the periodic fallback after a failed read and keeps it while hidden', async () => {
  const t = setup()
  t.refresh.mockRejectedValueOnce(new Error('offline'))
  const failed = t.request()
  await vi.advanceTimersByTimeAsync(400)
  await failed
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  await vi.advanceTimersByTimeAsync(30000)
  expect(t.refresh).toHaveBeenCalledTimes(1)
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(400)
  expect(t.refresh).toHaveBeenCalledTimes(2)
})
