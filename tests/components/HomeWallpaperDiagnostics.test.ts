import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import { preloadWallpaper, useHomeWallpaper } from '../../src/composables/useHomeWallpaper'
import { reportError, trackDiagnostic } from '../../src/utils/errorReporting/errorReporter'
import {
  readCustomWallpaper,
  listCustomWallpapers,
  writeCustomWallpaper,
  removeCustomWallpaper,
  WallpaperLimitError,
  type CustomWallpaper
} from '../../src/utils/homeWallpaperStorage'
import { convertWallpaperImages } from '../../src/utils/image'
import { MAX_CUSTOM_WALLPAPERS } from '../../src/data/homeWallpaperLimits'

vi.mock('../../src/utils/errorReporting/errorReporter', async (original) => ({
  ...(await original<object>()),
  reportError: vi.fn(),
  trackDiagnostic: vi.fn()
}))
vi.mock('../../src/utils/homeWallpaperStorage', async (original) => ({
  ...(await original<object>()),
  readCustomWallpaper: vi.fn(),
  writeCustomWallpaper: vi.fn(),
  listCustomWallpapers: vi.fn(),
  removeCustomWallpaper: vi.fn()
}))
vi.mock('../../src/utils/storedImage', () => ({
  inspectImageHeader: vi.fn(async (blob: Blob) => ({ blob, extension: 'webp' }))
}))
vi.mock('../../src/utils/image', () => ({
  MAX_IMAGE_BYTES: 10000,
  snapshotImageFile: vi.fn(async (file: File) => file),
  convertWallpaperImages: vi.fn()
}))
vi.mock('../../src/data/homeWallpapers', () => ({
  defaultWallpaperId: () => 'default',
  homeWallpapers: [{ id: 'old' }, { id: 'default' }, { id: 'chosen' }],
  wallpaperUrl: (item: { id: string }) => item.id
}))

const failures = new Set<string>()
const corsFailures = new Set<string>()
const held = new Set<string>()
const requested: string[] = []
const notify = vi.fn()
let wallpaper: ReturnType<typeof useHomeWallpaper>
let wrapper: ReturnType<typeof mount> | undefined
const paused = ref(false)
let storedPhotos: CustomWallpaper[] = []
beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  failures.clear()
  corsFailures.clear()
  held.clear()
  requested.length = 0
  paused.value = false
  storedPhotos = []
  vi.mocked(listCustomWallpapers)
    .mockReset()
    .mockImplementation(async () => storedPhotos)
  vi.mocked(writeCustomWallpaper)
    .mockReset()
    .mockImplementation(async (_, entry) => {
      storedPhotos = [...storedPhotos.filter((photo) => photo.id !== entry.id), entry]
      return storedPhotos
    })
  vi.mocked(removeCustomWallpaper)
    .mockReset()
    .mockImplementation(async (id) => {
      storedPhotos = storedPhotos.filter((photo) => photo.id !== id)
      return storedPhotos
    })
  vi.mocked(convertWallpaperImages)
    .mockReset()
    .mockResolvedValue({
      blob: new Blob(['photo'], { type: 'image/webp' }),
      thumbnail: new Blob(['thumb'], { type: 'image/webp' })
    })
  vi.mocked(readCustomWallpaper)
    .mockReset()
    .mockResolvedValue(new Blob(['photo'], { type: 'image/webp' }))
  let urls = 0
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = vi.fn(() => `blob:photo-${++urls}`)
      static revokeObjectURL = vi.fn()
    }
  )
  vi.stubGlobal(
    'Image',
    class {
      naturalWidth = 100
      naturalHeight = 100
      crossOrigin: string | null = null
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      removeAttribute() {}
      private url = ''
      get src() {
        return this.url
      }
      set src(value: string) {
        this.url = value
        requested.push(value)
        if (!held.has(value))
          queueMicrotask(() =>
            failures.has(value) || (corsFailures.has(value) && this.crossOrigin === 'anonymous')
              ? this.onerror?.()
              : this.onload?.()
          )
      }
    }
  )
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
it('falls back to a normal background when the server does not support CORS', async () => {
  const url = 'https://images.example/wallpaper.webp'
  corsFailures.add(url)
  const image = await preloadWallpaper(url, new AbortController().signal)
  expect(image.src).toBe(url)
  expect(image.crossOrigin).toBeNull()
  expect(requested).toEqual([url, url])
})

