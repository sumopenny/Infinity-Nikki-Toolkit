// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { isPrivateSearchPath } from '../src/config/search'
import { createMemoryHistory } from 'vue-router'
import { createAppRouter, viewPaths } from '../src/router'
import {
  HOME_TITLE,
  HOME_DESCRIPTION,
  SITE_ORIGIN,
  updatePageMetadata
} from '../src/utils/pageMetadata'

beforeEach(() => {
  document.head.innerHTML = '<meta name="robots" content="index, follow">'
  document.body.innerHTML = '<main><h1>原页面标题</h1></main>'
})
it.each([...Object.values(viewPaths), '/album/favorites'])(
  'updates existing route metadata without changing body or indexing at %s',
  (path) => {
    const body = document.body.innerHTML
    updatePageMetadata(path, 'zh', '原模块标题')
    expect(document.title).toBe('原模块标题')
    expect(Boolean(document.querySelector('meta[name="keywords"]'))).toBe(
      !isPrivateSearchPath(path)
    )
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBeTruthy()
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      SITE_ORIGIN + path
    )
    expect(document.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe(
      '原模块标题'
    )
    expect(document.querySelector('meta[name="twitter:title"]')?.getAttribute('content')).toBe(
      '原模块标题'
    )
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      isPrivateSearchPath(path) ? 'noindex, follow' : undefined
    )
    expect(document.querySelector('script[type="application/ld+json"]')).toBeNull()
    expect(document.body.innerHTML).toBe(body)
  }
)
it('updates language and canonical after navigation without duplicate tags', () => {
  updatePageMetadata('/outfits', 'zh', '搭配码')
  const chinese = document.querySelector('meta[name="description"]')?.getAttribute('content')
  expect(document.querySelector('meta[name="keywords"]')?.getAttribute('content')).toContain(
    '搭配码'
  )
  updatePageMetadata('/outfits/', 'en', 'Outfits')
  expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).not.toBe(
    chinese
  )
  expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
    SITE_ORIGIN + '/outfits'
  )
  updatePageMetadata('/camera', 'en', 'Camera settings')
  expect(document.querySelector('meta[name="keywords"]')?.getAttribute('content')).toContain(
    'camera settings'
  )
  expect(document.querySelectorAll('meta[name="keywords"]')).toHaveLength(1)
  expect(document.querySelectorAll('meta[name="description"]')).toHaveLength(1)
  expect(document.querySelectorAll('meta[property="og:title"]')).toHaveLength(1)
  expect(document.querySelectorAll('link[rel="canonical"]')).toHaveLength(1)
  expect(document.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(
    SITE_ORIGIN + '/camera'
  )
})
it('removes stale canonical and description on unknown routes and restores known metadata', () => {
  updatePageMetadata('/outfits', 'zh', '搭配码')
  updatePageMetadata('/unknown', 'zh', '找不到页面')
  expect(document.querySelector('link[rel="canonical"]')).toBeNull()
  expect(document.querySelector('meta[property="og:url"]')).toBeNull()
  expect(document.querySelector('meta[name="description"]')).toBeNull()
  expect(document.querySelector('meta[name="keywords"]')).toBeNull()
  updatePageMetadata('/', 'zh', HOME_TITLE)
  expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
    SITE_ORIGIN + '/'
  )
})
it('provides default metadata without changing the HTML body', () => {
  const html = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html')
  expect(html.title).toBe(HOME_TITLE)
  updatePageMetadata('/', 'zh', HOME_TITLE)
  expect(html.querySelector('meta[name="keywords"]')?.getAttribute('content')).toBe(
    document.querySelector('meta[name="keywords"]')?.getAttribute('content')
  )
  expect(html.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
    HOME_DESCRIPTION
  )
  expect(html.querySelector('#app')?.innerHTML).toBe('')
  expect(html.querySelector('h1')).toBeNull()
  expect(html.querySelector('meta[name="robots"]')).toBeNull()
})
it('only describes existing routes', () => {
  const router = createAppRouter(createMemoryHistory())
  for (const path of [...Object.values(viewPaths), '/album/favorites']) {
    expect(router.resolve(path).name).not.toBe('not-found')
  }
})
