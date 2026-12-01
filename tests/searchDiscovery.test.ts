// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createMemoryHistory } from 'vue-router'
import { createAppRouter } from '../src/router'
import {
  APPLICATION_SCHEMA,
  PRIVATE_SEARCH_PATHS,
  PUBLIC_SEARCH_PATHS,
  SITE_ORIGIN,
  searchDiscoveryFiles
} from '../src/config/search'
import { searchDiscovery } from '../scripts/search-discovery'
import { updatePageMetadata } from '../src/utils/pageMetadata'

it('lists only existing public routes in a valid sitemap and permits private-page crawling for noindex', () => {
  const files = searchDiscoveryFiles()
  const xml = new DOMParser().parseFromString(files['sitemap.xml']!, 'application/xml')
  expect(xml.querySelector('parsererror')).toBeNull()
  const locations = [...xml.querySelectorAll('loc')].map((node) => node.textContent)
  expect(locations).toEqual(PUBLIC_SEARCH_PATHS.map((path) => SITE_ORIGIN + path))
  const router = createAppRouter(createMemoryHistory())
  for (const path of PUBLIC_SEARCH_PATHS) expect(router.resolve(path).name).not.toBe('not-found')
  for (const path of PRIVATE_SEARCH_PATHS) expect(locations).not.toContain(SITE_ORIGIN + path)
  expect(files['robots.txt']).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`)
  expect(files['robots.txt']).not.toContain('Disallow:')
})
it('injects stable application schema without personal data or false rating claims', () => {
  const hook = searchDiscovery().transformIndexHtml as () => Array<{
    tag: string
    attrs: Record<string, string>
    children: string
  }>
  const [tag] = hook()
  expect(tag!.attrs.type).toBe('application/ld+json')
  expect(JSON.parse(tag!.children)).toEqual(APPLICATION_SCHEMA)
  expect(APPLICATION_SCHEMA).not.toHaveProperty('aggregateRating')
  document.head.innerHTML = `<script type="application/ld+json">${tag!.children}</script>`
  updatePageMetadata('/outfits', 'zh', '搭配码')
  updatePageMetadata('/archive/makeup', 'en', 'Makeup')
  expect(document.querySelector('script')?.textContent).toBe(tag!.children)
})
it('removes the private noindex rule when navigating to public modules', () => {
  document.head.innerHTML = ''
  updatePageMetadata('/backup/', 'zh', '备份')
  expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
    'noindex, follow'
  )
  updatePageMetadata('/outfits', 'zh', '搭配码')
  expect(document.querySelector('meta[name="robots"]')).toBeNull()
})
it('keeps the existing Bing verification', () => {
  const html = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html')
  expect(html.querySelector('meta[name="msvalidate.01"]')?.getAttribute('content')).toBeTruthy()
})
