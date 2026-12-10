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

it('hands off one complete listing including trash without rereading or building snapshots', async () => {
  const row = { id: 1, fileName: 'photo.jpg', accountUid: 'A', albumKey: 'high', fileSize: 10 }
  const rows = [row, { ...row, id: 2, deleted: true, missing: true }]
  const network = vi
    .fn()
    .mockResolvedValueOnce(response(discovery))
    .mockResolvedValueOnce(response({ items: rows, nextCursor: null }))
  vi.stubGlobal('fetch', network)
  const wrapper = mount(MeowStarAlbumDialog)
  await button(wrapper, '查找并连接').trigger('click')
  await flushPromises()
  expect(wrapper.get('.meow-count').text()).toContain('1 张')
  await button(wrapper, '打开相册').trigger('click')
  const [session, records] = wrapper.emitted('openAlbum')![0] as [
    { catalogue: unknown[] },
    unknown[]
  ]
  expect(records).toEqual(rows)
  expect(session.catalogue).toEqual([{ accountUid: 'A', albumKey: 'high' }])
  expect(network).toHaveBeenCalledTimes(2)
  expect(network.mock.calls[1][0]).toContain('trash=all')
  wrapper.unmount()
})

it('selects a host directory and opens even an empty independent album with its scope', async () => {
  const directory = { id: '12345678-1234-1234-1234-123456789abc', name: '照片' }
  const network = vi.fn(async (url: string) => {
    if (url.includes('.well-known')) return response(discovery)
    if (url.endsWith('/operation')) return response({ directory, scanStarted: true })
    return response({ items: [], nextCursor: null })
  })
  vi.stubGlobal('fetch', network)
  const wrapper = mount(MeowStarAlbumDialog, { props: { initialMode: 'directory' } })
  await button(wrapper, '查找并连接').trigger('click')
  await flushPromises()
  await button(wrapper, '选择文件夹').trigger('click')
  await flushPromises()
  expect(wrapper.find('.meow-directory-value').text()).toBe('照片')
  await button(wrapper, '打开相册').trigger('click')
  await flushPromises()
  const [session, photos] = wrapper.emitted('openAlbum')![0] as [{ scope: unknown }, unknown[]]
  expect(photos).toEqual([])
  expect(session.scope).toEqual({ accountUid: '', albumKey: '', directory })
  expect(network.mock.calls.at(-1)![0]).toContain(`directory=${directory.id}`)
  wrapper.unmount()
})

it('shows album types only after connection and enables directory selection', async () => {
  const network = vi
    .fn()
    .mockResolvedValueOnce(response(discovery))
    .mockResolvedValueOnce(response({ items: [], nextCursor: null }))
  vi.stubGlobal('fetch', network)
  const wrapper = mount(MeowStarAlbumDialog, { props: { initialMode: 'directory' } })
  expect(wrapper.find('[aria-label="相册来源"]').exists()).toBe(false)
  expect(network).not.toHaveBeenCalled()
  await button(wrapper, '查找并连接').trigger('click')
  await flushPromises()
  expect(wrapper.find('[aria-label="相册来源"]').exists()).toBe(true)
  expect(button(wrapper, '选择文件夹').attributes('disabled')).toBeUndefined()
  expect(wrapper.emitted('openAlbum')).toBeUndefined()
  await wrapper.get('button[aria-label="游戏高画质相册"]').trigger('click')
  await button(wrapper, '断开连接').trigger('click')
  expect(wrapper.find('[aria-label="相册来源"]').exists()).toBe(false)
  expect(button(wrapper, '查找并连接').exists()).toBe(true)
  expect(network).toHaveBeenCalledTimes(2)
  wrapper.unmount()
})

it('discovers and reads directly without pairing or development options', async () => {
  const network = vi
    .fn()
    .mockResolvedValueOnce(response(discovery))
    .mockResolvedValueOnce(response({ items: [], nextCursor: null }))
  vi.stubGlobal('fetch', network)
  const wrapper = mount(MeowStarAlbumDialog)
  expect(wrapper.findAll('input')).toHaveLength(1)
  expect(wrapper.find('select').exists()).toBe(false)
  const download = wrapper.get('a[href="https://meow.qianqianlulu.cn/#/download"]')
  expect(download.text()).toBe('下载喵星图')
  expect(download.attributes('target')).toBe('_blank')
  expect(download.attributes('rel')).toContain('noopener')
  const plugin = wrapper.get(
    'a[href="https://plugin.qianqianlulu.cn/api/plugins/nikkicube.album-reader/versions/1.0.0/download"]'
  )
  expect(plugin.text()).toBe('获取插件')
  expect(plugin.attributes('target')).toBe('_blank')
  expect(plugin.attributes('rel')).toContain('noopener')
  expect(wrapper.text()).not.toMatch(/配对|代理|模拟|测试场景/)
  await button(wrapper, '查找并连接').trigger('click')
  await flushPromises()
  expect(network.mock.calls[1][0]).toBe('https://127.0.0.1:27125/nikkicube/v1/photos?trash=all')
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
  await wrapper.find('form').trigger('submit')
  await flushPromises()
  expect(network.mock.calls[1][0]).toBe('https://127.0.0.1:27127/nikkicube/v1/photos?trash=all')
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

it('switches accounts through the shared menu and Escape closes only the menu', async () => {
  const photo = {
    id: 1,
    fileName: '2026_12_09_12_00.jpg',
    accountUid: 'A',
    albumKey: 'high',
    fileSize: 12,
    missing: false,
    corrupted: false
  }
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(response(discovery))
      .mockResolvedValueOnce(
        response({
          items: [
            photo,
            { ...photo, id: 2, accountUid: 'B' },
            { ...photo, id: 3, accountUid: 'B' }
          ],
          nextCursor: null
        })
      )
  )
  const wrapper = mount(MeowStarAlbumDialog, { attachTo: document.body })
  try {
    await button(wrapper, '查找并连接').trigger('click')
    await flushPromises()
    expect(wrapper.find('select').exists()).toBe(false)
    const trigger = wrapper.get('button[aria-label="切换账号"]')
    expect(trigger.text()).toBe('A')
    await trigger.trigger('click')
    await flushPromises()
    const choices = wrapper.findAll('[role="menuitemradio"]')
    expect(choices[0].attributes('aria-checked')).toBe('true')
    await choices[1].trigger('click')
    expect(trigger.text()).toBe('B')
    expect(wrapper.get('.meow-count').text()).toContain('2 张')
    await trigger.trigger('click')
    await flushPromises()
    await wrapper
      .get('[role="menuitemradio"][aria-checked="true"]')
      .trigger('keydown', { key: 'Escape' })
    expect(trigger.attributes('aria-expanded')).toBe('false')
    expect(wrapper.emitted('close')).toBeUndefined()
    await button(wrapper, '打开相册').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('openAlbum')?.[0]?.[0]).toMatchObject({ scope: { accountUid: 'B' } })
  } finally {
    wrapper.unmount()
  }
})
