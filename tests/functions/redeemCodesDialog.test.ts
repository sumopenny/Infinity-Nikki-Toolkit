// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { it, expect, vi, afterEach } from 'vitest'
import Dialog from '../../src/components/RedeemCodesDialog.vue'
import { copyTextToClipboard } from '../../src/utils/clipboard'
vi.mock('../../src/utils/clipboard', () => ({ copyTextToClipboard: vi.fn() }))
let wrapper: ReturnType<typeof mount>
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
