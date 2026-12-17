import type { Language } from '../i18n/types'

import { SITE_ORIGIN, isPrivateSearchPath } from '../config/search'
export { SITE_ORIGIN } from '../config/search'
export const HOME_TITLE = '无限暖暖工具集｜相册、搭配码与共鸣衣橱 - 暖立方'
export const HOME_DESCRIPTION =
  '在浏览器中管理无限暖暖相册、搭配码、家园方案与相机参数，查看共鸣记录、个人衣橱、妆容图鉴和满进动画，支持数据备份与可选云同步。'

// 只描述现有功能入口；不创建页面或改变路由与收录策略。
const descriptions: Record<string, Record<Language, string>> = {
  '/': {
    zh: HOME_DESCRIPTION,
    en: 'Manage Infinity Nikki photos, outfit codes, home schemes and camera settings. Explore resonance records, wardrobe, makeup and evolution animations, with backups and optional cloud sync.'
  },
  '/outfits': {
    zh: '保存搭配图片与搭配码，支持复制、解析、备注、标签筛选及 ZIP 导入导出。电脑端可在授权游戏目录后读取搭配数据。',
    en: 'Save outfit images and codes, parse and copy codes, organize tags and notes, and import or export ZIP backups. Authorized desktop users can read game outfit data.'
  },
  '/home': {
    zh: '解析并收藏无限暖暖家园码与组合码，管理名称、封面、备注和标签，支持复制及 ZIP 导入导出。',
    en: 'Parse and organize Infinity Nikki home and combination codes with covers, notes, tags and ZIP backups.'
  },
  '/camera': {
    zh: '解析与收藏无限暖暖相机参数码，从照片解析结果收藏参数，管理封面和标签，并复制参数码到游戏中使用。',
    en: 'Parse and save Infinity Nikki camera settings, collect settings from photo analysis, organize covers and tags, and copy codes into the game.'
  },
  '/album': {
    zh: '在支持目录授权的电脑浏览器中管理无限暖暖游戏相册，浏览与收藏照片、解析照片参数并管理最近删除。',
    en: 'Manage Infinity Nikki game photos in a supported desktop browser with directory permission. Browse favorites, inspect photo settings and manage recently deleted photos.'
  },
  '/album/favorites': {
    zh: '浏览与管理当前浏览器中收藏的无限暖暖游戏照片。',
    en: 'Browse and manage your favorite Infinity Nikki game photos in this browser.'
  },
  '/album/trash': {
    zh: '查看与管理无限暖暖游戏相册中最近删除的照片。',
    en: 'View and manage recently deleted Infinity Nikki album photos.'
  },
  '/archive/resonance': {
    zh: '导入并统计无限暖暖共鸣记录，查看套装收集进度和第一套、第二套记录，支持筛选、导出与可选云同步。',
    en: 'Import Infinity Nikki resonance records, review collection progress and first or second outfit sets, filter records, export data and optionally sync to the cloud.'
  },
  '/archive/wardrobe': {
    zh: '浏览无限暖暖套装与部件，按名称、ID、星级、版本和拥有状态筛选，查看进化形态，支持衣橱数据导入与可选云同步。',
    en: 'Browse Infinity Nikki outfits and pieces, filter by name, ID, rarity, version and ownership, and explore evolution forms. Import wardrobe data and optionally sync to the cloud.'
  },
  '/archive/makeup': {
    zh: '查询无限暖暖全妆与妆容部件，按版本、获取来源与星级筛选，查看组成部件、进化形态及关联套装。',
    en: 'Explore Infinity Nikki makeup and components, filter by version, source and rarity, and view evolution forms and related outfits.'
  },
  '/archive/animations': {
    zh: '浏览无限暖暖满进动画与套装演示，视频播放与可用性取决于来源平台。',
    en: 'Browse Infinity Nikki outfit evolution animations and demonstrations. Playback and availability depend on the source platform.'
  },
  '/backup': {
    zh: '导入导出暖立方个人工具数据，进行备份与迁移。',
    en: 'Import and export your personal NikkiCube tool data for backup and migration.'
  }
}

