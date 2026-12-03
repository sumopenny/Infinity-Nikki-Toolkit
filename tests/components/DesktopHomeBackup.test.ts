import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import DesktopHome from '../../src/components/DesktopHome.vue'
import type { BackupButtonStatus } from '../../src/utils/directory-backup/buttonStatus'
import { useHomeWallpaper } from '../../src/composables/useHomeWallpaper'
import { homeWallpaperMessages } from '../../src/i18n/messages/homeWallpaper'

vi.mock('../../src/composables/useHomeWallpaper', () => ({
  useHomeWallpaper: vi.fn()
}))
const uploading = ref(false)
beforeEach(() => {
  uploading.value = false
  vi.mocked(useHomeWallpaper).mockReturnValue({
    source: null,
    style: {},
    uploading,
    persist: vi.fn(),
    prepareCustom: vi.fn()
  } as unknown as ReturnType<typeof useHomeWallpaper>)
})
enableAutoUnmount(afterEach)

function render(backupStatus: BackupButtonStatus) {
  return mount(DesktopHome, {
    props: {
      language: 'zh',
      disabled: false,
      allCount: 0,
      outfitsCount: 100,
      homeSchemesCount: 4,
      favoriteCount: 0,
      backupStatus
    },
    global: { stubs: { HomeWallpaperDialog: true, HomeWaterSurface: true, Teleport: true } }
  })
}

describe('home backup reminder', () => {
  it('mounts the wallpaper in a target created by the same initial render and keeps buttons working', async () => {
    const source = ref('first.webp')
    vi.mocked(useHomeWallpaper).mockReturnValue({
      source,
      style: {},
      uploading,
      persist: vi.fn(),
      prepareCustom: vi.fn(),
      releaseSource: vi.fn()
    } as unknown as ReturnType<typeof useHomeWallpaper>)
    const host = document.createElement('div')
    document.body.appendChild(host)
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          h('div', [
            h('div', { id: 'home-wallpaper-layer' }),
            h(DesktopHome, {
              language: 'zh',
              disabled: false,
              allCount: 0,
              outfitsCount: 0,
              homeSchemesCount: 0,
              favoriteCount: 0,
              waterEffectEnabled: false,
              backupStatus: { state: 'success', reason: 'synced' }
            })
          ])
      }),
      {
        attachTo: host,
        global: { stubs: { HomeWallpaperDialog: true, HomeWaterSurface: true } }
      }
    )
    try {
      await nextTick()
      expect(document.querySelector('#home-wallpaper-layer .home-wallpaper-image')).not.toBeNull()
      await wrapper.get('.home-wallpaper-button').trigger('click')
      expect(wrapper.getComponent({ name: 'HomeWallpaperDialog' }).props('visible')).toBe(true)
      source.value = 'second.webp'
      await nextTick()
      expect(document.querySelector('.home-wallpaper-image')?.getAttribute('data-source')).toBe(
        'second.webp'
      )
      expect(warning).not.toHaveBeenCalled()
    } finally {
      wrapper.unmount()
      host.remove()
      warning.mockRestore()
    }
  })
  it('uses wallpaper working text, updates language, and clears on finish and unmount', async () => {
    const wrapper = render({ state: 'success', reason: 'synced' })
    expect(wrapper.emitted('wallpaperLoading')?.at(-1)).toEqual([null])
    uploading.value = true
    expect(wrapper.emitted('wallpaperLoading')?.at(-1)).toEqual([homeWallpaperMessages.zh.working])
    await wrapper.setProps({ language: 'en' })
    expect(wrapper.emitted('wallpaperLoading')?.at(-1)).toEqual([homeWallpaperMessages.en.working])
    uploading.value = false
    expect(wrapper.emitted('wallpaperLoading')?.at(-1)).toEqual([null])
    uploading.value = true
    wrapper.unmount()
    expect(wrapper.emitted('wallpaperLoading')?.at(-1)).toEqual([null])
  })
  it('opens backup settings from the disabled reminder and reacts to status changes', async () => {
    const wrapper = render({ state: 'pending', reason: 'not-enabled' })
    expect(wrapper.get('.home-backup-notice').text()).toContain('当前未开启自动备份')
    await wrapper.get('.home-backup-notice button').trigger('click')
    expect(wrapper.emitted('navigate')).toEqual([['backup']])
    await wrapper.setProps({ backupStatus: { state: 'warning', reason: 'permission' } })
    expect(wrapper.get('.home-backup-notice').classes()).toContain('is-warning')
    expect(wrapper.get('.home-backup-notice').text()).toContain('备份出现异常')
    expect(wrapper.get('.home-backup-notice button').text()).toContain('查看原因')
    await wrapper.setProps({ backupStatus: { state: 'success', reason: 'synced' } })
    expect(wrapper.find('.home-backup-notice').exists()).toBe(false)
  })

  it.each<BackupButtonStatus>([
    { state: 'syncing', reason: 'checking' },
    { state: 'syncing', reason: 'syncing' },
    { state: 'success', reason: 'synced' }
  ])('does not show a warning for $reason', (status) => {
    expect(render(status).find('.home-backup-notice').exists()).toBe(false)
  })

  it('disables navigation during an operation and preserves the card layout in wallpaper preview', async () => {
    const wrapper = render({ state: 'warning', reason: 'module-error' })
    const card = wrapper.get('.home-backup-notice').element
    await wrapper.setProps({ disabled: true })
    await wrapper.get('.home-backup-notice button').trigger('click')
    expect(wrapper.emitted('navigate')).toBeUndefined()
    await wrapper.get('.home-wallpaper-button').trigger('click')
    expect(wrapper.get('.home-backup-notice').element).toBe(card)
    expect(wrapper.get('.home-backup-notice').classes()).toContain('is-hidden')
    expect(wrapper.get('.home-backup-notice').attributes('inert')).toBeDefined()
    expect(wrapper.get('.home-backup-notice').attributes('aria-hidden')).toBe('true')
    await wrapper.get('.home-wallpaper-button').trigger('click')
    expect(wrapper.get('.home-backup-notice').element).toBe(card)
    expect(wrapper.get('.home-backup-notice').classes()).not.toContain('is-hidden')
    expect(wrapper.get('.home-backup-notice').attributes('inert')).toBeUndefined()
    expect(wrapper.get('.home-backup-notice').attributes('aria-hidden')).toBeUndefined()
  })
})