it('keeps the loaded image if another selection times out', async () => {
  await render('default')
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  held.add('chosen')
  const previous = wallpaper.loadedImage.value
  const selecting = wallpaper.select('chosen')
  await vi.advanceTimersByTimeAsync(15000)
  await selecting
  expect(wallpaper.loadedImage.value).toBe(previous)
  expect(wallpaper.selected.value).toBe('default')
  expect(notify).toHaveBeenCalledWith('load')
})

async function render(id: string, extra = {}) {
  localStorage.setItem(
    'infinity-nikki-home-wallpaper',
    JSON.stringify({ wallpaperId: id, ...extra })
  )
  wrapper = mount(
    defineComponent({
      setup() {
        wallpaper = useHomeWallpaper(notify, paused)
        return () => null
      }
    })
  )
  await flushPromises()
}

it('records only a breadcrumb when the default preset recovers restoration', async () => {
  failures.add('old')
  await render('old')
  expect(requested).toEqual(['old', 'default'])
  expect(wallpaper.selected.value).toBe('default')
  expect(reportError).not.toHaveBeenCalled()
  expect(notify).not.toHaveBeenCalled()
  expect(trackDiagnostic).toHaveBeenCalledWith('home-wallpaper', 'fallback')
})

it('reports once when both restoration candidates fail', async () => {
  failures.add('old')
  failures.add('default')
  await render('old')
  expect(reportError).toHaveBeenCalledTimes(1)
  expect(notify).toHaveBeenCalledTimes(1)
  expect(wallpaper.pending.value).toBeNull()
})

it('retains a custom storage failure even when the default preset succeeds', async () => {
  const error = new DOMException('Storage unavailable', 'UnknownError')
  vi.mocked(readCustomWallpaper).mockRejectedValue(error)
  await render('custom')
  expect(wallpaper.selected.value).toBe('default')
  expect(reportError).toHaveBeenCalledWith(error, {
    module: 'home-wallpaper',
    action: 'load-custom'
  })
  expect(reportError).toHaveBeenCalledTimes(1)
})

it('does not start a stale fallback after the user selects another wallpaper', async () => {
  held.add('old')
  await render('old')
  await wallpaper.select('chosen')
  await flushPromises()
  expect(requested).toEqual(['old', 'chosen'])
  expect(wallpaper.selected.value).toBe('chosen')
  expect(reportError).not.toHaveBeenCalled()
})

it('still resets settings when the default wallpaper is already selected', async () => {
  await render('default')
  wallpaper.setBlur(12)
  wallpaper.setLightness(25)
  await wallpaper.reset()
  expect(wallpaper.blur.value).toBe(0)
  expect(wallpaper.lightness.value).toBe(100)
})

it('starts from checked photos, stops below two, and clears selections on reset', async () => {
  await render('default')
  await wallpaper.toggleRotation('old')
  expect(wallpaper.rotating.value).toBe(false)
  await wallpaper.toggleRotation('chosen')
  expect(wallpaper.rotating.value).toBe(true)
  await wallpaper.toggleRotation('old')
  expect(wallpaper.rotating.value).toBe(false)
  await wallpaper.toggleRotation('old')
  expect(wallpaper.rotating.value).toBe(true)
  await wallpaper.reset()
  expect(wallpaper.rotating.value).toBe(false)
  expect(wallpaper.rotationIds.value).toEqual([])
  expect(JSON.parse(localStorage.getItem('infinity-nikki-home-wallpaper')!).rotationIds).toEqual([])
})

