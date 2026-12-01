export const SITE_ORIGIN = 'https://nikkicube.pages.dev'

// 只描述现有路由的收录用途，不注册或重定向路由。
export const PUBLIC_SEARCH_PATHS = [
  '/',
  '/album',
  '/outfits',
  '/home',
  '/camera',
  '/archive/resonance',
  '/archive/wardrobe',
  '/archive/makeup',
  '/archive/animations'
] as const
export const PRIVATE_SEARCH_PATHS = ['/backup', '/album/favorites', '/album/trash'] as const

export function isPrivateSearchPath(path: string): boolean {
  const normalized = path.replace(/\/+$/, '') || '/'
  return PRIVATE_SEARCH_PATHS.some((candidate) => candidate === normalized)
}

export const APPLICATION_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: '暖立方',
  url: SITE_ORIGIN,
  applicationCategory: 'UtilitiesApplication',
  operatingSystem: 'Web browser'
} as const

export function searchDiscoveryFiles(): Record<string, string> {
  return {
    'robots.txt': `User-agent: *\nAllow: /\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`,
    'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${PUBLIC_SEARCH_PATHS.map((path) => `<url><loc>${SITE_ORIGIN}${path}</loc></url>`).join('')}</urlset>\n`
  }
}
