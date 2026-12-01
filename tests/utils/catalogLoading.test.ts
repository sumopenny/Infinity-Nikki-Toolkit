import { afterEach, expect, it, vi } from 'vitest'
import type { ResonanceRecord } from '../../src/utils/resonance/resonanceTypes'

afterEach(() => {
  vi.restoreAllMocks()
  vi.resetModules()
})

it('shares raw resource requests and keeps languages independently accessible', async () => {
  const { catalogResources, loadCatalogNames } =
    await import('../../src/utils/gongeo/catalogResources')
  const first = catalogResources.outfitItems()
  expect(catalogResources.outfitItems()).toBe(first)
  const parts = await first
  expect(parts.length).toBeGreaterThan(0)
  const [zh, en] = await Promise.all([
    loadCatalogNames('item', 'zh'),
    loadCatalogNames('item', 'en')
  ])
  expect(zh['item.1020100347.name']).toBeTruthy()
  expect(en['item.1020100347.name']).toBeTruthy()
  expect(zh['item.1020100347.name']).not.toBe(en['item.1020100347.name'])
})

it('retries a failed resonance catalog build and deduplicates concurrent construction', async () => {
  const { catalogResources } = await import('../../src/utils/gongeo/catalogResources')
  const original = catalogResources.outfits
  const load = vi
    .spyOn(catalogResources, 'outfits')
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementation(original)
  const { loadResonanceCatalog } = await import('../../src/utils/resonance/resonanceCatalog')
  const failed = loadResonanceCatalog()
  expect(loadResonanceCatalog()).toBe(failed)
  await expect(failed).rejects.toThrow('offline')
  const next = loadResonanceCatalog()
  expect(loadResonanceCatalog()).toBe(next)
  expect((await next).loadResonanceBanners().length).toBeGreaterThan(0)
  expect(load).toHaveBeenCalledTimes(2)
})

it('uses the first base outfit for variant names and images while retaining unmatched IDs', async () => {
  const resources = await import('../../src/utils/gongeo/catalogResources')
  const banners = await import('../../src/utils/resonance/resonanceBanners')
  const images = await import('../../src/utils/gongeo/catalogImage')
  vi.spyOn(resources.catalogResources, 'outfits').mockResolvedValue([
    [[10001, 1000104], 5],
    [[10002, 1000104], 5]
  ])
  vi.spyOn(resources.catalogResources, 'outfitItems').mockResolvedValue([
    [1000104, [1020100001]],
    [99999, [1020100002]]
  ])
  vi.spyOn(resources, 'loadCatalogNames').mockImplementation(
    async (kind, language): Promise<Record<string, string>> =>
      kind === 'outfit'
        ? {
            'outfit.10001.name': language === 'zh' ? '原始套装' : 'Base outfit',
            'outfit.10002.name': 'Later duplicate',
            'outfit.1000104.name': 'Variant name'
          }
        : {}
  )
  vi.spyOn(images, 'getCatalogRecordImage').mockImplementation((kind, id) => `${kind}/${id}`)
  vi.spyOn(banners, 'getBannerMeta').mockReturnValue({
    bannerId: 'test',
    bannerType: 1,
    name: { zh: '卡池', en: 'Banner' },
    startAt: '',
    endAt: '',
    outfit5StarIds: ['1000104', '99999'],
    outfit4StarIds: [],
    version: ''
  })
  const { loadResonanceCatalog } = await import('../../src/utils/resonance/resonanceCatalog')
  const catalog = await loadResonanceCatalog()
  const pulls = catalog.normalizeBannerPulls('test', [
    { itemId: '1020100001', pullsToObtain: 1 },
    { itemId: '1020100002', pullsToObtain: 2 }
  ])
  const records = catalog.buildResonanceRecords('test', pulls)
  expect(records[0]).toMatchObject({
    outfitId: '1000104',
    outfitName: { zh: '原始套装', en: 'Base outfit' },
    outfitImageUrl: 'outfit/10001'
  })
  expect(records[1]).toMatchObject({
    outfitId: '99999',
    outfitName: { zh: '99999', en: '99999' },
    outfitImageUrl: 'outfit/99999'
  })
})

