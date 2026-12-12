import { build } from 'vite'
import type { OutputChunk } from 'rollup'
import { expect, it } from 'vitest'

it('keeps business pages and catalog image maps outside the initial production graph', async () => {
  const result = await build({ logLevel: 'silent', build: { write: false } })
  if (Array.isArray(result) || !('output' in result))
    throw new Error('Expected a single app bundle')
  const chunks = new Map(
    result.output
      .filter((item): item is OutputChunk => item.type === 'chunk')
      .map((chunk) => [chunk.fileName, chunk])
  )
  const entry = [...chunks.values()].find((chunk) => chunk.isEntry)!
  expect(entry).toBeDefined()
  // The production entry script must load from the current origin.
  const html = result.output.find((item) => item.type === 'asset' && item.fileName === 'index.html')
  expect(html && html.type === 'asset' && String(html.source)).toMatch(
    /src="\/assets\/index-[^"]+\.js"/
  )
  expect(
    result.output.some((item) => item.type === 'asset' && item.fileName.endsWith('.json'))
  ).toBe(true)
  const initial = new Set<OutputChunk>()
  function visit(chunk: OutputChunk) {
    if (initial.has(chunk)) return
    initial.add(chunk)
    chunk.imports.forEach((name) => {
      const imported = chunks.get(name)
      if (imported) visit(imported)
    })
  }
  visit(entry)
  const modules = [...initial]
    .flatMap((chunk) => Object.keys(chunk.modules))
    .map((id) => id.replaceAll('\\', '/'))
  for (const component of [
    'ArchiveCloudDialog',
    'UpdateLogDialog',
    'HelpAboutDialog',
    'OutfitGuideDialog',
    'ParseToolsDialog',
    'FortuneTimeDialog',
    'CameraImportConflictDialog',
    'WardrobeRestoreRegionDialog'
  ]) {
    expect(
      modules.some((id) => id.includes(`/components/${component}.vue`)),
      component
    ).toBe(true)
  }
  for (const component of [
    'OutfitEditor',
    'OutfitParseDialog',
    'HomeSchemeWorkspace',
    'ResonanceRecords',
    'PersonalWardrobe',
    'ResonanceSidebar',
    'PhotoParamsDialog',
    'ShareImageDialog',
    'CameraFavorites',
    'MakeupCatalog',
    'DesktopHome',
    'OutfitSummaryDialog',
    'OutfitSummaryTrendChart'
  ]) {
    expect(
      modules.some((id) => id.includes(`/components/${component}.vue`)),
      component
    ).toBe(false)
  }
  expect(modules.some((id) => id.includes('/node_modules/echarts/'))).toBe(false)
  const catalogPrefix = '/data/gongeo/'
  const initialCatalogFiles = modules
    .filter((id) => id.includes(catalogPrefix) && !id.endsWith('?url'))
    .map((id) => id.split(catalogPrefix)[1])
  expect(initialCatalogFiles).toEqual([])
  expect(modules.some((id) => /\/data\/wardrobe\/.*Map\.json$/.test(id))).toBe(false)

  // 检查每个页面完整的静态依赖闭包，不能仅把别的页面藏进共享 chunk。
  const pages = [
    'DesktopHome',
    'HomeSchemeWorkspace',
    'CameraFavorites',
    'PersonalWardrobe',
    'ResonanceRecords',
    'ResonanceSidebar',
    'MakeupCatalog'
  ]
  for (const page of pages) {
    const chunk = [...chunks.values()].find((chunk) =>
      Object.keys(chunk.modules).some((id) =>
        id.replaceAll('\\', '/').includes(`/components/${page}.vue`)
      )
    )!
    expect(chunk, page).toBeDefined()
    initial.clear()
    visit(chunk)
    const dependencies = [...initial]
      .flatMap((chunk) => Object.keys(chunk.modules))
      .map((id) => id.replaceAll('\\', '/'))
    if (page === 'ResonanceRecords' || page === 'ResonanceSidebar') {
      expect(
        dependencies.filter((id) =>
          /\/data\/wardrobe\/.*Map\.json$|\/(WardrobeFormPopover|DataImportWindow)\.vue/.test(id)
        ),
        page
      ).toEqual([])
    }
    for (const other of pages.filter((name) => name !== page)) {
      expect(
        dependencies.some((id) => id.includes(`/components/${other}.vue`)),
        `${page} must not preload ${other}`
      ).toBe(false)
    }
  }
  expect(modules.some((id) => id.endsWith('/lookbookWasmClient.ts'))).toBe(true)
  expect(modules.some((id) => id.endsWith('/homeSchemeMigration.ts'))).toBe(false)
}, 60000)
