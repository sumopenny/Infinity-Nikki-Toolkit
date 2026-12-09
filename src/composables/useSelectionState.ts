// 选择状态管理：处理照片、搭配和回收站项目的选择、全选及收藏联动。
import { computed, ref, watch, type Ref } from 'vue'
import type { PhotoItem, AlbumDeletedPhoto as RecentlyDeletedPhoto } from '../utils/photoGrouping'

function toggleId(ids: Set<string>, id: string) {
  const next = new Set(ids)
  next.has(id) ? next.delete(id) : next.add(id)
  return next
}
// 仅切换当前可见范围，保留筛选范围之外的选择。
function toggleVisible(ids: Set<string>, items: { id: string }[], selected: boolean) {
  const next = new Set(ids)
  for (const item of items) selected ? next.delete(item.id) : next.add(item.id)
  return next
}

export function useSelectionState(options: {
  recentlyDeleted: Ref<RecentlyDeletedPhoto[]>
  visiblePhotos: Ref<PhotoItem[]>
  dateGroups: Ref<Array<{ dateKey: string; photos: PhotoItem[] }>>
  favoriteIds: Ref<Set<string>>
  selectedIds: Ref<Set<string>>
  trashSelectedIds: Ref<Set<string>>
}) {
  const { visiblePhotos, dateGroups, favoriteIds, selectedIds, trashSelectedIds, recentlyDeleted } =
    options
  const album = useItemSelection(visiblePhotos, selectedIds)
  const trash = useItemSelection(recentlyDeleted, trashSelectedIds)
  const scopedSelectedPhotos = computed(() =>
    visiblePhotos.value.filter((photo) => selectedIds.value.has(photo.id))
  )
  const allSelectedFavorited = computed(
    () =>
      scopedSelectedPhotos.value.length > 0 &&
      scopedSelectedPhotos.value.every((photo) => favoriteIds.value.has(photo.id))
  )

  const toggleDate = (dateKey: string) => {
    const group = dateGroups.value.find((item) => item.dateKey === dateKey)
    if (!group) return

    const next = new Set(selectedIds.value)
    const selected = group.photos.every((photo) => next.has(photo.id))
    for (const photo of group.photos) {
      selected ? next.delete(photo.id) : next.add(photo.id)
    }
    selectedIds.value = next
  }

  return {
    scopedSelectedPhotos,
    selectedCount: album.count,
    trashSelectedCount: trash.count,
    allSelected: album.allSelected,
    allTrashSelected: trash.allSelected,
    allSelectedFavorited,
    toggleAll: album.toggleAll,
    togglePhoto: album.toggle,
    toggleTrashPhoto: trash.toggle,
    toggleAllTrash: trash.toggleAll,
    clearAlbumSelection: album.clear,
    clearTrashSelection: trash.clear,
    toggleDate
  }
}

/** 单个工作区持有选择集合，筛选变化后自动剔除不可操作项目。 */
export function useItemSelection<T extends { id: string }>(
  items: Ref<T[]>,
  selectedIds = ref(new Set<string>())
) {
  watch(
    () => items.value.map((item) => item.id),
    (ids) => {
      const visible = new Set(ids)
      const next = new Set([...selectedIds.value].filter((id) => visible.has(id)))
      if (next.size !== selectedIds.value.size) selectedIds.value = next
    }
  )
  const count = computed(() => items.value.filter((item) => selectedIds.value.has(item.id)).length)
  const allSelected = computed(
    () => items.value.length > 0 && items.value.every((item) => selectedIds.value.has(item.id))
  )
  return {
    selectedIds,
    count,
    allSelected,
    toggle: (id: string) => {
      selectedIds.value = toggleId(selectedIds.value, id)
    },
    toggleAll: () => {
      selectedIds.value = toggleVisible(selectedIds.value, items.value, allSelected.value)
    },
    clear: () => {
      selectedIds.value = new Set()
    }
  }
}
