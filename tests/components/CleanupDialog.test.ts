// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import CleanupDialog from '../../src/components/CleanupDialog.vue'
import { messages } from '../../src/i18n'

it('only enables low-quality cleanup remotely and hides browser authorization', async () => {
  const wrapper = mount(CleanupDialog, {
    props: {
      visible: true,
      authorizedName: 'C:/Game/X6Game',
      busyItem: null,
      disabled: false,
      messages: messages.zh.cleanup,
      remote: true,
      remoteHint: '已入库图片，直接删除，不进入系统回收站'
    },
    global: { stubs: { Teleport: true } }
  })
  try {
    expect(wrapper.find('.cleanup-authorize-button').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('清理会直接删除电脑中的文件')
    const buttons = wrapper.findAll('.cleanup-item-action')
    expect(buttons.map((b) => (b.element as HTMLButtonElement).disabled)).toEqual([
      false,
      true,
      true,
      true
    ])
    await buttons[0]!.trigger('click')
    expect(wrapper.emitted('clean')).toEqual([['lowQuality']])
    await wrapper.setProps({ authorizedName: null })
    expect((wrapper.get('.cleanup-item-action').element as HTMLButtonElement).disabled).toBe(true)
  } finally {
    wrapper.unmount()
  }
})
it('preserves local authorization and all four cleanup items', () => {
  const wrapper = mount(CleanupDialog, {
    props: {
      visible: true,
      authorizedName: 'X6Game',
      busyItem: null,
      disabled: false,
      messages: messages.zh.cleanup
    },
    global: { stubs: { Teleport: true } }
  })
  try {
    expect(wrapper.find('.cleanup-authorize-button').exists()).toBe(true)
    expect(
      wrapper
        .findAll('.cleanup-item-action')
        .every((b) => !(b.element as HTMLButtonElement).disabled)
    ).toBe(true)
  } finally {
    wrapper.unmount()
  }
})
