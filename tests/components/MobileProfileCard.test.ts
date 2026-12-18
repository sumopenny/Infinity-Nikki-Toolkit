import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import MobileProfileCard from '../../src/components/MobileProfileCard.vue'

const key = 'nikki-manual-profile-uid'
const profile = {
  nickname: '测试角色',
  avatarUrl: null,
  level: 99,
  createdAt: null,
  updatedAt: null
}
const mounted: ReturnType<typeof mount>[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  localStorage.clear()
  vi.restoreAllMocks()
})

it('uses a single profile link for both an empty and a saved character', async () => {
  const loadProfile = vi.fn().mockResolvedValue(profile)
  for (const uid of ['', '123']) {
    localStorage.setItem(key, uid)
    const card = mount(MobileProfileCard, {
      props: { language: 'zh', loadProfile },
      global: { stubs: { ProfileAvatar: true } }
    })
    mounted.push(card)
    await flushPromises()
    expect(card.text()).toContain(uid ? '测试角色' : '点击添加角色资料')
    if (uid) expect(card.text()).toContain('UID 123')
    expect(card.findAll('button')).toHaveLength(1)
    await card.trigger('click')
    expect(card.emitted('openProfile')).toHaveLength(1)
  }
  expect(loadProfile).toHaveBeenCalledTimes(1)
})
