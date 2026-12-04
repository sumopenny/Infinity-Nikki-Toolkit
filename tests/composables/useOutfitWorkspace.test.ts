import { computed, effectScope, nextTick, ref } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import { messages } from '../../src/i18n'
import { useOutfitWorkspace } from '../../src/composables/useOutfitWorkspace'
import { readOutfitCollection, readOutfitCount } from '../../src/utils/outfit/outfitStorage'
import type { OutfitItem } from '../../src/utils/outfit/outfitTypes'
import type { AlbumView } from '../../src/components/AlbumViewSwitcher.vue'

vi.mock('../../src/utils/outfit/outfitStorage', async (original) => ({
  ...(await original<typeof import('../../src/utils/outfit/outfitStorage')>()),
  readOutfitCollection: vi.fn(),
  readOutfitCount: vi.fn()
}))
const scopes: ReturnType<typeof effectScope>[] = []
afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop())
  vi.resetAllMocks()
})
function createWorkspace() {
  const scope = effectScope()
  scopes.push(scope)
  const activeView = ref<AlbumView>('landing')
  const workspace = scope.run(() =>
    useOutfitWorkspace({
      activeView,
      searchQuery: ref(''),
      language: ref('zh'),
      locale: computed(() => messages.zh),
      activeOperation: ref(null),
      isAnyFileOperationBusy: computed(() => false),
      currentPreview: ref(null),
      publishStatus: vi.fn(),
      createErrorStatus: (_error, fallback) => fallback,
      ensureSharedOutfitSource: async () => null,
      openConfirmDialog: vi.fn(async () => false),
      onImportPicked: vi.fn()
    })
  )!
  return { workspace, activeView, scope }
}
function item(id: string, tag = '') {
  return {
    id,
    code: id,
    name: id,
    note: '',
    tags: tag ? [tag] : [],
    url: null,
    timestamp: 1,
    fileSizeText: '--'
  } as OutfitItem
}

it('reads only the home summary, then derives the count from the loaded collection', async () => {
  vi.mocked(readOutfitCount).mockResolvedValue(2)
  vi.mocked(readOutfitCollection).mockResolvedValue({
    outfits: [item('a'), item('b')],
    tags: [],
    unreadableCount: 0
  })
  const { workspace, activeView } = createWorkspace()
  expect(workspace.outfitCount.value).toBeNull()
  await workspace.refreshOutfitCollection()
  expect(readOutfitCollection).not.toHaveBeenCalled()
  expect(workspace.outfits.value).toEqual([])
  expect(workspace.outfitCount.value).toBe(2)
  activeView.value = 'outfits'
  await workspace.refreshOutfitCollection()
  expect(readOutfitCollection).toHaveBeenCalledOnce()
  workspace.applyOutfitLibraryResult({
    outfits: [item('b')],
    tags: [],
    importedSharedCount: 0,
    failedCount: 0
  })
  expect(workspace.outfitCount.value).toBe(1)
})

it('ignores an old home summary that arrives after the collection is loaded', async () => {
  let finish!: (count: number) => void
  vi.mocked(readOutfitCount).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  vi.mocked(readOutfitCollection).mockResolvedValue({
    outfits: [item('new')],
    tags: [],
    unreadableCount: 0
  })
  const { workspace, activeView } = createWorkspace()
  const old = workspace.refreshOutfitSummary()
  activeView.value = 'outfits'
  await workspace.refreshOutfitCollection()
  finish(99)
  await old
  expect(workspace.outfitCount.value).toBe(1)
})

it('owns filtering and selection, and resets a removed tag without app coordination', async () => {
  const { workspace } = createWorkspace()
  workspace.applyOutfitLibraryResult({
    outfits: [item('a', 'tag'), item('b')],
    tags: ['tag'],
    importedSharedCount: 0,
    failedCount: 0
  })
  workspace.toggleAllOutfits()
  expect(workspace.selectedOutfitCount.value).toBe(2)
  workspace.changeOutfitFilter('tag:tag')
  expect(workspace.visibleOutfits.value.map((record) => record.id)).toEqual(['a'])
  expect(workspace.selectedOutfitIds.value.size).toBe(0)
  workspace.toggleOutfit('a')
  workspace.applyOutfitLibraryResult({
    outfits: [item('b')],
    tags: [],
    importedSharedCount: 0,
    failedCount: 0
  })
  await nextTick()
  expect(workspace.activeOutfitFilter.value).toBe('all')
  expect(workspace.selectedOutfitCount.value).toBe(0)
})

it('does not adopt a collection that finishes after its scope is disposed', async () => {
  let finish!: (value: Awaited<ReturnType<typeof readOutfitCollection>>) => void
  vi.mocked(readOutfitCollection).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const { workspace, scope } = createWorkspace()
  const loading = workspace.reloadOutfitCollection()
  scope.stop()
  finish({ outfits: [item('late')], tags: [], unreadableCount: 0 })
  await loading
  expect(workspace.outfits.value).toEqual([])
})

it('does not overwrite an imported collection with an earlier read', async () => {
  let finish!: (value: Awaited<ReturnType<typeof readOutfitCollection>>) => void
  vi.mocked(readOutfitCollection).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const { workspace } = createWorkspace()
  const loading = workspace.reloadOutfitCollection()
  workspace.applyOutfitLibraryResult({
    outfits: [item('imported')],
    tags: [],
    importedSharedCount: 0,
    failedCount: 0
  })
  finish({ outfits: [item('old')], tags: [], unreadableCount: 0 })
  await loading
  expect(workspace.outfits.value.map((record) => record.id)).toEqual(['imported'])
})
