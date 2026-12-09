// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { defineComponent, shallowRef } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMeowFocusScan } from '../../src/composables/useMeowFocusScan'
import type { MeowSession } from '../../src/utils/meowStarSession'

let wrapper: ReturnType<typeof mount>
beforeEach(() => {
  vi.useFakeTimers()
  // jsdom 尚未实现 AbortSignal.any。
  vi.stubGlobal('AbortSignal', {
    timeout: AbortSignal.timeout.bind(AbortSignal),
    any: (signals: AbortSignal[]) => {
      const controller = new AbortController()
      for (const signal of signals) {
        if (signal.aborted) controller.abort(signal.reason)
        else signal.addEventListener('abort', () => controller.abort(signal.reason), { once: true })
      }
      return controller.signal
    }
  })
})
afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
function setup(initial = 'idle') {
  let state = initial
  const operation = vi.fn(async (action: string) => {
    if (action === 'scan') {
      state = 'running'
      return { started: true }
    }
    return { status: state }
  })
  const session = shallowRef({
    operation,
    scanStatus: () => operation('scan-status'),
    waitForScan: () => new Promise<void>((resolve) => setTimeout(resolve, 1000))
  } as unknown as MeowSession | null)
  const refresh = vi.fn(async () => {})
  const onError = vi.fn()
  const blocked = vi.fn(() => false)
  wrapper = mount(
    defineComponent({
      setup() {
        useMeowFocusScan({ session, refresh, onError, blocked })
        return () => null
      }
    })
  )
  return {
    operation,
    session,
    refresh,
    onError,
    blocked,
    setState: (next: string) => {
      state = next
    }
  }
}
async function focus() {
  window.dispatchEvent(new Event('focus'))
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(400)
}
it('merges focus events, starts once and refreshes only after the scan finishes', async () => {
  const task = setup()
  await focus()
  await focus()
  expect(task.operation.mock.calls.filter(([action]) => action === 'scan')).toHaveLength(1)
  expect(task.refresh).not.toHaveBeenCalled()
  task.setState('done')
  await vi.advanceTimersByTimeAsync(1000)
  expect(task.refresh).toHaveBeenCalledTimes(1)
  expect(task.onError).not.toHaveBeenCalled()
})
it('waits for an existing scan without starting another', async () => {
  const task = setup('running')
  await focus()
  task.setState('done')
  await vi.advanceTimersByTimeAsync(1000)
  expect(task.operation.mock.calls.every(([action]) => action === 'scan-status')).toBe(true)
  expect(task.refresh).toHaveBeenCalledTimes(1)
})
it.each(['disconnect', 'switch', 'unmount'])(
  'stops polling after %s without stopping the host scan',
  async (action) => {
    const task = setup()
    await focus()
    const calls = task.operation.mock.calls.length
    if (action === 'unmount') wrapper.unmount()
    else
      task.session.value =
        action === 'disconnect' ? null : ({ operation: vi.fn() } as unknown as MeowSession)
    task.setState('done')
    await vi.advanceTimersByTimeAsync(2000)
    expect(task.operation).toHaveBeenCalledTimes(calls)
    expect(task.refresh).not.toHaveBeenCalled()
    expect(task.onError).not.toHaveBeenCalled()
  }
)
it('keeps the album on scan failure without retrying the scan', async () => {
  const task = setup()
  await focus()
  task.setState('error')
  await vi.advanceTimersByTimeAsync(1000)
  expect(task.refresh).not.toHaveBeenCalled()
  expect(task.onError).toHaveBeenCalledTimes(1)
  expect(task.operation.mock.calls.filter(([action]) => action === 'scan')).toHaveLength(1)
})
it('skips focus scanning while editing or hidden', async () => {
  const task = setup()
  task.blocked.mockReturnValue(true)
  await focus()
  task.blocked.mockReturnValue(false)
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  await focus()
  expect(task.operation).not.toHaveBeenCalled()
})
it('joins a scan started by another window between status and start', async () => {
  const task = setup()
  task.operation.mockImplementation(async (action) => {
    if (action === 'scan') throw new Error('already running')
    return { status: task.operation.mock.calls.length === 1 ? 'idle' : 'running' }
  })
  await focus()
  expect(task.onError).not.toHaveBeenCalled()
  expect(task.operation.mock.calls.filter(([action]) => action === 'scan')).toHaveLength(1)
  task.operation.mockResolvedValue({ status: 'done' })
  await vi.advanceTimersByTimeAsync(1000)
  expect(task.refresh).toHaveBeenCalledTimes(1)
})
