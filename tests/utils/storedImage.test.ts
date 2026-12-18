// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import {
  convertImageForStorage,
  inspectImageHeader,
  inspectStoredImage
} from '../../src/utils/storedImage'
import { convertImageToWebp, encodeSingleImage, validateImageBlob } from '../../src/utils/image'
vi.mock('../../src/utils/image', () => ({
  convertImageToWebp: vi.fn(),
  encodeSingleImage: vi.fn(),
  validateImageBlob: vi.fn(),
  MAX_IMAGE_BYTES: 64 * 1024 * 1024
}))
afterEach(() => vi.resetAllMocks())
const png = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), 'original'], 'wrong.jpg', {
  type: 'image/jpeg'
})
it('reads only the header and preserves complete image bytes with the corrected type', async () => {
  const photo = new Blob([png, new Uint8Array(1000)], { type: 'image/jpeg' })
  const fullRead = vi.spyOn(photo, 'arrayBuffer')
  const slice = vi.spyOn(photo, 'slice')
  const checked = await inspectImageHeader(photo)
  expect(fullRead).not.toHaveBeenCalled()
  expect(slice).toHaveBeenCalledWith(0, 64)
  expect(checked.extension).toBe('png')
  expect(checked.blob.type).toBe('image/png')
  expect(checked.blob.size).toBe(photo.size)
  expect(validateImageBlob).not.toHaveBeenCalled()
  const complete = await inspectStoredImage(photo, false)
  expect(await checked.blob.arrayBuffer()).toEqual(complete.bytes)
})
it('rejects invalid signatures in the lightweight path', async () => {
  await expect(inspectImageHeader(new Blob(['invalid']))).rejects.toThrow('signature')
  await expect(inspectImageHeader(new Blob([]))).rejects.toThrow('size')
})
it.each(['png-output', 'null-output', 'throws'])(
  'preserves original bytes on %s and corrects MIME',
  async (mode) => {
    if (mode === 'png-output')
      vi.mocked(convertImageToWebp).mockResolvedValue(
        new Blob([await png.arrayBuffer(), 'reencoded'], { type: 'image/png' })
      )
    else vi.mocked(convertImageToWebp).mockRejectedValue(new Error(mode))
    const result = await convertImageForStorage(png)
    expect(result.type).toBe('image/png')
    expect(new Uint8Array(await result.arrayBuffer())).toEqual(
      new Uint8Array(await png.arrayBuffer())
    )
    expect(validateImageBlob).toHaveBeenCalledOnce()
  }
)
it('passes the cover limit and the actual original format to the encoder', async () => {
  const resized = new Blob([png, 'scaled'], { type: 'image/png' })
  vi.mocked(encodeSingleImage).mockResolvedValue(resized)
  expect(await convertImageForStorage(png, { maxEdge: 1920 })).toBe(resized)
  expect(encodeSingleImage).toHaveBeenCalledWith(
    expect.objectContaining({ type: 'image/png' }),
    1920,
    true
  )
})
it('keeps successful WebP encoding', async () => {
  const output = new Blob(['RIFF0000WEBPencoded'], { type: 'image/webp' })
  vi.mocked(convertImageToWebp).mockResolvedValue(output)
  expect(await (await convertImageForStorage(png)).text()).toBe(await output.text())
  expect(validateImageBlob).not.toHaveBeenCalled()
})
it('does not save an undecodable original', async () => {
  vi.mocked(convertImageToWebp).mockRejectedValue(new Error('encoding failed'))
  vi.mocked(validateImageBlob).mockRejectedValue(new Error('decode failed'))
  await expect(convertImageForStorage(png)).rejects.toThrow('decode failed')
})
it('rejects invalid signatures and oversized originals', async () => {
  vi.mocked(convertImageToWebp).mockRejectedValue(new Error('encoding failed'))
  await expect(convertImageForStorage(new File(['bad'], 'bad.png'))).rejects.toThrow('signature')
  const large = new File(['x'], 'large.png')
  Object.defineProperty(large, 'size', { value: 65 * 1024 * 1024 })
  await expect(convertImageForStorage(large)).rejects.toThrow('size')
})
