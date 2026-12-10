import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import TopBar from '../../src/components/TopBar.vue'
import { messages } from '../../src/i18n'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('retains the mobile More menu while the profile editor owns clicks and Escape', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {}
  }))
  const wrapper = mount(TopBar, {
    props: {
      directoryName: '',
      isLoading: false,
      isDeleting: false,
      hasAlbumDirectory: false,
      thumbnailMode: 'default',
      thumbnailModeOptions: [],
      themeMode: 'light',
      language: 'zh',
      messages: messages.zh.topBar,
      loadProfile: vi.fn()
    },
    global: {
      stubs: {
        Teleport: true,
        Transition: true,
        LikeCounter: true,
        MobileProfileCard: {
          emits: ['editAvatarFrame'],
          template:
            '<button class="edit-profile" @click="$emit(\'editAvatarFrame\', \'123\')">Edit</button>'
        }
      }
    }
  })
  try {
    await wrapper.get('.mobile-header-row [aria-label="打开更多菜单"]').trigger('click')
    await flushPromises()
    await wrapper.get('.edit-profile').trigger('click')
    expect(wrapper.emitted('editAvatarFrame')).toEqual([['123']])
    expect(wrapper.find('.more-menu-panel').exists()).toBe(true)
    await wrapper.setProps({ profileAvatarEditing: true })
    document.body.click()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(wrapper.find('.more-menu-panel').exists()).toBe(true)
    await wrapper.setProps({ profileAvatarEditing: false })
    expect(wrapper.find('.more-menu-panel').exists()).toBe(true)
    document.body.click()
    await flushPromises()
    expect(wrapper.find('.more-menu-panel').exists()).toBe(false)
  } finally {
    wrapper.unmount()
  }
})

it.each([false, true])(
  'selects the system theme from the view menu (compact=%s)',
  async (compact) => {
    vi.stubGlobal('matchMedia', () => ({
      matches: compact,
      addEventListener() {},
      removeEventListener() {}
    }))
    const wrapper = mount(TopBar, {
      props: {
        directoryName: '',
        isLoading: false,
        isDeleting: false,
        hasAlbumDirectory: false,
        thumbnailMode: 'default',
        thumbnailModeOptions: [],
        themeMode: 'light',
        language: 'zh',
        messages: messages.zh.topBar
      },
      global: { stubs: { Teleport: true, Transition: true, LikeCounter: true } }
    })
    try {
      await wrapper.get(`[aria-label="${messages.zh.topBar.viewMenuAria}"]`).trigger('click')
      await flushPromises()
      const system = wrapper.get(`[aria-label="${messages.zh.topBar.themeSystem}"]`)
      await system.trigger('click')
      expect(wrapper.emitted('toggleTheme')).toEqual([['system']])
      await wrapper.setProps({ themeMode: 'system' })
      const selectedSystem = wrapper.get(`[aria-label="${messages.zh.topBar.themeSystem}"]`)
      expect(selectedSystem.attributes('aria-pressed')).toBe('true')
      await selectedSystem.trigger('click')
      expect(wrapper.emitted('toggleTheme')).toHaveLength(1)
      await wrapper.get(`[aria-label="${messages.zh.topBar.themeDark}"]`).trigger('click')
      expect(wrapper.emitted('toggleTheme')?.[1]).toEqual(['dark'])
    } finally {
      wrapper.unmount()
    }
  }
)

