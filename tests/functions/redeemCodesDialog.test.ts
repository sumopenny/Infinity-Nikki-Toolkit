// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { it, expect, vi, afterEach, beforeEach } from 'vitest'
import { copyTextToClipboard } from '../../src/utils/clipboard'
vi.mock('../../src/utils/clipboard', () => ({ copyTextToClipboard: vi.fn() }))
let wrapper: ReturnType<typeof mount>
beforeEach(() => vi.resetModules())
afterEach(() => {
  wrapper?.unmount()
  localStorage.clear()
  vi.unstubAllGlobals()
})
async function open() {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        codes: [
          {
            id: 'a',
            code: '测试中文码',
            rewardsText: '钻石*100',
            expiresAt: '2099-12-31T15:59:00Z'
          },
          { id: 'b', code: '过期码', rewardsText: '钻石*1', expiresAt: '2000-01-01T00:00:00Z' }
        ],
        dataUpdatedAt: '2026-12-07T00:00:00Z'
      })
    })
  )
  const { default: Dialog } = await import('../../src/components/RedeemCodesDialog.vue')
  wrapper = mount(Dialog, { global: { stubs: { Teleport: true, Transition: false } } })
  await flushPromises()
}
it('隐藏过期记录，复制成功后保存标记并可撤销', async () => {
  vi.mocked(copyTextToClipboard).mockResolvedValue(true)
  await open()
  expect(wrapper.text()).not.toContain('过期码')
  await wrapper.get('.copy-code').trigger('click')
  await flushPromises()
  expect(JSON.parse(localStorage.getItem('nikki-claimed-codes')!)).toEqual(['a'])
  expect(wrapper.emitted('copied')).toHaveLength(1)
  const undo = wrapper.findAll('button').find((x) => x.text() === '撤销')!
  await undo.trigger('click')
  expect(JSON.parse(localStorage.getItem('nikki-claimed-codes')!)).toEqual([])
})
it('复制失败不标记，未兑换筛选保留记录', async () => {
  vi.mocked(copyTextToClipboard).mockResolvedValue(false)
  await open()
  await wrapper.get('.copy-code').trigger('click')
  await flushPromises()
  expect(localStorage.getItem('nikki-claimed-codes')).toBeNull()
  expect(wrapper.emitted('copied')).toBeUndefined()
  expect(wrapper.text()).toContain('复制失败')
  await wrapper
    .findAll('button')
    .find((x) => x.text() === '未兑换')!
    .trigger('click')
  expect(wrapper.text()).toContain('测试中文码')
})

it('reuses the home request in flight and after reopening, without aborting on dialog close', async () => {
  const { useRedeemCodes } = await import('../../src/composables/useRedeemCodes')
  const { default: Dialog } = await import('../../src/components/RedeemCodesDialog.vue')
  let resolve!: (value: unknown) => void
  const fetchMock = vi.fn(
    () =>
      new Promise((done) => {
        resolve = done
      })
  )
  vi.stubGlobal('fetch', fetchMock)
  const store = useRedeemCodes()
  const pending = store.load()
  wrapper = mount(Dialog, { global: { stubs: { Teleport: true } } })
  expect(fetchMock).toHaveBeenCalledTimes(1)
  wrapper.unmount()
  resolve({
    ok: true,
    json: async () => ({
      codes: [{ id: 'shared', code: '共享兑换码', rewardsText: '', expiresAt: null }]
    })
  })
  await pending
  expect(localStorage.getItem('nikki-seen-codes')).toBeNull()
  wrapper = mount(Dialog, { global: { stubs: { Teleport: true } } })
  await flushPromises()
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(wrapper.text()).toContain('共享兑换码')
  expect(JSON.parse(localStorage.getItem('nikki-seen-codes')!)).toContain('shared')
})
