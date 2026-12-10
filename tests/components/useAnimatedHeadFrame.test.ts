import { effectScope, nextTick, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useAnimatedHeadFrame } from '../../src/composables/useAnimatedHeadFrame'
import {
  headFrames,
  type AnimatedHeadFrame,
  headFramePlayerAssets,
  headFrameViewport
} from '../../src/utils/animatedHeadFrames'

const animations = Object.values(headFrames)
  .map((frame) => frame.animation)
  .filter((animation): animation is AnimatedHeadFrame => animation !== undefined)

const mocks = vi.hoisted(() => ({ instances: [] as any[] }))
vi.mock('@esotericsoftware/spine-player', () => ({
  SpinePlayer: class {
    canvas = document.createElement('canvas')
    loseContext = vi.fn()
    context = { gl: { getExtension: () => ({ loseContext: this.loseContext }) } }
    dispose = vi.fn()
    setAnimation = vi.fn()
    play = vi.fn()
    pause = vi.fn()
    constructor(
      public host: HTMLElement,
      public config: any
    ) {
      mocks.instances.push(this)
    }
  }
}))

beforeEach(() => {
  let nextUrl = 0
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => `blob:test-${++nextUrl}`)
      static revokeObjectURL = vi.fn()
    }
  )
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) =>
      String(url).endsWith('.json')
        ? Response.json({ bones: [{ name: 'root' }] })
        : new Response(String(url).endsWith('.atlas') ? 'texture.png\nsize:1,1\n' : 'texture')
    )
  )
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  mocks.instances.length = 0
  vi.useRealTimers()
  document.body.replaceChildren()
})

it('starts all resource requests before any completes and passes downloaded data to the player', async () => {
  const frame = animations.find((frame) => frame.textures.length === 3)!
  const assets = headFramePlayerAssets(frame)
  const pending = new Map<string, (response: Response) => void>()
  vi.mocked(fetch).mockImplementation(
    (url) => new Promise((resolve) => pending.set(String(url), resolve))
  )
  const scope = effectScope()
  scope.run(() => useAnimatedHeadFrame(ref(frame), ref(true), ref(0), vi.fn()))
  try {
    await flushPromises()
    expect([...pending.keys()]).toEqual([
      assets.jsonUrl,
      assets.atlasUrl,
      ...Object.values(assets.rawDataURIs)
    ])
    expect(mocks.instances).toHaveLength(0)
    pending.get(assets.jsonUrl)!(Response.json({ bones: [] }))
    pending.get(assets.atlasUrl)!(new Response('纹理.png\nsize:1,1\n'))
    const urls = Object.values(assets.rawDataURIs)
    urls.slice(0, -1).forEach((url) => pending.get(url)!(new Response('texture')))
    await flushPromises()
    expect(mocks.instances).toHaveLength(0)
    expect(URL.createObjectURL).not.toHaveBeenCalled()
    pending.get(urls.at(-1)!)!(new Response('texture'))
    await flushPromises()
    expect(mocks.instances).toHaveLength(1)
    const data = mocks.instances[0].config.rawDataURIs
    expect(data[assets.atlasUrl]).toBe('data:text/plain,纹理.png\nsize:1,1\n')
    for (const path of Object.keys(assets.rawDataURIs)) expect(data[path]).toMatch(/^blob:/)
    expect(fetch).toHaveBeenCalledTimes(5)
    scope.stop()
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(3)
    for (const path of Object.keys(assets.rawDataURIs))
      expect(URL.revokeObjectURL).toHaveBeenCalledWith(data[path])
  } finally {
    scope.stop()
  }
})