it.each([false, true, undefined])(
  'moves mobile tools out of More with directory support %s',
  async (directorySupported) => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener() {},
      removeEventListener() {}
    }))
    const wrapper = mount(TopBar, {
      props: {
        directoryName: '',
        isLoading: false,
        isDeleting: false,
        hasAlbumDirectory: false,
        directorySupported,
        thumbnailMode: 'default',
        thumbnailModeOptions: [],
        themeMode: 'light',
        language: 'zh',
        messages: messages.zh.topBar
      },
      global: { stubs: { Teleport: true, Transition: true, LikeCounter: true } }
    })
    try {
      const triggers = wrapper.findAll('.mobile-header-row button')
      expect(triggers).toHaveLength(4)
      expect(triggers[2].attributes('aria-label')).toBe(messages.zh.topBar.toolsMenuAria)
      await triggers[2].trigger('click')
      await flushPromises()
      let menu = wrapper.get('.header-dropdown')
      expect(menu.attributes('aria-label')).toBe(messages.zh.topBar.tools)
      expect(menu.get('.mobile-menu-heading h2').text()).toBe(messages.zh.topBar.tools)
      const tools = [
        messages.zh.topBar.parseTools,
        '兑换码',
        messages.zh.topBar.avatarSimulator,
        messages.zh.topBar.fortuneTime
      ]
      expect(
        menu.findAll('[role="menuitem"]').map((button) => button.text().replace(/^✦\s*/, ''))
      ).toEqual(tools)
      expect(menu.text()).not.toContain(messages.zh.topBar.specialCleanup)
      await wrapper.setProps({ isLoading: true, albumReadOnly: true })
      menu = wrapper.get('.header-dropdown')
      expect(menu.findAll('[role="menuitem"]')[0].attributes('disabled')).toBeUndefined()
      await menu.get('.mobile-menu-heading button').trigger('click')
      expect(triggers[2].attributes('aria-expanded')).toBe('false')
      await triggers[3].trigger('click')
      await flushPromises()
      const more = wrapper.get('.more-menu-panel')
      const moreLabels = more.findAll('button, a').map((button) => button.text())
      for (const label of [...tools, messages.zh.topBar.specialCleanup]) {
        expect(moreLabels).not.toContain(label)
      }
      expect(moreLabels).not.toContain(messages.zh.topBar.chooseDirectory)
      expect(more.attributes('aria-modal')).toBe('true')
      expect(more.findAll('h3').map((heading) => heading.text())).toEqual([
        messages.zh.topBar.dataBackup,
        messages.zh.topBar.appMaintenance,
        messages.zh.topBar.aboutToolkit
      ])
      expect(
        more
          .get('.more-backup-actions')
          .findAll('button')
          .map((button) => button.text())
      ).toEqual([messages.zh.topBar.exportAllData, messages.zh.topBar.importAllData])
      expect(
        more
          .get('.more-menu-footer')
          .findAll('button')
          .map((button) => button.text())
      ).toEqual([messages.zh.topBar.helpAbout, messages.zh.topBar.updateLog])
    } finally {
      wrapper.unmount()
    }
  }
)

it('opens desktop menus on mouse hover and keeps the menu open across the gap', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {}
  }))
  const wrapper = mount(TopBar, {
    props: {
      directoryName: '',
      isLoading: false,
      isDeleting: false,
      hasAlbumDirectory: false,
      thumbnailMode: 'default',
      thumbnailModeOptions: [],
      themeMode: 'light',
      language: 'zh',
      messages: messages.zh.topBar
    },
    global: { stubs: { Teleport: true, Transition: true, LikeCounter: true } }
  })
  try {
    const tools = wrapper.get('.tools-menu-button')
    await tools.trigger('pointerenter', { pointerType: 'touch' })
    expect(tools.attributes('aria-expanded')).toBe('false')
    await tools.trigger('pointerenter', { pointerType: 'mouse' })
    await flushPromises()
    expect(tools.attributes('aria-expanded')).toBe('true')
    await tools.trigger('click')
    await tools.trigger('click')
    expect(tools.attributes('aria-expanded')).toBe('true')
    await tools.trigger('pointerleave', { pointerType: 'mouse' })
    await vi.advanceTimersByTimeAsync(80)
    await wrapper.get('.header-dropdown').trigger('pointerenter', { pointerType: 'mouse' })
    await vi.advanceTimersByTimeAsync(120)
    expect(tools.attributes('aria-expanded')).toBe('true')
    await wrapper.get('.more-menu-button').trigger('pointerenter', { pointerType: 'mouse' })
    await flushPromises()
    expect(tools.attributes('aria-expanded')).toBe('false')
    expect(wrapper.get('.more-menu-button').attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('.more-menu-panel').text()).toContain(messages.zh.topBar.clearCache)
    await wrapper.get('.header-dropdown').trigger('pointerleave', { pointerType: 'mouse' })
    await vi.advanceTimersByTimeAsync(119)
    expect(wrapper.find('.header-dropdown').exists()).toBe(true)
    await vi.advanceTimersByTimeAsync(1)
    expect(wrapper.find('.header-dropdown').exists()).toBe(false)
    await tools.trigger('click')
    await flushPromises()
    expect(tools.attributes('aria-expanded')).toBe('true')
    await tools.trigger('click')
    expect(tools.attributes('aria-expanded')).toBe('false')
  } finally {
    wrapper.unmount()
  }
})