const keywords: Record<string, Record<Language, string>> = {
  '/': {
    zh: '暖立方, 无限暖暖, 无限暖暖工具集, 游戏相册, 搭配码, 家园方案, 相机参数, 共鸣记录, 个人衣橱, 妆容图鉴, 满进动画',
    en: 'NikkiCube, Infinity Nikki, Infinity Nikki tools, photo album, outfit codes, home schemes, camera settings, resonance records, wardrobe, makeup catalog, outfit evolution animations'
  },
  '/album': {
    zh: '暖立方, 无限暖暖, 游戏相册, 照片管理, 拍照参数, 喵星图',
    en: 'NikkiCube, Infinity Nikki, photo album, photo manager, photo settings, MeowStar'
  },
  '/outfits': {
    zh: '暖立方, 无限暖暖, 搭配码, 搭配收藏, 搭配码解析',
    en: 'NikkiCube, Infinity Nikki, outfit codes, outfit collection, outfit code parser'
  },
  '/home': {
    zh: '暖立方, 无限暖暖, 家园码, 组合码, 家园方案',
    en: 'NikkiCube, Infinity Nikki, home codes, combination codes, home schemes'
  },
  '/camera': {
    zh: '暖立方, 无限暖暖, 相机参数, 参数码, 拍照参数解析',
    en: 'NikkiCube, Infinity Nikki, camera settings, camera presets, photo settings parser'
  },
  '/archive/resonance': {
    zh: '暖立方, 无限暖暖, 共鸣记录, 抽卡记录, 套装收集',
    en: 'NikkiCube, Infinity Nikki, resonance records, pull history, outfit collection'
  },
  '/archive/wardrobe': {
    zh: '暖立方, 无限暖暖, 个人衣橱, 服装图鉴, 套装收集, 进化形态',
    en: 'NikkiCube, Infinity Nikki, wardrobe, clothing catalog, outfit collection, outfit evolution'
  },
  '/archive/makeup': {
    zh: '暖立方, 无限暖暖, 妆容图鉴, 全妆, 妆容部件',
    en: 'NikkiCube, Infinity Nikki, makeup catalog, full makeup, makeup components'
  },
  '/archive/animations': {
    zh: '暖立方, 无限暖暖, 满进动画, 套装动画, 套装演示',
    en: 'NikkiCube, Infinity Nikki, outfit evolution animations, outfit animations, outfit showcase'
  }
}

/** 沿用页面已有标题，仅同步 head；未知路径不声明规范地址。 */
export function updatePageMetadata(path: string, language: Language, title: string): void {
  const normalizedPath = path.replace(/\/+$/, '') || '/'
  const description = descriptions[normalizedPath]?.[language] ?? ''
  const canonicalUrl = descriptions[normalizedPath] ? SITE_ORIGIN + normalizedPath : ''
  document.title = title
  const meta = (key: string, value: string, property = false) => {
    const attribute = property ? 'property' : 'name'
    let node = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
    if (!value) {
      node?.remove()
      return
    }
    if (!node) {
      node = document.createElement('meta')
      node.setAttribute(attribute, key)
      document.head.append(node)
    }
    node.content = value
  }
  meta('description', description)
  meta('keywords', keywords[normalizedPath]?.[language] ?? '')
  meta('robots', isPrivateSearchPath(normalizedPath) ? 'noindex, follow' : '')
  for (const prefix of ['og', 'twitter']) {
    for (const [key, value] of Object.entries({
      title,
      description,
      image: SITE_ORIGIN + '/pwa-512.png?v=2'
    })) {
      meta(`${prefix}:${key}`, value, prefix === 'og')
    }
  }
  meta('og:type', 'website', true)
  meta('og:site_name', '暖立方 · NikkiCube', true)
  meta('og:url', canonicalUrl, true)
  meta('twitter:card', 'summary_large_image')
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!canonicalUrl) {
    canonical?.remove()
    return
  }
  if (!canonical) {
    canonical = document.createElement('link')
    canonical.rel = 'canonical'
    document.head.append(canonical)
  }
  canonical.href = canonicalUrl
}
