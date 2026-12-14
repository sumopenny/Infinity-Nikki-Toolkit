export const IMAGEKIT_IMAGES = 'https://ik.imagekit.io/nikkicube/images/'
export const IMAGEKIT_DETAILS = 'https://ik.imagekit.io/nikkicubeassets/images/itemDetails/'

/** Encode filenames without turning directory separators into %2F. */
export const encodeImagePath = (path: string) => path.split('/').map(encodeURIComponent).join('/')

export function optimizedImageKitUrl(url: string, width?: 120 | 160 | 360): string {
  if (!isImageKitResource(url)) return url
  const parsed = new URL(url)
  const transform = width ? `w-${width},f-webp,q-70` : 'f-webp,q-70'
  parsed.searchParams.set('tr', transform)
  return parsed.toString().replace(`tr=${encodeURIComponent(transform)}`, `tr=${transform}`)
}

export function isImageKitResource(url: string): boolean {
  return url.startsWith(IMAGEKIT_IMAGES) || url.startsWith(IMAGEKIT_DETAILS)
}
