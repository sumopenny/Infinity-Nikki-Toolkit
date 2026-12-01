import { itemVariant, outfitVariant } from './wardrobeVariants'
import { catalogResources, loadCatalogNames } from '../gongeo/catalogResources'
import { getCatalogImageSource } from '../gongeo/catalogImage'
import type { Language } from '../../i18n/types'
import { assignWardrobeRewardSources, wardrobeGameVersionFromSource } from './wardrobeFilters'

export type WardrobeKind = 'outfit' | 'item'
// 与上游紧凑图鉴的 styleIndex 顺序一致，不能把缺失值当作 0（甜美）。
const WARDROBE_STYLES = ['sweet', 'sexy', 'fresh', 'cool', 'elegant'] as const
export type WardrobeStyle = (typeof WARDROBE_STYLES)[number]
export const wardrobeStyleLabels: Record<WardrobeStyle, Record<Language, string>> = {
  sweet: { zh: '甜美', en: 'Sweet' },
  sexy: { zh: '性感', en: 'Sexy' },
  fresh: { zh: '清新', en: 'Fresh' },
  cool: { zh: '帅气', en: 'Cool' },
  elegant: { zh: '典雅', en: 'Elegant' }
}
export interface WardrobeEntry {
  id: string
  kind: WardrobeKind
  name: { zh: string; en: string }
  quality: number
  variant: number
  category: number
  familyRootId: string | null
  style: WardrobeStyle | null
  labels: number[]
  obtainType: number | null
  version: string | null
  sourceDetails: string[]
  image: string
  parts: string[]
}
export interface WardrobeCatalog {
  entries: WardrobeEntry[]
  byId: Map<string, WardrobeEntry>
}
type CatalogIds = number | number[]
type ItemRow = [
  ids: CatalogIds,
  quality: number,
  category: number,
  style?: number | null,
  labels?: number[] | null,
  obtainType?: number | null,
  root?: number | null
]
type OutfitRow = [
  ids: CatalogIds,
  quality: number,
  style?: number | null,
  labels?: number[] | null,
  obtainType?: number | null,
  root?: number | null
]
interface CatalogRow {
  ids: CatalogIds
  quality: number
  category: number
  style: number | null | undefined
  labels: number[] | null | undefined
  obtainType: number | null | undefined
  root: number | null | undefined
}
function catalogRows(data: unknown, kind: WardrobeKind): CatalogRow[] {
  if (kind === 'item')
    return (data as ItemRow[]).map(([ids, quality, category, style, labels, obtainType, root]) => ({
      ids,
      quality,
      category,
      style,
      labels,
      obtainType,
      root
    }))
  return (data as OutfitRow[]).map(([ids, quality, style, labels, obtainType, root]) => ({
    ids,
    quality,
    category: -1,
    style,
    labels,
    obtainType,
    root
  }))
}
const ids = (value: unknown): string[] => (Array.isArray(value) ? value : [value]).map(String)

export { itemVariant } from './wardrobeVariants'
let structure: Promise<WardrobeCatalog> | null = null
/** 编号、家族和套装部件关系不依赖名称，供统计、导入及推断共用。 */
function loadWardrobeStructure(): Promise<WardrobeCatalog> {
  structure ??= Promise.all([
    catalogResources.items(),
    catalogResources.outfits(),
    catalogResources.outfitItems()
  ])
    .then(([items, outfits, outfitParts]) => {
      const entries: WardrobeEntry[] = []
      const outfitIds = new Set((outfits as OutfitRow[]).flatMap(([value]) => ids(value)))
      const outfitMap = new Map(
        (outfitParts as unknown as [number, number[]][]).map(([id, parts]) => [
          String(id),
          ids(parts)
        ])
      )
      for (const [data, kind] of [
        [items, 'item'],
        [outfits, 'outfit']
      ] as const) {
        for (const row of catalogRows(data, kind)) {
          const family = ids(row.ids)
          for (const id of family) {
            // 上游可能将焕新单列一行；仅在原套确实存在时按套装编号归组，显式 root 优先。
            const base = kind === 'outfit' && /^\d{7}$/.test(id) ? id.slice(0, -2) : ''
            const root = String(row.root ?? (outfitIds.has(base) ? base : family[0]))
            const parts = kind === 'outfit' ? (outfitMap.get(id) ?? []) : [id]
            const variant = kind === 'outfit' ? outfitVariant(id) : itemVariant(id, root)
            const rawLabels = row.labels
            const rawObtainType = row.obtainType
            const obtainType =
              typeof rawObtainType === 'number' &&
              Number.isSafeInteger(rawObtainType) &&
              rawObtainType > 0
                ? rawObtainType
                : null
            entries.push({
              id,
              kind,
              name: { zh: id, en: id },
              quality: row.quality,
              variant,
              category: row.category,
              familyRootId: /^[1-9]\d*$/.test(root) ? root : null,
              style:
                typeof row.style === 'number' ? (WARDROBE_STYLES[Number(row.style)] ?? null) : null,
              labels: Array.isArray(rawLabels)
                ? rawLabels.filter(
                    (label): label is number =>
                      typeof label === 'number' && Number.isSafeInteger(label) && label > 0
                  )
                : [],
              obtainType,
              version: wardrobeGameVersionFromSource(obtainType),
              sourceDetails: [],
              parts,
              image: getCatalogImageSource(kind === 'outfit' ? 'outfit' : 'icon', id)
            })
          }
        }
      }
      assignWardrobeRewardSources(entries)
      return { entries, byId: new Map(entries.map((entry) => [entry.id, entry])) }
    })
    .catch((error) => {
      structure = null
      throw error
    })
  return structure
}

interface WardrobeCatalogOptions {
  /** none 用于纯编号计算；列表声明分类和语言；省略时加载完整双语图鉴。 */
  names?: 'none' | { kind: WardrobeKind; languages: readonly Language[] }
}
const namedCatalogs = new Map<string, Promise<WardrobeCatalog>>()

/** 名称只装配到独立视图，不修改共用结构，避免切换语言影响其他调用方。 */
export function loadWardrobeCatalog(
  options: WardrobeCatalogOptions = {}
): Promise<WardrobeCatalog> {
  if (options.names === 'none') return loadWardrobeStructure()
  const kinds: WardrobeKind[] = options.names ? [options.names.kind] : ['item', 'outfit']
  const languages: Language[] = options.names
    ? [...new Set(options.names.languages)].sort()
    : ['en', 'zh']
  const key = `${kinds.join(',')}:${languages.join(',')}`
  const existing = namedCatalogs.get(key)
  if (existing) return existing
  const request = (async () => {
    const [base, dictionaries] = await Promise.all([
      loadWardrobeStructure(),
      Promise.all(
        kinds.flatMap((kind) =>
          languages.map(async (language) => ({
            kind,
            language,
            names: await loadCatalogNames(kind, language)
          }))
        )
      )
    ])
    const entries = base.entries.map((entry) => ({ ...entry, name: { ...entry.name } }))
    for (const { kind, language, names } of dictionaries) {
      for (const entry of entries) {
        if (entry.kind !== kind) continue
        entry.name[language] =
          names[`${kind}.${entry.id}.name`] ||
          names[`${kind}.${entry.familyRootId}.name`] ||
          entry.id
      }
    }
    return { entries, byId: new Map(entries.map((entry) => [entry.id, entry])) }
  })()
  namedCatalogs.set(key, request)
  void request.catch(() => {
    if (namedCatalogs.get(key) === request) namedCatalogs.delete(key)
  })
  return request
}
