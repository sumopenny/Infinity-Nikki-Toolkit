import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import HomeWaterSurface from '../../src/components/HomeWaterSurface.vue'
import { createHomeWaterRenderer } from '../../src/utils/homeWaterRipple'

vi.mock('../../src/utils/homeWaterRipple', async (original) => ({
  ...(await original<typeof import('../../src/utils/homeWaterRipple')>()),
  createHomeWaterRenderer: vi.fn()
}))

type Renderer = NonNullable<ReturnType<typeof createHomeWaterRenderer>>
const renderer = {
  setImage: vi.fn<Renderer['setImage']>(),
  draw: vi.fn<Renderer['draw']>(() => true),
  dispose: vi.fn()
}
let images: HTMLImageElement[]
let frames: Map<number, FrameRequestCallback>
let frameId: number
let wrapper: ReturnType<typeof mount>

beforeEach(() => {
  vi.clearAllMocks()
  images = []
  frames = new Map()
  frameId = 0
  vi.mocked(createHomeWaterRenderer).mockReturnValue(renderer)
  vi.stubGlobal(
    'Image',
    class {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      src = ''
      removeAttribute() {}
      constructor() {
        images.push(this as unknown as HTMLImageElement)
      }
    }
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  )
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {}
  }))
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++frameId, callback)
    return frameId
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({
    width: 800,
    height: 600,
    left: 0,
    top: 0
  } as DOMRect)
  wrapper = mount(HomeWaterSurface, { props: { image: new Image(), paused: false } })
})

afterEach(() => {
  wrapper.unmount()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function tick(time: number) {
  const callbacks = [...frames.values()]
  frames.clear()
  callbacks.forEach((callback) => callback(time))
}

it('keeps the same renderer and wave field across image changes and disposes on unmount', async () => {
  tick(10)
  const field = vi.mocked(renderer.draw).mock.calls[0]![0]
  await wrapper.setProps({ image: new Image() })
  expect(renderer.dispose).not.toHaveBeenCalled()
  tick(26)
  expect(createHomeWaterRenderer).toHaveBeenCalledTimes(1)
  expect(renderer.setImage).toHaveBeenCalledWith(images[1])
  expect(images).toHaveLength(2)
  expect(vi.mocked(renderer.draw).mock.calls.at(-1)![0]).toBe(field)
  expect(frames.size).toBe(1)
  wrapper.unmount()
  expect(renderer.dispose).toHaveBeenCalledTimes(1)
})

it('recovers after a texture upload failure using the next shared image', async () => {
  renderer.setImage.mockImplementationOnce(() => {
    throw new Error('texture upload failed')
  })
  await wrapper.setProps({ image: new Image() })
  expect(renderer.dispose).toHaveBeenCalledTimes(1)
  await wrapper.setProps({ image: new Image() })
  expect(createHomeWaterRenderer).toHaveBeenCalledTimes(2)
})

it('applies strength live without recreating the renderer and stops input at zero strength', async () => {
  tick(10)
  const field = vi.mocked(renderer.draw).mock.calls[0]![0]
  const disturb = vi.spyOn(field, 'disturb')
  await wrapper.setProps({ strength: 200, decay: 100 })
  const event = new Event('pointerdown')
  Object.assign(event, { pointerType: 'mouse', clientX: 400, clientY: 300 })
  window.dispatchEvent(event)
  tick(30)
  expect(disturb).toHaveBeenCalledWith(0.5, 0.5, 5.6)
  await wrapper.setProps({ decay: 0 })
  expect(createHomeWaterRenderer).toHaveBeenCalledTimes(1)
  await wrapper.setProps({ strength: 0 })
  expect(field.current.every((value) => value === 0)).toBe(true)
  disturb.mockClear()
  window.dispatchEvent(event)
  expect(frames.size).toBe(0)
  expect(disturb).not.toHaveBeenCalled()
  await wrapper.setProps({ strength: 100 })
  window.dispatchEvent(event)
  tick(50)
  expect(disturb).toHaveBeenCalledWith(0.5, 0.5, 2.8)
})

it('fades existing waves faster after changing the fade speed', async () => {
  tick(10)
  const field = vi.mocked(renderer.draw).mock.calls[0]![0]
  const event = new Event('pointerdown')
  Object.assign(event, { pointerType: 'mouse', clientX: 400, clientY: 300 })
  const energy = () => field.current.reduce((sum, value) => sum + value * value, 0)
  await wrapper.setProps({ decay: 0 })
  window.dispatchEvent(event)
  for (let i = 1; i <= 60; i++) tick(10 + i * 17)
  const slowEnergy = energy()
  field.clear()
  window.dispatchEvent(event)
  tick(1047)
  await wrapper.setProps({ decay: 100 })
  for (let i = 1; i < 60; i++) tick(1047 + i * 17)
  expect(energy()).toBeLessThan(slowEnergy)
  expect(createHomeWaterRenderer).toHaveBeenCalledTimes(1)
})
