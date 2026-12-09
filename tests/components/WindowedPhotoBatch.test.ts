import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import WindowedPhotoBatch from '../../src/components/WindowedPhotoBatch.vue'
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
it('mounts only nearby cards and keeps a measured placeholder after leaving', async () => {
  let notify!: IntersectionObserverCallback
  const disconnect = vi.fn()
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        notify = callback
      }
      observe() {}
      disconnect = disconnect
    }
  )
  const wrapper = mount(WindowedPhotoBatch, {
    props: { count: 36 },
    slots: { default: '<article>photo</article>' }
  })
  expect(wrapper.find('article').exists()).toBe(false)
  const visible = async (value: boolean) => {
    notify([{ isIntersecting: value } as IntersectionObserverEntry], {} as IntersectionObserver)
    await nextTick()
  }
  await visible(true)
  expect(wrapper.find('article').exists()).toBe(true)
  vi.spyOn(wrapper.element, 'getBoundingClientRect').mockReturnValue({ height: 640 } as DOMRect)
  await visible(false)
  expect(wrapper.find('article').exists()).toBe(false)
  expect((wrapper.element as HTMLElement).style.height).toBe('640px')
  wrapper.unmount()
  expect(disconnect).toHaveBeenCalled()
})

it('estimates rows with the photo ratio, padding, mobile actions and actual gaps', async () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0)
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {})
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(640)
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({
    gridTemplateColumns: '208px 208px 208px',
    rowGap: '8px',
    columnGap: '8px',
    getPropertyValue: () => '34'
  } as unknown as CSSStyleDeclaration)
  const wrapper = mount(WindowedPhotoBatch, { props: { count: 6, aspectRatio: 2 } })
  await nextTick()
  // 208px card -> 190px image -> 95 + 18 + 34px per row, plus one 8px gap.
  expect((wrapper.element as HTMLElement).style.height).toBe('302px')
  await wrapper.setProps({ aspectRatio: 1 })
  expect((wrapper.element as HTMLElement).style.height).toBe('492px')
  await wrapper.setProps({ count: 3 })
  expect((wrapper.element as HTMLElement).style.height).toBe('242px')
  wrapper.unmount()
  vi.restoreAllMocks()
})

function visibilityHarness() {
  let notify!: IntersectionObserverCallback
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        notify = callback
      }
      observe() {}
      disconnect() {}
    }
  )
  const frames = new Map<number, FrameRequestCallback>()
  let id = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++id, callback)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (key: number) => frames.delete(key))
  const wrapper = mount(WindowedPhotoBatch, {
    attachTo: document.body,
    props: { count: 36 },
    slots: { default: '<article><button>photo</button></article>' }
  })
  const rect = vi.spyOn(wrapper.element, 'getBoundingClientRect')
  const position = (top: number) =>
    rect.mockReturnValue({
      top,
      bottom: top + 640,
      height: 640,
      left: 0,
      right: 200,
      width: 200
    } as DOMRect)
  position(5000)
  return {
    wrapper,
    position,
    frames,
    async notify(...values: boolean[]) {
      notify(
        values.map(
          (isIntersecting) =>
            ({ target: wrapper.element, isIntersecting }) as IntersectionObserverEntry
        ),
        {} as IntersectionObserver
      )
      await nextTick()
    },
    async flush() {
      const callbacks = [...frames.values()]
      frames.clear()
      callbacks.forEach((callback) => callback(0))
      await nextTick()
    }
  }
}

it('uses the latest visibility entry in both directions', async () => {
  const h = visibilityHarness()
  try {
    await h.notify(false, true)
    expect(h.wrapper.find('article').exists()).toBe(true)
    await h.notify(true, false)
    expect(h.wrapper.find('article').exists()).toBe(false)
    expect((h.wrapper.element as HTMLElement).style.height).toBe('640px')
  } finally {
    h.wrapper.unmount()
  }
})

it('recovers on scroll without another intersection notification and coalesces checks', async () => {
  const h = visibilityHarness()
  try {
    await h.notify(false)
    await h.flush()
    expect(h.wrapper.find('article').exists()).toBe(false)
    h.position(100)
    window.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('scroll'))
    expect(h.frames.size).toBe(1)
    await h.flush()
    expect(h.wrapper.find('article').exists()).toBe(true)
    window.dispatchEvent(new Event('scroll'))
    expect(h.frames.size).toBe(0)
    // A stale exit must also recover while the batch is still on screen.
    await h.notify(false)
    await h.flush()
    expect(h.wrapper.find('article').exists()).toBe(true)
  } finally {
    h.wrapper.unmount()
  }
  window.dispatchEvent(new Event('scroll'))
  window.dispatchEvent(new Event('resize'))
  expect(h.frames.size).toBe(0)
})

it('keeps focused cards mounted and cancels pending recovery on unmount', async () => {
  const h = visibilityHarness()
  await h.notify(true)
  h.wrapper.get('button').element.focus()
  await h.notify(false)
  expect(h.wrapper.find('article').exists()).toBe(true)
  h.wrapper.get('button').element.blur()
  await h.notify(false)
  expect(h.wrapper.find('article').exists()).toBe(false)
  expect(h.frames.size).toBe(1)
  h.wrapper.unmount()
  expect(h.frames.size).toBe(0)
})

it('recovers after a viewport resize without ResizeObserver and keeps distant batches unloaded', async () => {
  vi.stubGlobal('ResizeObserver', undefined)
  const h = visibilityHarness()
  try {
    await h.flush()
    window.dispatchEvent(new Event('resize'))
    await h.flush()
    expect(h.wrapper.find('article').exists()).toBe(false)
    h.position(window.innerHeight + 500)
    window.dispatchEvent(new Event('scroll'))
    // A layout update replaces the queued scroll check, but must still recover visibility.
    window.dispatchEvent(new Event('resize'))
    expect(h.frames.size).toBe(1)
    await h.flush()
    expect(h.wrapper.find('article').exists()).toBe(true)
  } finally {
    h.wrapper.unmount()
  }
})

it('renders immediately without IntersectionObserver', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(window, 'IntersectionObserver')
  Reflect.deleteProperty(window, 'IntersectionObserver')
  const wrapper = mount(WindowedPhotoBatch, {
    props: { count: 1 },
    slots: { default: '<article>photo</article>' }
  })
  try {
    await nextTick()
    expect(wrapper.find('article').exists()).toBe(true)
  } finally {
    wrapper.unmount()
    if (descriptor) Object.defineProperty(window, 'IntersectionObserver', descriptor)
  }
})
