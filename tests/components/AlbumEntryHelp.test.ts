// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import AlbumEntryHelp from '../../src/components/AlbumEntryHelp.vue'

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

it('waits for expansion before scrolling and ignores a collapsed pending expansion', async () => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  let finish!: (animation: Animation) => void
  const finished = new Promise<Animation>((resolve) => {
    finish = resolve
  })
  const animation = { finished } as Animation
  const wrapper = mount(AlbumEntryHelp, {
    attachTo: document.body,
    props: { title: 'Help', scrollOnExpand: true }
  })
  const answer = wrapper.get('.accordion-answer').element as HTMLElement
  answer.getAnimations = () => [animation]
  await wrapper.get('button').trigger('click')
  expect(scroll).not.toHaveBeenCalled()
  await wrapper.get('button').trigger('click')
  finish(animation)
  await flushPromises()
  expect(scroll).not.toHaveBeenCalled()
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(scroll).toHaveBeenCalledWith({
    top: document.documentElement.scrollHeight,
    behavior: 'smooth'
  })
  wrapper.unmount()
})

it('does not scroll when the shared component has not opted in', async () => {
  const wrapper = mount(AlbumEntryHelp, {
    attachTo: document.body,
    props: { title: 'Manual address' }
  })
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(scroll).not.toHaveBeenCalled()
  wrapper.unmount()
})