it('rotates without persisting automatic selections and restores the manual wallpaper', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await render('default', { rotationIds: ['old', 'chosen'], interval: 5 })
  await vi.advanceTimersByTimeAsync(5000)
  await flushPromises()
  expect(wallpaper.selected.value).toBe('old')
  expect(JSON.parse(localStorage.getItem('infinity-nikki-home-wallpaper')!).wallpaperId).toBe(
    'default'
  )
  await vi.advanceTimersByTimeAsync(5000)
  await flushPromises()
  expect(wallpaper.selected.value).toBe('chosen')
  await wallpaper.toggleRotation('old')
  expect(wallpaper.selected.value).toBe('default')
})

it('pauses in settings and resumes with a fresh interval, then clears timers on unmount', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await render('default', { rotationIds: ['old', 'chosen'], rotating: true, interval: 5 })
  paused.value = true
  await flushPromises()
  await vi.advanceTimersByTimeAsync(20000)
  expect(requested).toEqual(['default'])
  paused.value = false
  await flushPromises()
  await vi.advanceTimersByTimeAsync(4999)
  expect(requested).toEqual(['default'])
  await vi.advanceTimersByTimeAsync(1)
  await flushPromises()
  expect(wallpaper.selected.value).toBe('old')
  wrapper?.unmount()
  wrapper = undefined
  await vi.advanceTimersByTimeAsync(20000)
  expect(requested).toEqual(['default', 'old'])
})

it('skips a failed rotation photo and stops with the current image intact when all fail', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  failures.add('old')
  await render('default', { rotationIds: ['old', 'chosen'], rotating: true, interval: 5 })
  await vi.advanceTimersByTimeAsync(5000)
  await flushPromises()
  expect(wallpaper.selected.value).toBe('chosen')
  expect(notify).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(5000)
  await flushPromises()
  expect(wallpaper.selected.value).toBe('chosen')
  expect(wallpaper.rotating.value).toBe(false)
  expect(notify).toHaveBeenCalledTimes(1)
})

it('keeps failed removals intact and restores the default after deleting the current custom photo', async () => {
  await render('custom')
  const source = wallpaper.source.value
  vi.mocked(removeCustomWallpaper).mockRejectedValueOnce(new Error('write failed'))
  await wallpaper.remove('custom')
  expect(wallpaper.source.value).toBe(source)
  expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(source)
  await wallpaper.remove('custom')
  expect(wallpaper.selected.value).toBe('default')
  expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(source)
  wallpaper.releaseSource(source)
  expect(URL.revokeObjectURL).toHaveBeenCalledWith(source)
})

it('continues a batch after a failed save and applies only a successfully saved photo', async () => {
  await render('default')
  vi.mocked(writeCustomWallpaper).mockRejectedValueOnce(new Error('quota'))
  await wallpaper.upload([new File(['a'], 'a.webp'), new File(['b'], 'b.webp')])
  expect(writeCustomWallpaper).toHaveBeenCalledTimes(2)
  const second = vi.mocked(writeCustomWallpaper).mock.calls[1]![1]
  expect(wallpaper.selected.value).toBe(second.id)
  expect(readCustomWallpaper).not.toHaveBeenCalled()
  expect(wallpaper.loadedImage.value?.src).toBe(wallpaper.source.value)
  expect(notify).toHaveBeenCalledWith('storage')
  expect(wallpaper.uploading.value).toBe(false)
})

it('releases stale custom URLs and ignores a slow selection after a newer choice', async () => {
  await render('default')
  held.add('blob:photo-1')
  const old = wallpaper.select('custom')
  await flushPromises()
  await wallpaper.select('chosen')
  await old
  expect(wallpaper.selected.value).toBe('chosen')
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo-1')
  expect(notify).not.toHaveBeenCalled()
})

it('pauses while the page is hidden and does not apply a late automatic image in settings', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  let background = true
  const visibility = vi.spyOn(document, 'hidden', 'get').mockImplementation(() => background)
  try {
    await render('default', { rotationIds: ['old', 'chosen'], rotating: true, interval: 5 })
    await vi.advanceTimersByTimeAsync(15000)
    expect(requested).toEqual(['default'])
    background = false
    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    held.add('old')
    await vi.advanceTimersByTimeAsync(5000)
    paused.value = true
    await flushPromises()
    await vi.advanceTimersByTimeAsync(15000)
    expect(wallpaper.selected.value).toBe('default')
    expect(notify).not.toHaveBeenCalled()
  } finally {
    visibility.mockRestore()
  }
})

