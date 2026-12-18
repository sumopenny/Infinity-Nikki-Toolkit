import { convertImageToWebp, MAX_IMAGE_BYTES, encodeSingleImage, validateImageBlob } from './image'

export const STORED_IMAGE_EXTENSIONS = ['webp', 'png', 'jpg', 'jpeg', 'gif', 'bmp', 'avif']

/** 根据文件头恢复真实类型；扩展名和传入 MIME 均不能替代内容校验。 */
export async function inspectStoredImage(blob: Blob, decode = true) {
  if (!blob.size || blob.size > MAX_IMAGE_BYTES) throw new Error('Image size is invalid')
  const bytes = await blob.arrayBuffer()
  const { extension, type } = inspectImageSignature(bytes)
  const normalized = new Blob([bytes], { type })
  if (decode) await validateImageBlob(normalized)
  return { blob: normalized, extension, bytes }
}

/** 壁纸仅检查文件头，完整性由后续转换或预加载验证。 */
export async function inspectImageHeader(blob: Blob) {
  if (!blob.size || blob.size > MAX_IMAGE_BYTES) throw new Error('Image size is invalid')
  const { extension, type } = inspectImageSignature(await blob.slice(0, 64).arrayBuffer())
  return { blob: blob.type === type ? blob : blob.slice(0, blob.size, type), extension }
}

function inspectImageSignature(bytes: ArrayBuffer) {
  const head = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 64))
  const text = (start: number, end: number) => String.fromCharCode(...head.slice(start, end))
  let extension: string
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') extension = 'webp'
  else if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => head[i] === v)) extension = 'png'
  else if (head[0] === 255 && head[1] === 216 && head[2] === 255) extension = 'jpg'
  else if (['GIF87a', 'GIF89a'].includes(text(0, 6))) extension = 'gif'
  else if (text(0, 2) === 'BM') extension = 'bmp'
  else if (
    text(4, 8) === 'ftyp' &&
    (['avif', 'avis'].includes(text(8, 12)) ||
      Array.from({ length: Math.max(0, Math.floor((head.length - 16) / 4)) }, (_, i) =>
        text(16 + i * 4, 20 + i * 4)
      ).includes('avif'))
  )
    extension = 'avif'
  else throw new Error('Image signature is unsupported or invalid')
  return { extension, type: extension === 'jpg' ? 'image/jpeg' : `image/${extension}` }
}

export function matchesStoredImageExtension(path: string, extension: string): boolean {
  const suffix = path.split('.').pop()?.toLowerCase()
  return suffix === extension || (suffix === 'jpeg' && extension === 'jpg')
}

/** 优先保存 WebP，失败时按原格式保存。仅指定最长边时尝试缩小原图。 */
export async function convertImageForStorage(
  file: File,
  options?: { maxEdge: number }
): Promise<Blob> {
  if (options) {
    const original = await inspectImageHeader(file).catch(() => undefined)
    if (original) {
      const output = await encodeSingleImage(original.blob, options.maxEdge, true)
      if (output === original.blob) return output
      const checked = await inspectImageHeader(output).catch(() => undefined)
      return checked?.blob.type === output.type ? checked.blob : original.blob
    }
  }
  try {
    const output = await convertImageToWebp(file, options)
    const checked = await inspectStoredImage(output, false)
    if (checked.extension === 'webp') return checked.blob
  } catch {
    // 原生编码不可用时继续校验原图；成功回退不作为错误提示。
  }
  return (await inspectStoredImage(file)).blob
}
