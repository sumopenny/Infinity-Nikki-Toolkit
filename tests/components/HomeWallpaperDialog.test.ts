import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { expect, it, vi } from 'vitest'
import HomeWallpaperDialog from '../../src/components/HomeWallpaperDialog.vue'
import type { useHomeWallpaper } from '../../src/composables/useHomeWallpaper'
import { MAX_CUSTOM_WALLPAPERS } from '../../src/data/homeWallpaperLimits'
import { homeWallpaperMessages } from '../../src/i18n/messages/homeWallpaper'

function render() {
  const wallpaper = {
    selected: ref('custom-test'),
    lightness: ref(100),
    blur: ref(0),
    customPhotos: ref([{ id: 'custom-test', name: '海边.webp', url: 'blob:test' }]),
    rotationIds: ref(['wallpaper-1', 'custom-test']),
    rotating: ref(false),
    interval: ref(5),
    pending: ref(null),
    uploading: ref(false),
    select: vi.fn(),
    upload: vi.fn(),
    remove: vi.fn(),
    toggleRotation: vi.fn(),
    setIntervalSeconds: vi.fn(),
    setLightness: vi.fn(),
    setBlur: vi.fn(),
    persist: vi.fn(),
    reset: vi.fn()
  }
  const wrapper = mount(HomeWallpaperDialog, {
    props: {
      visible: true,
      language: 'zh',
      wallpaper: wallpaper as unknown as ReturnType<typeof useHomeWallpaper>
    },
    global: { stubs: { Teleport: true, Transition: true } }
  })
  return { wrapper, wallpaper }
}

it('separates applying a wallpaper from selecting rotation photos and removing a photo', async () => {
  const { wrapper, wallpaper } = render()
  expect(wrapper.find('.wallpaper-pick').exists()).toBe(false)
  await wrapper.get('.wallpaper-modes button:nth-child(2)').trigger('click')
  await wrapper.get('.wallpaper-pick input').setValue(false)
  expect(wallpaper.toggleRotation).toHaveBeenCalledWith('wallpaper-1')
  expect(wallpaper.select).not.toHaveBeenCalled()
  await wrapper.get('.wallpaper-option').trigger('click')
  expect(wallpaper.select).toHaveBeenCalledWith('wallpaper-1')
  await wrapper.get('.wallpaper-remove').trigger('click')
  expect(wallpaper.remove).toHaveBeenCalledWith('custom-test')
  expect(wallpaper.select).toHaveBeenCalledTimes(1)
  wrapper.unmount()
})

it('passes all chosen and dropped files to the batch upload and exposes a separate interval slider', async () => {
  const { wrapper, wallpaper } = render()
  const files = [new File(['a'], 'a.png'), new File(['b'], 'b.png')]
  const input = wrapper.get('input[type=file]')
  expect(input.attributes()).toHaveProperty('multiple')
  Object.defineProperty(input.element, 'files', { value: files })
  await input.trigger('change')
  expect(wallpaper.upload).toHaveBeenLastCalledWith(files)
  await wrapper.get('.wallpaper-library').trigger('drop', { dataTransfer: { files } })
  expect(wallpaper.upload).toHaveBeenCalledTimes(2)
  expect(wrapper.findAll('input[type=range]')).toHaveLength(3)
  expect(wrapper.get('input[aria-label="轮换间隔"]').attributes()).toHaveProperty('disabled')
  wallpaper.rotating.value = true
  await wrapper.vm.$nextTick()
  await wrapper.get('input[aria-label="轮换间隔"]').setValue('0')
  expect(wallpaper.setIntervalSeconds).toHaveBeenCalledWith(1)
  await wrapper.get('input[aria-label="轮换间隔"]').setValue('9')
  expect(wallpaper.setIntervalSeconds).toHaveBeenLastCalledWith(10)
  wrapper.unmount()
})

it('disables only adding at the cap and keeps drop/paste routed through upload validation', async () => {
  const { wrapper, wallpaper } = render()
  wallpaper.customPhotos.value = Array.from({ length: MAX_CUSTOM_WALLPAPERS }, (_, i) => ({
    id: `custom-${i}`,
    name: `${i}.webp`,
    url: `blob:${i}`
  }))
  await wrapper.vm.$nextTick()
  expect(wrapper.get('.wallpaper-upload').attributes()).toHaveProperty('disabled')
  expect(wrapper.get('.wallpaper-count').text()).toBe(
    homeWallpaperMessages.zh.count(MAX_CUSTOM_WALLPAPERS)
  )
  expect(wrapper.text()).not.toContain(homeWallpaperMessages.zh.limit)
  expect(wrapper.get('.wallpaper-option').attributes()).not.toHaveProperty('disabled')
  expect(wrapper.get('.wallpaper-remove').attributes()).not.toHaveProperty('disabled')
  const files = [new File(['a'], 'a.png', { type: 'image/png' })]
  await wrapper.get('.wallpaper-library').trigger('drop', { dataTransfer: { files } })
  await wrapper.get('#home-wallpaper-drawer').trigger('paste', { clipboardData: { files } })
  expect(wallpaper.upload).toHaveBeenCalledTimes(2)
  wallpaper.customPhotos.value = wallpaper.customPhotos.value.slice(1)
  await wrapper.vm.$nextTick()
  expect(wrapper.get('.wallpaper-upload').attributes()).not.toHaveProperty('disabled')
  expect(wrapper.text()).not.toContain(homeWallpaperMessages.zh.limit)
  wrapper.unmount()
})