it('round trips a standard resonance backup without importing its full catalog', async () => {
  const catalogImport = vi.fn(() => {
    throw new Error('Catalog must remain unloaded')
  })
  vi.doMock('../../src/utils/resonance/resonanceCatalog', catalogImport)
  try {
    const { createResonanceExport, parseResonanceFile } =
      await import('../../src/utils/resonance/resonanceFile')
    const records: ResonanceRecord[] = [
      {
        id: '77:10347',
        bannerId: '77',
        bannerName: { zh: '卡池', en: 'Banner' },
        bannerStartAt: '',
        outfitId: '10347',
        outfitName: { zh: '套装', en: 'Outfit' },
        rarity: 5 as const,
        outfitImageUrl: '',
        sets: [
          { setNumber: 1 as const, totalPulls: 0, parts: [] },
          { setNumber: 2 as const, totalPulls: 0, parts: [] }
        ]
      }
    ]
    expect((await parseResonanceFile(createResonanceExport(records))).records).toEqual(records)
    expect(catalogImport).not.toHaveBeenCalled()
  } finally {
    vi.doUnmock('../../src/utils/resonance/resonanceCatalog')
  }
})

it('loads structure without names and assembles isolated language views on demand', async () => {
  const resources = await import('../../src/utils/gongeo/catalogResources')
  const names = vi.spyOn(resources, 'loadCatalogNames')
  const parts = vi.spyOn(resources.catalogResources, 'outfitItems')
  const { loadWardrobeCatalog } = await import('../../src/utils/wardrobe/wardrobeCatalog')
  const structure = await loadWardrobeCatalog({ names: 'none' })
  expect(names).not.toHaveBeenCalled()
  const outfit = structure.byId.get('10347')!
  expect(outfit.parts.length).toBeGreaterThan(0)
  expect(outfit.name).toEqual({ zh: outfit.id, en: outfit.id })
  const request = loadWardrobeCatalog({ names: { kind: 'outfit', languages: ['zh'] } })
  expect(loadWardrobeCatalog({ names: { kind: 'outfit', languages: ['zh'] } })).toBe(request)
  const zh = await request
  expect(names.mock.calls).toEqual([['outfit', 'zh']])
  expect(zh.byId.get(outfit.id)!.name.zh).not.toBe(outfit.id)
  expect(zh.byId.get(outfit.id)!.name.en).toBe(outfit.id)
  const bilingual = await loadWardrobeCatalog({
    names: { kind: 'outfit', languages: ['zh', 'en'] }
  })
  expect(bilingual.byId.get(outfit.id)!.name.en).not.toBe(outfit.id)
  expect(zh.byId.get(outfit.id)!.name.en).toBe(outfit.id)
  const full = await loadWardrobeCatalog()
  expect(full.entries.map((e) => [e.id, e.parts, e.familyRootId])).toEqual(
    structure.entries.map((e) => [e.id, e.parts, e.familyRootId])
  )
  expect(parts).toHaveBeenCalledTimes(1)
})

it('retries a failed name view without rebuilding structure', async () => {
  const resources = await import('../../src/utils/gongeo/catalogResources')
  const original = resources.loadCatalogNames
  const names = vi
    .spyOn(resources, 'loadCatalogNames')
    .mockRejectedValueOnce(new Error('offline'))
    .mockImplementation(original)
  const items = vi.spyOn(resources.catalogResources, 'items')
  const { loadWardrobeCatalog } = await import('../../src/utils/wardrobe/wardrobeCatalog')
  const options = { names: { kind: 'item' as const, languages: ['zh' as const] } }
  await expect(loadWardrobeCatalog(options)).rejects.toThrow('offline')
  expect((await loadWardrobeCatalog(options)).entries.length).toBeGreaterThan(0)
  expect(names).toHaveBeenCalledTimes(2)
  expect(items).toHaveBeenCalledTimes(1)
})