const photos = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `custom-${i}`,
    name: `${i}.webp`,
    thumbnail: new Blob(['thumb'])
  }))

it('does not decode or save files when storage is already full', async () => {
  await render('default')
  storedPhotos = photos(MAX_CUSTOM_WALLPAPERS)
  await wallpaper.upload([new File(['a'], 'a.webp')])
  expect(convertWallpaperImages).not.toHaveBeenCalled()
  expect(writeCustomWallpaper).not.toHaveBeenCalled()
  expect(notify).toHaveBeenCalledWith('limit')
  expect(wallpaper.customPhotos.value).toHaveLength(MAX_CUSTOM_WALLPAPERS)
  expect(wallpaper.uploading.value).toBe(false)
})

it('fills the last slot after a failed save and skips remaining files', async () => {
  await render('default')
  storedPhotos = photos(MAX_CUSTOM_WALLPAPERS - 1)
  vi.mocked(writeCustomWallpaper).mockRejectedValueOnce(new Error('save failed'))
  await wallpaper.upload(['a', 'b', 'c'].map((name) => new File([name], `${name}.webp`)))
  expect(writeCustomWallpaper).toHaveBeenCalledTimes(2)
  expect(convertWallpaperImages).toHaveBeenCalledTimes(2)
  expect(notify).toHaveBeenCalledWith('storage')
  expect(notify).toHaveBeenCalledWith('limit')
  expect(wallpaper.customPhotos.value).toHaveLength(MAX_CUSTOM_WALLPAPERS)
})

it('handles a slot taken by another tab without treating the limit as a storage failure', async () => {
  await render('default')
  storedPhotos = photos(9)
  vi.mocked(writeCustomWallpaper).mockImplementationOnce(async () => {
    storedPhotos = photos(10)
    throw new WallpaperLimitError()
  })
  await wallpaper.upload(['a', 'b'].map((name) => new File([name], `${name}.webp`)))
  expect(writeCustomWallpaper).toHaveBeenCalledTimes(1)
  expect(notify).toHaveBeenCalledWith('limit')
  expect(reportError).not.toHaveBeenCalled()
  expect(wallpaper.selected.value).toBe('default')
})

it('allows exactly the remaining number of files without a limit warning', async () => {
  await render('default')
  storedPhotos = photos(9)
  await wallpaper.upload([new File(['a'], 'a.webp')])
  expect(writeCustomWallpaper).toHaveBeenCalledTimes(1)
  expect(notify).not.toHaveBeenCalled()
})

it('refreshes the library after another tab removes a photo without rebuilding retained URLs', async () => {
  await render('default')
  storedPhotos = photos(10)
  await wallpaper.prepareCustom()
  const previous = wallpaper.customPhotos.value
  storedPhotos = storedPhotos.slice(1)
  await wallpaper.prepareCustom()
  expect(wallpaper.customPhotos.value).toHaveLength(9)
  expect(wallpaper.customPhotos.value[0]!.url).toBe(previous[1]!.url)
  expect(URL.createObjectURL).toHaveBeenCalledTimes(10)
  expect(URL.revokeObjectURL).toHaveBeenCalledWith(previous[0]!.url)
})

it('shares an in-flight library read with upload and uses committed lists without re-reading', async () => {
  await render('default')
  let resolve!: (value: CustomWallpaper[]) => void
  vi.mocked(listCustomWallpapers).mockReturnValueOnce(
    new Promise((done) => {
      resolve = done
    })
  )
  const opening = wallpaper.prepareCustom()
  const adding = wallpaper.upload([new File(['a'], 'a.webp'), new File(['b'], 'b.webp')])
  resolve([])
  await Promise.all([opening, adding])
  expect(listCustomWallpapers).toHaveBeenCalledTimes(1)
  expect(wallpaper.customPhotos.value).toHaveLength(2)
  expect(wallpaper.selected.value).toBe(storedPhotos[1]!.id)
  await wallpaper.remove(storedPhotos[0]!.id)
  expect(listCustomWallpapers).toHaveBeenCalledTimes(1)
  expect(wallpaper.customPhotos.value).toHaveLength(1)
})

