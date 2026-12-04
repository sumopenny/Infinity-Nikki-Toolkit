import { flushPromises, mount, enableAutoUnmount } from '@vue/test-utils'
import { defineComponent, onMounted } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import CameraWorkspace from '../../src/components/CameraWorkspace.vue'
import { readCameraFavorites } from '../../src/utils/photo-params/favorites'
import { messages } from '../../src/i18n'
import type { PhotoParamsResult } from '../../src/utils/photo-params/types'

vi.mock('../../src/utils/photo-params/favorites', async (original) => ({
  ...(await original<typeof import('../../src/utils/photo-params/favorites')>()),
  readCameraFavorites: vi.fn()
}))
enableAutoUnmount(afterEach)
afterEach(() => vi.resetAllMocks())
function setup() {
  const open = vi.fn()
  const reload = vi.fn()
  const wrapper = mount(CameraWorkspace, {
    props: {
      active: false,
      language: 'zh',
      messages: messages.zh.photoParams,
      searchQuery: '',
      confirmAction: async () => false
    },
    global: {
      stubs: {
        CameraFavorites: defineComponent({
          name: 'CameraFavorites',
          emits: ['codesChange'],
          setup(_, { emit, expose }) {
            expose({ openFromResult: open, reload })
            onMounted(() => emit('codesChange', ['new']))
            return () => null
          }
        })
      }
    }
  })
  return { wrapper, open, reload }
}
it('does not mount the camera page for a count and ignores metadata older than the mounted page', async () => {
  let finish!: (value: Awaited<ReturnType<typeof readCameraFavorites>>) => void
  vi.mocked(readCameraFavorites).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const { wrapper } = setup()
  expect(wrapper.findComponent({ name: 'CameraFavorites' }).exists()).toBe(false)
  expect(readCameraFavorites).toHaveBeenCalledWith(false)
  await wrapper.setProps({ active: true })
  await flushPromises()
  await vi.waitFor(() => expect(wrapper.emitted('codesChange')).toEqual([[['new']]]))
  finish({ records: [], covers: new Map() })
  await flushPromises()
  expect(wrapper.emitted('codesChange')).toEqual([[['new']]])
})
it('drops a cross-page request whose source closed during loading, then accepts a new request', async () => {
  vi.mocked(readCameraFavorites).mockResolvedValue({ records: [], covers: new Map() })
  const { wrapper, open } = setup()
  const result = { rawCameraParams: 'params' } as PhotoParamsResult
  let current = true
  wrapper.vm.openFromResult(result, null, () => current)
  current = false
  await flushPromises()
  await vi.waitFor(() =>
    expect(wrapper.findComponent({ name: 'CameraFavorites' }).exists()).toBe(true)
  )
  expect(open).not.toHaveBeenCalled()
  wrapper.vm.openFromResult(result, null, () => true)
  expect(open).toHaveBeenCalledOnce()
  expect(open).toHaveBeenCalledWith(result, null)
})
