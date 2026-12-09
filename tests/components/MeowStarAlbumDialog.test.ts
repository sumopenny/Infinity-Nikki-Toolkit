import { mount, flushPromises } from '@vue/test-utils'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import MeowStarAlbumDialog from '../../src/components/MeowStarAlbumDialog.vue'

beforeEach(() => {
  // jsdom lacks AbortSignal.any; preserve cancellation in the test realm.
  vi.stubGlobal(
    'AbortSignal',
    class extends AbortSignal {
      static any(signals: AbortSignal[]) {
        const controller = new AbortController()
        for (const signal of signals) {
          if (signal.aborted) controller.abort(signal.reason)
          else
            signal.addEventListener('abort', () => controller.abort(signal.reason), { once: true })
        }
        return controller.signal
      }
    }
  )
})
afterEach(() => vi.unstubAllGlobals())

const response = (data: unknown) => new Response(JSON.stringify(data))
const discovery = {
  version: 1,
  services: [
    {
      plugin: 'nikkicube.album-reader',
      listenerId: 'web',
      auth: 'plugin',
      transports: ['https'],
      url: 'https://127.0.0.1:27125'
    }
  ]
}
const button = (wrapper: ReturnType<typeof mount>, text: string) =>
  wrapper.findAll('button').find((b) => b.text() === text)!

it('discovers and reads directly without pairing or development options', async () => {
  const network = vi
    .fn()
    .mockResolvedValueOnce(response(discovery))
    .mockResolvedValueOnce(response({ items: [], nextCursor: null }))
  vi.stubGlobal('fetch', network)
  const wrapper = mount(MeowStarAlbumDialog)
  expect(wrapper.findAll('input')).toHaveLength(1)
  expect(wrapper.text()).not.toMatch(/配对|代理|模拟|测试场景/)
  await button(wrapper, '查找并连接').trigger('click')
  await flushPromises()
  expect(network.mock.calls[1][0]).toBe('https://127.0.0.1:27125/nikkicube/v1/photos')
  expect(new Headers(network.mock.calls[1][1].headers).has('Authorization')).toBe(false)
  expect(wrapper.text()).toContain('当前账号和相册下没有照片')
  expect(button(wrapper, '刷新相册').exists()).toBe(true)
  wrapper.unmount()
})

it('keeps manual connection available when discovery fails', async () => {
  const network = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(response({ items: [], nextCursor: null }))
  vi.stubGlobal('fetch', network)
  const wrapper = mount(MeowStarAlbumDialog)
  await button(wrapper, '查找并连接').trigger('click')
  await flushPromises()
  expect(wrapper.find('[role="alert"]').text()).toContain('手动填写地址')
  await wrapper.find('input').setValue('https://127.0.0.1:27127')
  await button(wrapper, '连接并读取').trigger('click')
  await flushPromises()
  expect(network.mock.calls[1][0]).toBe('https://127.0.0.1:27127/nikkicube/v1/photos')
  wrapper.unmount()
})

it('does not connect when a discovery response arrives after disconnect', async () => {
  let resolve!: (response: Response) => void
  const network = vi.fn(
    () =>
      new Promise<Response>((done) => {
        resolve = done
      })
  )
  vi.stubGlobal('fetch', network)
  const wrapper = mount(MeowStarAlbumDialog)
  await button(wrapper, '查找并连接').trigger('click')
  await button(wrapper, '断开连接').trigger('click')
  resolve(response(discovery))
  await flushPromises()
  expect(network).toHaveBeenCalledTimes(1)
  expect((wrapper.find('input').element as HTMLInputElement).value).toBe('https://127.0.0.1:27124')
  wrapper.unmount()
})