it.each(['atlas', 'texture'])(
  'aborts sibling requests after a %s failure and permits retry',
  async (kind) => {
    const original = vi.mocked(fetch).getMockImplementation()!
    vi.mocked(fetch).mockImplementation((url, init) => {
      if (String(url).includes(kind === 'atlas' ? '.atlas' : '?tr='))
        return Promise.resolve(new Response('', { status: 503 }))
      return original(url, init)
    })
    const scope = effectScope()
    const retry = ref(0)
    const result = scope.run(() =>
      useAnimatedHeadFrame(ref(animations[0]), ref(true), retry, vi.fn())
    )!
    try {
      await flushPromises()
      expect(result.failed.value).toBe(true)
      expect(mocks.instances).toHaveLength(0)
      expect(URL.createObjectURL).not.toHaveBeenCalled()
      for (const [, options] of vi.mocked(fetch).mock.calls)
        expect(options!.signal!.aborted).toBe(true)
      vi.mocked(fetch).mockImplementation(original)
      retry.value++
      await flushPromises()
      expect(result.failed.value).toBe(false)
      expect(mocks.instances).toHaveLength(1)
    } finally {
      scope.stop()
    }
  }
)

it('maps every texture page to WebP while keeping skeleton and atlas URLs unchanged', () => {
  expect(Object.keys(headFrames)).toHaveLength(86)
  expect(Object.values(headFrames).every((frame) => frame.image.endsWith('.png'))).toBe(true)
  expect(headFrames['1070020004'].animation).toBeUndefined()
  const frames = animations
  expect(new Set(frames.map((f) => f.json)).size).toBe(58)
  const frame = frames.find((f) => f.textures.length === 3)!
  const assets = headFramePlayerAssets(frame)
  expect(assets.jsonUrl).not.toContain('?')
  expect(assets.atlasUrl).not.toContain('?')
  expect(Object.entries(assets.rawDataURIs)).toHaveLength(3)
  for (const [key, url] of Object.entries(assets.rawDataURIs)) expect(url).toBe(key + '?tr=f-webp')
})

it('composites rendered frames, supports pause, and releases the player on selection/close/unmount', async () => {
  const scope = effectScope()
  const selection = ref(animations[0])
  const active = ref(true)
  const repaint = vi.fn()
  const result = scope.run(() => useAnimatedHeadFrame(selection, active, ref(0), repaint))!
  try {
    await flushPromises()
    const first = mocks.instances[0]
    expect(first.config.rawDataURIs[first.config.jsonUrl]).toContain('"bones"')
    first.config.success(first)
    expect(first.setAnimation).toHaveBeenCalledWith(selection.value.defaultAnimation, true)
    first.config.draw(first)
    expect(result.canvas.value).toBe(first.canvas)
    expect(repaint).toHaveBeenCalled()
    result.togglePause()
    expect(first.pause).toHaveBeenCalledOnce()
    result.togglePause()
    expect(first.play).toHaveBeenCalledTimes(2)
    selection.value = animations[1]
    await flushPromises()
    expect(first.dispose).toHaveBeenCalledOnce()
    expect(first.loseContext).toHaveBeenCalledOnce()
    first.config.draw(first)
    expect(result.canvas.value).toBeNull()
    const second = mocks.instances[1]
    active.value = false
    await nextTick()
    expect(second.dispose).toHaveBeenCalledOnce()
    expect(document.querySelector('[aria-hidden="true"]')).toBeNull()
    active.value = true
    await flushPromises()
    scope.stop()
    expect(mocks.instances[2].dispose).toHaveBeenCalledOnce()
  } finally {
    scope.stop()
  }
})

it.each(['network', 'empty', 'http', 'invalid'])(
  'contains %s JSON failures and permits retry',
  async (failure) => {
    vi.mocked(fetch).mockImplementationOnce(async () => {
      if (failure === 'network') throw new TypeError('Failed to fetch')
      if (failure === 'empty') return new Response('')
      if (failure === 'http') return new Response('', { status: 503 })
      return Response.json({ error: 'unavailable' })
    })
    const scope = effectScope()
    const retry = ref(0)
    const result = scope.run(() =>
      useAnimatedHeadFrame(ref(animations[0]), ref(true), retry, vi.fn())
    )!
    try {
      await flushPromises()
      expect(result.failed.value).toBe(true)
      expect(mocks.instances).toHaveLength(0)
      retry.value++
      await flushPromises()
      expect(result.failed.value).toBe(false)
      expect(mocks.instances).toHaveLength(1)
    } finally {
      scope.stop()
    }
  }
)

