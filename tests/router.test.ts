import { describe, expect, it } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import { createAppRouter, viewPaths } from '../src/router'

describe('module routes', () => {
  it.each(Object.entries(viewPaths))('opens %s directly', async (view, path) => {
    const router = createAppRouter(createMemoryHistory())
    await router.push(path)
    expect(router.currentRoute.value.meta.view).toBe(view)
  })
  it('keeps photo favorites separate from camera favorites and restores history', async () => {
    const router = createAppRouter(createMemoryHistory())
    await router.push('/camera')
    await router.push('/album/favorites')
    expect(router.currentRoute.value.meta).toMatchObject({ view: 'all', photoFavorites: true })
    const back = new Promise<void>((resolve) => {
      const stop = router.afterEach(() => {
        stop()
        resolve()
      })
    })
    router.back()
    await back
    expect(router.currentRoute.value.meta.view).toBe('favorites')
    expect(router.currentRoute.value.meta.photoFavorites).toBeUndefined()
  })
  it('redirects the archive group and identifies unknown paths', async () => {
    const router = createAppRouter(createMemoryHistory())
    await router.push('/archive')
    expect(router.currentRoute.value.path).toBe('/archive/resonance')
    await router.push('/missing')
    expect(router.currentRoute.value.name).toBe('not-found')
  })
})
