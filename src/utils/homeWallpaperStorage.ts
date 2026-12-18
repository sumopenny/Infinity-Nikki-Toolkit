import { runStoreRequest, type DatabaseStore } from './file-system/database'
import { MAX_CUSTOM_WALLPAPERS } from '../data/homeWallpaperLimits'

export class WallpaperLimitError extends Error {
  constructor() {
    super('Custom wallpaper limit reached')
    this.name = 'WallpaperLimitError'
  }
}

const store = 'local-state'
const key = 'home-wallpaper-custom'
const indexKey = 'home-wallpaper-list'
const mobileCoverKey = 'mobile-home-cover'
export type CustomWallpaper = { id: string; name: string; thumbnail: Blob }
const imageKey = (id: string) => (id === 'custom' ? key : `home-wallpaper-image:${id}`)

export function readMobileCover(): Promise<Blob | undefined> {
  return runStoreRequest(store, 'readonly', (items) => items.get(mobileCoverKey))
}

export function writeMobileCover(blob?: Blob): Promise<void> {
  return runStoreRequest(store, 'readwrite', async (items) => {
    if (blob) await items.put(blob, mobileCoverKey)
    else await items.delete(mobileCoverKey)
  })
}

// 独立外观设置，不参与业务备份或解析缓存清理；完整站点重置会清除。
export function readCustomWallpaper(id = 'custom'): Promise<Blob | undefined> {
  return runStoreRequest(store, 'readonly', (items) => items.get(imageKey(id)))
}

/** 旧单张壁纸原位保留；列表仅保存缩略图，展示原图按需读取。 */
export async function listCustomWallpapers(): Promise<CustomWallpaper[]> {
  return runStoreRequest(store, 'readonly', readList)
}

async function readList(items: Pick<DatabaseStore<'readonly'>, 'get'>): Promise<CustomWallpaper[]> {
  const list = (await items.get(indexKey)) as CustomWallpaper[] | undefined
  if (list) return list
  const legacy = (await items.get(key)) as Blob | undefined
  return legacy ? [{ id: 'custom', name: '', thumbnail: legacy }] : []
}

/** 图片与列表在同一事务提交，配额不足不会留下半条记录。 */
export async function writeCustomWallpaper(
  blob: Blob,
  entry: CustomWallpaper
): Promise<CustomWallpaper[]> {
  return runStoreRequest(store, 'readwrite', async (items) => {
    const list = await readList(items)
    if (list.length >= MAX_CUSTOM_WALLPAPERS && !list.some((item) => item.id === entry.id)) {
      throw new WallpaperLimitError()
    }
    await items.put(blob, imageKey(entry.id))
    const next = [...list.filter((item) => item.id !== entry.id), entry]
    await items.put(next, indexKey)
    return next
  })
}

export async function removeCustomWallpaper(id: string): Promise<CustomWallpaper[]> {
  return runStoreRequest(store, 'readwrite', async (items) => {
    const list = await readList(items)
    await items.delete(imageKey(id))
    const next = list.filter((item) => item.id !== id)
    await items.put(next, indexKey)
    return next
  })
}
