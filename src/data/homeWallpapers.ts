export interface HomeWallpaper {
  id: string
  file: string
  label: string
  en: string
}

export const homeWallpapers: readonly HomeWallpaper[] = Array.from({ length: 5 }, (_, index) => {
  const number = index + 1
  return {
    id: 'wallpaper-' + number,
    file: number + '.webp',
    label: '壁纸 ' + number,
    en: 'Wallpaper ' + number
  }
})
export const defaultHomeWallpaper = 'wallpaper-1'
// 图片放在 public/wallpapers；替换文件后更新版本，刷新壁纸和选择器缓存。
const wallpaperVersion = '20261211'

export function wallpaperUrl(wallpaper: HomeWallpaper) {
  return `/wallpapers/${encodeURIComponent(wallpaper.file)}?v=${wallpaperVersion}`
}

export function defaultWallpaperId(): string | null {
  return homeWallpapers.find((item) => item.id === defaultHomeWallpaper)?.id ??
    homeWallpapers[0]?.id ?? null
}
