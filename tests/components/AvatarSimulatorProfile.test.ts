import { mount, flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import AvatarSimulatorDialog from '../../src/components/AvatarSimulatorDialog.vue'
import { requestBlobDownload } from '../../src/utils/backup/downloadFallback'

vi.mock('../../src/utils/backup/downloadFallback', () => ({ requestBlobDownload: vi.fn() }))
vi.mock('../../src/utils/avatarSimulator', async (original) => ({
  ...(await original<typeof import('../../src/utils/avatarSimulator')>()),
  drawAvatar: vi.fn()
}))
vi.mock('../../src/composables/useAnimatedHeadFrame', () => ({
  useAnimatedHeadFrame: () => ({
    canvas: ref(null),
    failed: ref(false),
    paused: ref(false),
    togglePause: vi.fn()
  })
}))

beforeEach(() => {
  Object.defineProperty(HTMLImageElement.prototype, 'decode', {
    configurable: true,
    value: vi.fn().mockResolvedValue(undefined)
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as any)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAAA')
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.clearAllMocks()
  Reflect.deleteProperty(HTMLImageElement.prototype, 'decode')
})

function create(save = vi.fn()) {
  return mount(AvatarSimulatorDialog, {
    props: {
      photos: [],
      language: 'zh',
      profileEditor: { url: 'https://example.com/avatar.png', save }
    },
    global: { stubs: { Teleport: true, Transition: true } }
  })
}

it('preserves upload and album controls in the normal simulator', async () => {
  const wrapper = mount(AvatarSimulatorDialog, {
    props: { photos: [], language: 'zh' },
    global: { stubs: { Teleport: true, Transition: true } }
  })
  try {
    await flushPromises()
    expect(wrapper.find('.album-toggle').exists()).toBe(true)
    expect(wrapper.find('.upload-photo').exists()).toBe(true)
    expect(wrapper.get('.save-avatar').text()).toBe('下载')
    expect(wrapper.find('.apply-avatar').exists()).toBe(false)
  } finally {
    wrapper.unmount()
  }
})

it('loads the current avatar, hides photo selection, and applies without downloading', async () => {
  const save = vi.fn()
  const wrapper = create(save)
  try {
    await flushPromises()
    expect(wrapper.find('.album-toggle').exists()).toBe(false)
    expect(wrapper.find('.upload-photo').exists()).toBe(false)
    expect(wrapper.find('input[type="file"]').exists()).toBe(false)
    expect(wrapper.findAll('.avatar-save-actions button').map((button) => button.text())).toEqual([
      '应用',
      '下载'
    ])
    await wrapper.get('.apply-avatar').trigger('click')
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ image: 'data:image/png;base64,AAAA' })
    )
    expect(requestBlobDownload).not.toHaveBeenCalled()
  } finally {
    wrapper.unmount()
  }
})

it('keeps the editor open on save failure and allows retry', async () => {
  const save = vi.fn().mockImplementationOnce(() => {
    throw new Error('Full')
  })
  const wrapper = create(save)
  try {
    await flushPromises()
    await wrapper.get('.apply-avatar').trigger('click')
    expect(wrapper.text()).toContain('保存失败')
    await wrapper.get('.apply-avatar').trigger('click')
    expect(save).toHaveBeenCalledTimes(2)
  } finally {
    wrapper.unmount()
  }
})

it('does not apply changes when cancelled', async () => {
  const save = vi.fn()
  const wrapper = create(save)
  try {
    await flushPromises()
    await wrapper.get('header button').trigger('click')
    expect(save).not.toHaveBeenCalled()
    expect(requestBlobDownload).not.toHaveBeenCalled()
  } finally {
    wrapper.unmount()
  }
})

it('downloads from the profile editor without applying or closing, and blocks concurrent operations', async () => {
  let finish!: BlobCallback
  const encode = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => {
    finish = callback
  })
  const apply = vi.fn()
  const wrapper = create(apply)
  try {
    await flushPromises()
    await wrapper.get('.download-avatar').trigger('click')
    expect(wrapper.get('.download-avatar').attributes('disabled')).toBeDefined()
    expect(wrapper.get('.apply-avatar').attributes('disabled')).toBeDefined()
    expect(wrapper.get('.download-avatar').attributes('aria-busy')).toBe('true')
    expect(wrapper.get('.apply-avatar').attributes('aria-busy')).toBe('false')
    await wrapper.get('.apply-avatar').trigger('click')
    const blob = new Blob(['png'], { type: 'image/png' })
    finish(blob)
    await flushPromises()
    expect(encode).toHaveBeenCalledTimes(1)
    expect(requestBlobDownload).toHaveBeenCalledWith(expect.stringMatching(/\.png$/), blob)
    expect(apply).not.toHaveBeenCalled()
    expect(wrapper.find('.avatar-panel').exists()).toBe(true)
    expect(wrapper.get('.apply-avatar').attributes('disabled')).toBeUndefined()
  } finally {
    wrapper.unmount()
  }
})

it('allows retrying a failed download without applying', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob')
    .mockImplementationOnce((callback) => callback(null))
    .mockImplementationOnce((callback) => callback(new Blob(['png'], { type: 'image/png' })))
  const apply = vi.fn()
  const wrapper = create(apply)
  try {
    await flushPromises()
    await wrapper.get('.download-avatar').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('保存失败')
    expect(requestBlobDownload).not.toHaveBeenCalled()
    await wrapper.get('.download-avatar').trigger('click')
    await flushPromises()
    expect(requestBlobDownload).toHaveBeenCalledTimes(1)
    expect(apply).not.toHaveBeenCalled()
    expect(wrapper.text()).not.toContain('保存失败')
  } finally {
    wrapper.unmount()
  }
})

it('discards a pending download when the editor is closed', async () => {
  let finish!: BlobCallback
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => {
    finish = callback
  })
  const wrapper = create()
  try {
    await flushPromises()
    await wrapper.get('.download-avatar').trigger('click')
    await wrapper.get('header button').trigger('click')
    finish(new Blob(['png'], { type: 'image/png' }))
    await flushPromises()
    expect(requestBlobDownload).not.toHaveBeenCalled()
  } finally {
    wrapper.unmount()
  }
})
