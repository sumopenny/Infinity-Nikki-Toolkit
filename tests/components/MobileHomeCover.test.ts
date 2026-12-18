import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import MobileHomeCover from '../../src/components/MobileHomeCover.vue'

const store = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), delete: vi.fn() }))
vi.mock('../../src/utils/file-system/database', () => ({
  runStoreRequest: (_store: string, _mode: string, action: (db: typeof store) => unknown) =>
    action(store)
}))
const cover = vi.hoisted(() => ({ snapshot: vi.fn(), convert: vi.fn() }))
vi.mock('../../src/utils/image', () => ({ snapshotImageFile: cover.snapshot }))
vi.mock('../../src/utils/storedImage', () => ({ convertImageForStorage: cover.convert }))

let wrapper: ReturnType<typeof mount>
async function openCover() {
  cover.snapshot.mockImplementation(async (file: File) => file)
  cover.convert.mockResolvedValue(new Blob(['new']))
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn().mockReturnValueOnce('blob:old').mockReturnValue('blob:new')
      static revokeObjectURL = vi.fn()
    }
  )
  wrapper = mount(MobileHomeCover, {
    props: { language: 'zh', disabled: false, loadProfile: async () => null },
    global: { stubs: { ProfileAvatar: true, DesktopMenuTransition: { template: '<slot />' } } }
  })
  await flushPromises()
}
async function chooseFile() {
  const input = wrapper.get('input')
  Object.defineProperty(input.element, 'files', { value: [new File(['image'], 'cover.png')] })
  await input.trigger('change')
  await flushPromises()
}
afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('replaces the saved cover and restores the default, releasing both previews', async () => {
  store.get.mockResolvedValue(new Blob(['old']))
  const snapshot = new File(['copy'], 'cover.png')
  cover.snapshot.mockResolvedValueOnce(snapshot)
  await openCover()
  expect(wrapper.get('img').attributes('src')).toBe('blob:old')
  await chooseFile()
  expect(cover.convert).toHaveBeenCalledWith(snapshot, { maxEdge: 1920 })
  expect(store.put).toHaveBeenCalledWith(expect.any(Blob), 'mobile-home-cover')
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:old')
  expect(wrapper.get('img').attributes('src')).toBe('blob:new')
  await wrapper.get('.background').trigger('click')
  await wrapper.get('.reset').trigger('click')
  await flushPromises()
  expect(store.delete).toHaveBeenCalledWith('mobile-home-cover')
  expect(wrapper.find('img').exists()).toBe(false)
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:new')
})

it('keeps an already displayed cover when saving fails', async () => {
  store.get.mockResolvedValue(new Blob(['old']))
  store.put.mockRejectedValue(new Error('quota'))
  await openCover()
  await chooseFile()
  expect(wrapper.get('img').attributes('src')).toBe('blob:old')
  expect(wrapper.get('[role=alert]').text()).toContain('失败')
  expect(wrapper.get('.background').attributes('disabled')).toBeUndefined()
})

it('allows a new cover after the initial read fails', async () => {
  store.get.mockRejectedValue(new Error('read'))
  await openCover()
  expect(wrapper.find('[role=alert]').exists()).toBe(true)
  await chooseFile()
  expect(wrapper.find('img').exists()).toBe(true)
  expect(wrapper.find('[role=alert]').exists()).toBe(false)
})

it.each([true, false])('handles a late initial read when save succeeds: %s', async (success) => {
  let finishRead!: (blob: Blob) => void
  store.get.mockReturnValue(
    new Promise<Blob>((resolve) => {
      finishRead = resolve
    })
  )
  if (!success) store.put.mockRejectedValue(new Error('quota'))
  await openCover()
  await chooseFile()
  const old = new Blob(['old'])
  finishRead(old)
  await flushPromises()
  expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
  expect(vi.mocked(URL.createObjectURL).mock.calls[0][0]).toBe(
    success ? store.put.mock.calls[0][0] : old
  )
  expect(wrapper.find('[role=alert]').exists()).toBe(!success)
})
