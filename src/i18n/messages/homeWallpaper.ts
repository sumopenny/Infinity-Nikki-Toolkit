import { MAX_CUSTOM_WALLPAPERS } from '../../data/homeWallpaperLimits'

/** 主页壁纸的处理提示，由顶部通知与壁纸设置共用。 */
export const homeWallpaperMessages = {
  zh: {
    working: '正在处理壁纸…',
    count: (count: number) => `自定义照片 ${count} / ${MAX_CUSTOM_WALLPAPERS}`,
    limit: `最多保存 ${MAX_CUSTOM_WALLPAPERS} 张自定义壁纸，移除后可继续添加。`
  },
  en: {
    working: 'Processing wallpaper…',
    count: (count: number) => `Custom photos ${count} / ${MAX_CUSTOM_WALLPAPERS}`,
    limit: `You can save up to ${MAX_CUSTOM_WALLPAPERS} custom wallpapers. Remove a photo to add more.`
  }
} as const
