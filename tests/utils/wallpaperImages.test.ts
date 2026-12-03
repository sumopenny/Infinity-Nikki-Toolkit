// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { convertWallpaperImages } from '../../src/utils/image'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function setup(width = 6000, height = 4000, output: 'webp' | 'null' | 'png' = 'webp') {
  const close = vi.fn()
  const decode = vi.fn(async () => ({ width, height, close }))
  vi.stubGlobal('createImageBitmap', decode)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn()
  } as unknown as CanvasRenderingContext2D)
  const sizes: number[][] = []
  const canvases: HTMLCanvasElement[] = []
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    done
  ) {
    sizes.push([this.width, this.height])
    canvases.push(this)
    done(
      output === 'null' && sizes.length === 2
        ? null
        : new Blob(['encoded'], { type: output === 'png' ? 'image/png' : 'image/webp' })
    )
  })
  return { decode, close, sizes, canvases }
}

it('decodes once for both sizes and releases the bitmap and canvas buffers', async () => {
  const { decode, close, sizes, canvases } = setup()
  const result = await convertWallpaperImages(new File(['photo'], 'photo.png'))
  expect(decode).toHaveBeenCalledTimes(1)
  expect(sizes).toEqual([
    [3840, 2560],
    [320, 213]
  ])
  expect(result.blob.type).toBe('image/webp')
  expect(result.thumbnail.type).toBe('image/webp')
  expect(close).toHaveBeenCalledTimes(1)
  expect(canvases.every((canvas) => canvas.width === 0 && canvas.height === 0)).toBe(true)
})

it('does not upscale small photos', async () => {
  const { sizes } = setup(200, 100)
  await convertWallpaperImages(new File(['photo'], 'photo.png'))
  expect(sizes).toEqual([
    [200, 100],
    [200, 100]
  ])
})

it.each(['null', 'png'] as const)(
  'rejects unsupported or failed encoding (%s) and releases resources',
  async (output) => {
    const { close, canvases } = setup(1000, 600, output)
    await expect(convertWallpaperImages(new File(['photo'], 'photo.png'))).rejects.toThrow('WebP')
    expect(close).toHaveBeenCalledTimes(1)
    expect(canvases.every((canvas) => canvas.width === 0 && canvas.height === 0)).toBe(true)
  }
)

it('rejects excessive decoded dimensions before allocating canvases', async () => {
  const { close, sizes } = setup(10000, 10000)
  await expect(convertWallpaperImages(new File(['photo'], 'photo.png'))).rejects.toThrow(
    'dimensions'
  )
  expect(sizes).toEqual([])
  expect(close).toHaveBeenCalledTimes(1)
})
