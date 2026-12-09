import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createMeowSession } from '../../src/utils/meowStarSession'
import { scanMeowSession } from '../../src/utils/meowStarScan'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())
function fixture(initial = 'running') {
  let status = initial
  const transport = vi.fn(async (url: string) => {
    if (url.endsWith('/scan-status')) return new Response(JSON.stringify({ status }))
    throw new Error('unexpected mutation or job query')
  })
  const session = createMeowSession('https://127.0.0.1:27124', transport)
  const controller = new AbortController()
  return {
    session,
    controller,
    transport,
    setStatus: (next: string) => {
      status = next
    }
  }
}
it('uses completion events to wake a direct status check, but does not trust the event as success', async () => {
  const t = fixture()
  const done = vi.fn()
  const scan = scanMeowSession(t.session, t.controller.signal).then(done)
  await vi.advanceTimersByTimeAsync(0)
  expect(t.transport).toHaveBeenCalledTimes(1)
  t.session.notifyScanComplete()
  await vi.advanceTimersByTimeAsync(0)
  expect(t.transport).toHaveBeenCalledTimes(2)
  expect(done).not.toHaveBeenCalled()
  t.setStatus('done')
  t.session.notifyScanComplete()
  await scan
  expect(t.transport).toHaveBeenCalledTimes(3)
  expect(done).toHaveBeenCalledTimes(1)
})
it('checks every five seconds when the event is lost and rejects terminal errors', async () => {
  const t = fixture()
  const scan = scanMeowSession(t.session, t.controller.signal)
  const result = expect(scan).rejects.toThrow('扫描未完成')
  await vi.advanceTimersByTimeAsync(4999)
  expect(t.transport).toHaveBeenCalledTimes(1)
  t.setStatus('error')
  await vi.advanceTimersByTimeAsync(1)
  await result
  expect(t.transport).toHaveBeenCalledTimes(2)
})
it('cancels waiting immediately without further status requests or host cancellation', async () => {
  const t = fixture()
  const scan = scanMeowSession(t.session, t.controller.signal)
  const result = expect(scan).rejects.toMatchObject({ name: 'AbortError' })
  await vi.advanceTimersByTimeAsync(0)
  t.controller.abort()
  await result
  t.session.notifyScanComplete()
  await vi.advanceTimersByTimeAsync(10000)
  expect(t.transport).toHaveBeenCalledTimes(1)
})
