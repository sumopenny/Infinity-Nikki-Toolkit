// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { defineComponent, shallowRef } from 'vue'
import { useMeowRefresh } from '../../src/composables/useMeowRefresh'
import { useMeowEvents } from '../../src/composables/useMeowEvents'
import type { MeowSession } from '../../src/utils/meowStarSession'

class Socket {
  static OPEN = 1
  static instances: Socket[] = []
  readyState = 1
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  send = vi.fn()
  close = vi.fn(() => {
    this.readyState = 3
    this.onclose?.()
  })
  constructor(readonly url: string) {
    Socket.instances.push(this)
  }
  event(type: string) {
    this.onmessage?.({ data: JSON.stringify({ type }) })
  }
}
let wrapper: ReturnType<typeof mount> | undefined
beforeEach(() => {
  vi.useFakeTimers()
  Socket.instances = []
  vi.stubGlobal('WebSocket', Socket)
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
})
afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
function setup() {
  const session = shallowRef({
    notifyScanComplete: vi.fn(),
    eventsUrl: 'wss://127.0.0.1:27124/nikkicube/v1/events'
  } as unknown as MeowSession | null)
  const blocked = vi.fn(() => false)
  const refresh = vi.fn(async () => true)
  wrapper = mount(
    defineComponent({
      setup() {
        const scheduler = useMeowRefresh({ session, blocked, refresh })
        useMeowEvents({
          session,
          onChange: () => {
            void scheduler.request()
          }
        })
        return () => null
      }
    })
  )
  return { session, blocked, refresh }
}
it('coalesces host events and refreshes after every reconnect', async () => {
  const state = setup()
  await flushPromises()
  const socket = Socket.instances[0]
  socket.event('ready')
  socket.event('media:updated')
  socket.event('scanner:complete')
  socket.event('unrelated')
  await vi.advanceTimersByTimeAsync(400)
  expect(state.refresh).toHaveBeenCalledTimes(1)
  socket.close()
  await vi.advanceTimersByTimeAsync(1000)
  expect(Socket.instances).toHaveLength(2)
  Socket.instances[1].event('ready')
  await vi.advanceTimersByTimeAsync(400)
  expect(state.refresh).toHaveBeenCalledTimes(2)
})
it('defers events while editing or hidden without losing the refresh', async () => {
  const state = setup()
  await flushPromises()
  state.blocked.mockReturnValue(true)
  Socket.instances[0].event('media:updated')
  await vi.advanceTimersByTimeAsync(800)
  expect(state.refresh).not.toHaveBeenCalled()
  state.blocked.mockReturnValue(false)
  await vi.advanceTimersByTimeAsync(400)
  expect(state.refresh).toHaveBeenCalledTimes(1)
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  Socket.instances[0].event('scanner:complete')
  await vi.advanceTimersByTimeAsync(800)
  expect(state.refresh).toHaveBeenCalledTimes(1)
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.advanceTimersByTimeAsync(400)
  expect(state.refresh).toHaveBeenCalledTimes(2)
})
it('stops sockets, pending refreshes and reconnection on disconnect', async () => {
  const state = setup()
  await flushPromises()
  const socket = Socket.instances[0]
  socket.event('media:updated')
  state.session.value = null
  await flushPromises()
  await vi.advanceTimersByTimeAsync(60000)
  expect(socket.close).toHaveBeenCalled()
  expect(state.refresh).not.toHaveBeenCalled()
  expect(Socket.instances).toHaveLength(1)
})
it('ignores stale socket callbacks after switching sessions', async () => {
  const state = setup()
  const callback = Socket.instances[0].onmessage!
  state.session.value = null
  callback({ data: JSON.stringify({ type: 'scanner:complete' }) })
  await vi.advanceTimersByTimeAsync(400)
  expect(state.refresh).not.toHaveBeenCalled()
})
it('reconnects a silent connection after the heartbeat deadline', async () => {
  setup()
  await flushPromises()
  await vi.advanceTimersByTimeAsync(60000)
  expect(Socket.instances[0].send).toHaveBeenCalledWith('ping')
  expect(Socket.instances[0].close).toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1000)
  expect(Socket.instances).toHaveLength(2)
})
