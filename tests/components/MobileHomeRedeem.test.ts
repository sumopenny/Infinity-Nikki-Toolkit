import { afterEach, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

let wrapper: ReturnType<typeof mount>
afterEach(() => {
  wrapper?.unmount()
  localStorage.clear()
  vi.unstubAllGlobals()
})
it('shows new codes, opens the shared dialog entry, hides after viewing and shows a later batch', async () => {
  vi.resetModules()
  const { default: MobileHome } = await import('../../src/components/MobileHome.vue')
  const { useRedeemCodes } = await import('../../src/composables/useRedeemCodes')
  const { markRedeemCodesSeen } = await import('../../src/composables/useRedeemCodeNotice')
  const code = (id: string) => ({ id, code: id, rewardsText: '', expiresAt: null })
  const fetchMock = vi
    .fn()
    .mockResolvedValue({ ok: true, json: async () => ({ codes: [code('first')] }) })
  vi.stubGlobal('fetch', fetchMock)
  wrapper = mount(MobileHome, {
    props: { language: 'zh', disabled: false, loadProfile: async () => null },
    global: {
      stubs: { MobileHomeCover: true, OfficialSiteLink: true, DataMigrationNotice: true }
    }
  })
  expect(wrapper.find('.mobile-redeem-notice').exists()).toBe(false)
  await flushPromises()
  expect(wrapper.get('.mobile-redeem-notice').text()).toContain('发现 1 个新兑换码')
  await wrapper.setProps({ disabled: true })
  await wrapper.get('.mobile-redeem-notice button').trigger('click')
  expect(wrapper.emitted('openRedeemCodes')).toBeUndefined()
  await wrapper.setProps({ disabled: false })
  await wrapper.get('.mobile-redeem-notice button').trigger('click')
  expect(wrapper.emitted('openRedeemCodes')).toHaveLength(1)
  const shared = useRedeemCodes()
  await shared.load()
  expect(fetchMock).toHaveBeenCalledTimes(1)
  markRedeemCodesSeen(shared.codes.value)
  await flushPromises()
  expect(wrapper.find('.mobile-redeem-notice').exists()).toBe(false)
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ codes: [code('first'), code('second')] })
  })
  await shared.load(true)
  await flushPromises()
  expect(wrapper.get('.mobile-redeem-notice').text()).toContain('发现 1 个新兑换码')
  expect(wrapper.findAll('.mobile-home-tool-grid button').map((b) => b.text())).toEqual([
    '参数解析',
    '头像制作',
    '抽卡吉时',
    '兑换码'
  ])
})
