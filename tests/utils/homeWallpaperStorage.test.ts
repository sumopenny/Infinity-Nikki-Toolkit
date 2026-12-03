// @vitest-environment node
import 'fake-indexeddb/auto'
import { afterEach, expect, it } from 'vitest'
import { DB_NAME, closeDatabase, runStoreRequest } from '../../src/utils/file-system/database'
import {
  listCustomWallpapers,
  readCustomWallpaper,
  writeCustomWallpaper,
  removeCustomWallpaper,
  WallpaperLimitError
} from '../../src/utils/homeWallpaperStorage'
import { MAX_CUSTOM_WALLPAPERS } from '../../src/data/homeWallpaperLimits'

afterEach(async () => {
  closeDatabase()
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
})

it('preserves the legacy photo when adding and removing new photos', async () => {
  const old = new Blob(['old'])
  await runStoreRequest('local-state', 'readwrite', (store) =>
    store.put(old, 'home-wallpaper-custom')
  )
  expect((await listCustomWallpapers()).map((item) => item.id)).toEqual(['custom'])
  await writeCustomWallpaper(new Blob(['full']), {
    id: 'custom-new',
    name: 'new',
    thumbnail: new Blob(['small'])
  })
  const list = await listCustomWallpapers()
  expect(list.map((item) => item.id)).toEqual(['custom', 'custom-new'])
  expect(await list[1]!.thumbnail.text()).toBe('small')
  expect(await (await readCustomWallpaper('custom-new'))!.text()).toBe('full')
  await removeCustomWallpaper('custom-new')
  expect(await readCustomWallpaper('custom-new')).toBeUndefined()
  expect(await (await readCustomWallpaper())!.text()).toBe('old')
})

it('does not resurrect a removed legacy photo', async () => {
  await runStoreRequest('local-state', 'readwrite', (store) =>
    store.put(new Blob(['old']), 'home-wallpaper-custom')
  )
  await removeCustomWallpaper('custom')
  expect(await listCustomWallpapers()).toEqual([])
  expect(await readCustomWallpaper()).toBeUndefined()
})

it('rolls back the image write if the list cannot be stored', async () => {
  await expect(
    writeCustomWallpaper(new Blob(['image']), {
      id: 'custom-bad',
      name: 'bad',
      thumbnail: (() => {}) as unknown as Blob
    })
  ).rejects.toThrow()
  expect(await readCustomWallpaper('custom-bad')).toBeUndefined()
  expect(await listCustomWallpapers()).toEqual([])
})

it('counts the legacy photo, caps concurrent additions and frees a slot after removal', async () => {
  const blob = new Blob(['image'])
  await runStoreRequest('local-state', 'readwrite', (store) =>
    store.put(blob, 'home-wallpaper-custom')
  )
  const save = (id: string) => writeCustomWallpaper(blob, { id, name: id, thumbnail: blob })
  // 两个并发请求争用最后一个名额，事务内计数保证只有一个成功。
  for (let i = 1; i < MAX_CUSTOM_WALLPAPERS - 1; i++) await save(`custom-${i}`)
  const results = await Promise.allSettled([save('custom-a'), save('custom-b')])
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
  const rejected = results.find((result) => result.status === 'rejected') as PromiseRejectedResult
  expect(rejected.reason).toBeInstanceOf(WallpaperLimitError)
  expect(await listCustomWallpapers()).toHaveLength(MAX_CUSTOM_WALLPAPERS)
  const missingId = results[0]!.status === 'rejected' ? 'custom-a' : 'custom-b'
  expect(await readCustomWallpaper(missingId)).toBeUndefined()
  await removeCustomWallpaper('custom')
  await save(missingId)
  expect(await listCustomWallpapers()).toHaveLength(MAX_CUSTOM_WALLPAPERS)
})