it('aborts a pending skeleton request when closed and discards its late result', async () => {
  let resolve!: (response: Response) => void
  vi.mocked(fetch).mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done
      })
  )
  const scope = effectScope()
  const active = ref(true)
  scope.run(() => useAnimatedHeadFrame(ref(animations[0]), active, ref(0), vi.fn()))
  try {
    await flushPromises()
    const signal = vi.mocked(fetch).mock.calls[0][1]!.signal!
    active.value = false
    await nextTick()
    expect(signal.aborted).toBe(true)
    resolve(Response.json({ bones: [] }))
    await flushPromises()
    expect(mocks.instances).toHaveLength(0)
    expect(URL.createObjectURL).not.toHaveBeenCalled()
  } finally {
    scope.stop()
  }
})

it('handles load failure and timeout, then retries without retaining failed players', async () => {
  vi.useFakeTimers()
  const scope = effectScope()
  const retry = ref(0)
  const result = scope.run(() =>
    useAnimatedHeadFrame(ref(animations[0]), ref(true), retry, vi.fn())
  )!
  try {
    await flushPromises()
    mocks.instances[0].config.error(mocks.instances[0], '404')
    await vi.runAllTicks()
    expect(result.failed.value).toBe(true)
    expect(result.canvas.value).toBeNull()
    expect(mocks.instances[0].dispose).toHaveBeenCalledOnce()
    retry.value++
    await flushPromises()
    expect(result.failed.value).toBe(false)
    await vi.advanceTimersByTimeAsync(30000)
    expect(result.failed.value).toBe(true)
    expect(mocks.instances[1].dispose).toHaveBeenCalledOnce()
  } finally {
    scope.stop()
  }
})

it('aborts timed-out texture downloads and ignores their late completion after retry', async () => {
  vi.useFakeTimers()
  const original = vi.mocked(fetch).getMockImplementation()!
  let finish!: (response: Response) => void
  vi.mocked(fetch).mockImplementation((url, init) =>
    String(url).includes('?tr=')
      ? new Promise((resolve) => {
          finish = resolve
        })
      : original(url, init)
  )
  const scope = effectScope()
  const retry = ref(0)
  const result = scope.run(() =>
    useAnimatedHeadFrame(ref(animations[0]), ref(true), retry, vi.fn())
  )!
  try {
    await flushPromises()
    await vi.advanceTimersByTimeAsync(30000)
    expect(result.failed.value).toBe(true)
    for (const [, options] of vi.mocked(fetch).mock.calls)
      expect(options!.signal!.aborted).toBe(true)
    expect(URL.createObjectURL).not.toHaveBeenCalled()
    vi.mocked(fetch).mockImplementation(original)
    retry.value++
    await flushPromises()
    expect(result.failed.value).toBe(false)
    expect(mocks.instances).toHaveLength(1)
    finish(new Response('late texture'))
    await flushPromises()
    expect(mocks.instances).toHaveLength(1)
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
  } finally {
    scope.stop()
  }
})

it('preserves old negative-Y artboards and places new positive-Y artboards correctly', () => {
  expect(headFrameViewport(headFrames['1070020001'].animation!).y).toBe(-1237.5)
  for (const id of ['1070020078', '1070020079', '1070020080', '1070020082']) {
    expect(headFrameViewport(headFrames[id].animation!)).toMatchObject({
      x: -128,
      y: -128,
      width: 1280,
      height: 1280
    })
  }
  for (const id of ['1070020083', '1070020084', '1070020085', '1070020086']) {
    expect(headFrameViewport(headFrames[id].animation!).y).toBe(-1152)
  }
  expect(headFrames['1070020082'].animation!.textures).toHaveLength(9)
  expect(headFrames['1070020081'].animation).toBeUndefined()
  expect(headFrames['1070020087'].animation).toBeUndefined()
})