it.each(['zh', 'en'] as const)(
  'offers all navigation styles only on mobile (%s)',
  async (language) => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener() {},
      removeEventListener() {}
    }))
    const wrapper = mount(TopBar, {
      props: {
        directoryName: '',
        isLoading: false,
        isDeleting: false,
        hasAlbumDirectory: false,
        thumbnailMode: 'default',
        thumbnailModeOptions: [],
        themeMode: 'light',
        language,
        messages: messages[language].topBar,
        mobileNavStyle: 'docked'
      },
      global: { stubs: { Teleport: true, Transition: true, LikeCounter: true } }
    })
    try {
      await wrapper.get('.view-menu-button').trigger('click')
      await flushPromises()
      const buttons = wrapper.findAll('.mobile-nav-style-options button')
      expect(buttons).toHaveLength(2)
      expect(buttons[0].attributes('aria-checked')).toBe('true')
      expect(buttons[1].attributes('role')).toBe('menuitemradio')
      expect(buttons.every((button) => button.find('.radio-mark').exists())).toBe(true)
      await buttons[1].trigger('click')
      expect(wrapper.find('.mobile-nav-style-options').exists()).toBe(false)
      expect(wrapper.get('.view-menu-button').attributes('aria-expanded')).toBe('false')
      expect(wrapper.emitted('changeMobileNavStyle')?.at(-1)).toEqual(['capsule'])
      await wrapper.setProps({ mobileNavStyle: 'capsule' })
      await wrapper.get('.view-menu-button').trigger('click')
      await flushPromises()
      expect(
        wrapper.findAll('.mobile-nav-style-options button')[1].attributes('aria-checked')
      ).toBe('true')
      expect(
        wrapper.findAll('.mobile-nav-style-options button')[0].attributes('aria-checked')
      ).toBe('false')
    } finally {
      wrapper.unmount()
    }
  }
)

it.each([false, true])('offers material styles on desktop/mobile: compact=%s', async (compact) => {
  vi.stubGlobal('matchMedia', () => ({
    matches: compact,
    addEventListener() {},
    removeEventListener() {}
  }))
  const wrapper = mount(TopBar, {
    props: {
      directoryName: '',
      isLoading: false,
      isDeleting: false,
      hasAlbumDirectory: false,
      thumbnailMode: 'default',
      thumbnailModeOptions: [],
      themeMode: 'light',
      language: 'en',
      messages: messages.en.topBar,
      surfaceStyle: 'frosted'
    },
    global: { stubs: { Teleport: true, Transition: true, LikeCounter: true } }
  })
  try {
    await wrapper.get('.view-menu-button').trigger('click')
    await flushPromises()
    const choices = wrapper.findAll('.surface-style-options button')
    expect(choices.map((button) => button.text())).toEqual(['Opaque', 'Frosted', 'Liquid glass'])
    expect(choices[1].attributes('aria-checked')).toBe('true')
    expect(wrapper.find('.mobile-nav-style-options').exists()).toBe(compact)
    await choices[2].trigger('click')
    expect(wrapper.emitted('changeSurfaceStyle')?.at(-1)).toEqual(['glass'])
    expect(wrapper.get('.view-menu-button').attributes('aria-expanded')).toBe('false')
  } finally {
    wrapper.unmount()
  }
})

it.each([false, true])(
  'switches album actions with MeowStar mode (compact=%s)',
  async (compact) => {
    vi.stubGlobal('matchMedia', () => ({
      matches: compact,
      addEventListener() {},
      removeEventListener() {}
    }))
    const wrapper = mount(TopBar, {
      props: {
        directoryName: 'MeowStar',
        isLoading: false,
        isDeleting: false,
        hasAlbumDirectory: true,
        thumbnailMode: 'default',
        thumbnailModeOptions: [],
        themeMode: 'light',
        language: 'zh',
        messages: messages.zh.topBar,
        meowMode: true
      },
      global: { stubs: { Teleport: true, Transition: true, LikeCounter: true } }
    })
    try {
      if (compact) {
        expect(wrapper.find('.mobile-header-row [aria-label="打开当前相册菜单"]').exists()).toBe(
          false
        )
        expect(wrapper.find('.album-name-button').exists()).toBe(false)
        expect(wrapper.find('.album-dropdown').exists()).toBe(false)
        expect(wrapper.text()).not.toContain('连接设置／选择相册')
        return
      }
      const trigger = () => wrapper.get('.album-name-button')
      await trigger().trigger('click')
      const menu = () => wrapper.get('.album-dropdown [role="menu"]')
      expect(menu().text()).toContain('连接设置／选择相册')
      expect(menu().text()).not.toContain('清除相册路径')
      expect(
        menu()
          .findAll('button')
          .map((button) => button.text())
      ).toEqual(['连接设置／选择相册', '打开独立相册', '断开连接'])
      await menu().findAll('button')[1].trigger('click')
      expect(wrapper.emitted('meowAction')).toEqual([['directory']])
      expect(wrapper.emitted('chooseDirectory')).toBeUndefined()
      await trigger().trigger('click')
      await wrapper.setProps({ meowBusy: true })
      expect(
        menu()
          .findAll('button')
          .every((button) => button.attributes('disabled') !== undefined)
      ).toBe(true)
      await wrapper.setProps({ meowMode: false, meowBusy: false })
      expect(menu().text()).toContain('清除相册路径')
      expect(menu().text()).not.toContain('扫描照片')
    } finally {
      wrapper.unmount()
    }
  }
)