it('retains the previous list on a refresh failure and retries on reopening', async () => {
  await render('default')
  storedPhotos = photos(2)
  await wallpaper.prepareCustom()
  const previous = wallpaper.customPhotos.value
  vi.mocked(listCustomWallpapers).mockRejectedValueOnce(new Error('read failed'))
  await wallpaper.prepareCustom()
  expect(wallpaper.customPhotos.value).toBe(previous)
  expect(notify).toHaveBeenCalledWith('load')
  storedPhotos = photos(3)
  await wallpaper.prepareCustom()
  expect(wallpaper.customPhotos.value).toHaveLength(3)
})

it('applies the last successful photo even if a later file fails to save', async () => {
  await render('default')
  vi.mocked(writeCustomWallpaper)
    .mockImplementationOnce(async (_, entry) => {
      storedPhotos = [entry]
      return storedPhotos
    })
    .mockRejectedValueOnce(new Error('save failed'))
  await wallpaper.upload(['a', 'b'].map((name) => new File([name], `${name}.webp`)))
  expect(wallpaper.customPhotos.value).toHaveLength(1)
  expect(wallpaper.selected.value).toBe(storedPhotos[0]!.id)
  expect(notify).toHaveBeenCalledWith('storage')
})

it('keeps a saved photo available when a later limit conflict cannot refresh the library', async () => {
  await render('default')
  vi.mocked(writeCustomWallpaper)
    .mockImplementationOnce(async (_, entry) => {
      storedPhotos = [entry]
      return storedPhotos
    })
    .mockImplementationOnce(async () => {
      vi.mocked(listCustomWallpapers).mockRejectedValueOnce(new Error('refresh failed'))
      throw new WallpaperLimitError()
    })
  await wallpaper.upload(['a', 'b'].map((name) => new File([name], `${name}.webp`)))
  expect(wallpaper.selected.value).toBe(storedPhotos[0]!.id)
  expect(notify).toHaveBeenCalledWith('limit')
  expect(notify).toHaveBeenCalledWith('load')
  expect(wallpaper.uploading.value).toBe(false)
})

it('does not write photos or create thumbnail URLs after unmounting during conversion', async () => {
  await render('default')
  let resolve!: (images: { blob: Blob; thumbnail: Blob }) => void
  vi.mocked(convertWallpaperImages).mockReturnValueOnce(
    new Promise((done) => {
      resolve = done
    })
  )
  const adding = wallpaper.upload([new File(['a'], 'a.webp')])
  await flushPromises()
  wrapper!.unmount()
  wrapper = undefined
  resolve({
    blob: new Blob(['converted'], { type: 'image/webp' }),
    thumbnail: new Blob(['thumb'], { type: 'image/webp' })
  })
  await adding
  expect(convertWallpaperImages).toHaveBeenCalledTimes(1)
  expect(writeCustomWallpaper).not.toHaveBeenCalled()
  expect(URL.createObjectURL).not.toHaveBeenCalled()
  expect(notify).not.toHaveBeenCalled()
})

it('removes stale rotation choices on reopening and restores the fixed wallpaper when fewer than two remain', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  storedPhotos = photos(2)
  await render('default', { rotationIds: ['custom-0', 'custom-1'], rotating: true, interval: 5 })
  await vi.advanceTimersByTimeAsync(5000)
  await flushPromises()
  expect(wallpaper.selected.value).toBe('custom-0')
  storedPhotos = storedPhotos.slice(1)
  await wallpaper.prepareCustom()
  expect(wallpaper.rotationIds.value).toEqual(['custom-1'])
  expect(wallpaper.rotating.value).toBe(false)
  expect(wallpaper.selected.value).toBe('default')
})
