import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, expect, it, vi } from 'vitest'
import OutfitCustomDetails from '../../src/components/OutfitCustomDetails.vue'
import type { LookbookDecodeResult } from '../../src/utils/outfit/outfitCodeParser'
const load = vi.hoisted(() => vi.fn())
vi.mock('../../src/utils/outfit/customizationWasmClient', () => ({ loadCustomization: load }))
const result: LookbookDecodeResult = { code: '', wearingClothes: [], dyeItems: [], customizationInput: '{}', customizedItemIds: [1, 2] }
const detail = (itemId: number) => ({ itemId, regions: [{ pattern: 0, region: itemId, hidden: false, clothMatch: null, groups: [] }] })
beforeEach(() => load.mockReset())
it('loads on mounting details and retries failed loads', async () => {
  expect(load).not.toHaveBeenCalled()
  load.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(detail(1))
  const wrapper = mount(OutfitCustomDetails, { props: { result, itemId: 1, language: 'zh' } })
  await flushPromises()
  expect(wrapper.get('[role="alert"]').text()).toContain('加载失败')
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(load).toHaveBeenCalledTimes(2)
  expect(wrapper.text()).toContain('区域 1')
  wrapper.unmount()
})
it('ignores a previous item finishing after the selection changes', async () => {
  let finish!: (value: unknown) => void
  load.mockImplementationOnce(() => new Promise(resolve => { finish = resolve })).mockResolvedValueOnce(detail(2))
  const wrapper = mount(OutfitCustomDetails, { props: { result, itemId: 1, language: 'zh' } })
  await wrapper.setProps({ itemId: 2 })
  await flushPromises()
  finish(detail(1))
  await flushPromises()
  expect(wrapper.text()).toContain('区域 2')
  expect(wrapper.text()).not.toContain('区域 1')
  wrapper.unmount()
})
it('shows saved legacy details without downloading and explains missing legacy data', async () => {
  const wrapper = mount(OutfitCustomDetails, { props: { result: { ...result, customizationInput: null, customizations: [detail(1)] }, itemId: 1, language: 'zh' } })
  expect(wrapper.text()).toContain('区域 1')
  expect(load).not.toHaveBeenCalled()
  await wrapper.setProps({ itemId: 2 })
  expect(wrapper.text()).toContain('重新解析')
  expect(load).not.toHaveBeenCalled()
  wrapper.unmount()
})
