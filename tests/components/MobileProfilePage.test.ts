import { afterEach, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import MobileProfilePage from '../../src/components/MobileProfilePage.vue'
import { useGameAlbumProfiles } from '../../src/composables/useGameAlbumProfiles'

const key = 'nikki-manual-profile-uid'
const profile = {
  nickname: '测试角色',
  avatarUrl: null,
  level: 99,
  createdAt: null,
  updatedAt: null
}
let wrapper: ReturnType<typeof mount>
afterEach(() => {
  wrapper?.unmount()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
function openPage(loadProfile = useGameAlbumProfiles().loadProfile) {
  wrapper = mount(MobileProfilePage, {
    props: { language: 'zh', loadProfile },
    global: { stubs: { ProfileAvatar: true } }
  })
}
it('validates before requesting and only saves a trimmed UID after successful lookup', async () => {
  const load = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(profile)
  openPage(load)
  await wrapper.get('input').setValue('invalid')
  await wrapper.get('form').trigger('submit')
  expect(load).not.toHaveBeenCalled()
  await wrapper.get('input').setValue(' 123 ')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(localStorage.getItem(key)).toBeNull()
  expect(wrapper.get('[role="alert"]').text()).toContain('暂未获取')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(load).toHaveBeenLastCalledWith('123', true)
  expect(localStorage.getItem(key)).toBe('123')
  expect(wrapper.get('.uid').text()).toContain('123')
})

it('restores the saved UID and ignores an outstanding replacement after leaving the page', async () => {
  localStorage.setItem(key, '123')
  let resolve!: (value: typeof profile) => void
  const load = vi
    .fn()
    .mockResolvedValueOnce(profile)
    .mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r
        })
    )
  openPage(load)
  await flushPromises()
  expect(load).toHaveBeenCalledWith('123', false)
  await wrapper.get('input').setValue('456')
  await wrapper.get('form').trigger('submit')
  wrapper.unmount()
  resolve(profile)
  await flushPromises()
  expect(localStorage.getItem(key)).toBe('123')
})

it('does not replace the UID when local storage cannot be written', async () => {
  openPage(vi.fn().mockResolvedValue(profile))
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota')
  })
  await wrapper.get('input').setValue('123')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(wrapper.get('[role="alert"]').text()).toContain('无法保存')
  expect(wrapper.find('.details').exists()).toBe(false)
})

function success(name: string) {
  return Response.json({
    code: 0,
    data: { role: { uid: 123, nickname: name, level: 88, avatar: 'https://example.test/avatar' } }
  })
}
it('loads legacy UIDs, refreshes on demand and keeps the current character on a failed switch', async () => {
  localStorage.setItem(key, '123')
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(success('原角色'))
    .mockResolvedValueOnce(success('新昵称'))
    .mockRejectedValue(new Error('offline'))
  vi.stubGlobal('fetch', fetcher)
  openPage()
  await flushPromises()
  expect(wrapper.get('.identity').text()).toContain('原角色')
  expect(wrapper.find('select').exists()).toBe(false)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(fetcher.mock.calls[1][0]).toContain('myl-api.nuanpaper.com')
  expect(wrapper.get('.identity').text()).toContain('新昵称')
  expect(localStorage.getItem(key)).toBe('123')
  await wrapper.get('input').setValue('456')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('暂未获取')
  expect(wrapper.get('.uid').text()).toContain('123')
  expect(localStorage.getItem(key)).toBe('123')
  await wrapper.get('.details .wide').trigger('click')
  expect(wrapper.emitted('editAvatarFrame')).toEqual([['123']])
  await wrapper.get('header button').trigger('click')
  expect(wrapper.emitted('back')).toHaveLength(1)
})
it.each(['cn:123', 'global:123'])(
  'reads %s and falls back to global only after China misses',
  async (stored) => {
    localStorage.setItem(key, stored)
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ code: 1 }))
      .mockResolvedValueOnce(success('A'))
      .mockResolvedValueOnce(success('B'))
    vi.stubGlobal('fetch', fetcher)
    openPage()
    await flushPromises()
    expect(wrapper.get('input').element.value).toBe('123')
    expect(fetcher.mock.calls[0][0]).toContain('myl-api.nuanpaper.com')
    expect(fetcher.mock.calls[1][0]).toContain('pearpal-api.infoldgames.com')
    expect(wrapper.get('.identity').text()).toContain('A')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('.identity').text()).toContain('B')
    expect(localStorage.getItem(key)).toBe('123')
    expect(fetcher).toHaveBeenCalledTimes(3)
  }
)
