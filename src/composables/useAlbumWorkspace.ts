// 相册工作区：持有照片、回收站与选择状态，统一管理缩略图及照片 URL 生命周期。
import type { AlbumView } from '../components/AlbumViewSwitcher.vue'
import {
  computed,
  ref,
  watch,
  getCurrentScope,
  onScopeDispose,
  type ComputedRef,
  type Ref
} from 'vue'
import { getThumbnailModeOptions, type LocaleMessages } from '../i18n'
import {
  groupDatesByYear,
  groupPhotosByAction,
  groupPhotosByDate,
  type ActionGroup,
  type ActionSort,
  type PhotoActionInfo,
  type PhotoDisplayItem,
  type PhotoItem,
  type AlbumDeletedPhoto as RecentlyDeletedPhoto
} from '../utils/photoGrouping'
import { useSelectionState } from './useSelectionState'
import { createPhotoThumbnailCache } from '../utils/photoThumbnail'
import { releasePhotoUrls } from '../utils/file-system/photoUrl'
import { formatFileSize } from '../utils/file-system/photoUrl'
import type { OutfitItem } from '../utils/outfit/outfitTypes'
import type { ThumbnailMode } from '../types/thumbnail'
import { resourceName } from '../utils/photo-params/resourceManifest'

export function useAlbumWorkspace(options: {
  sidebarMode: Ref<'date' | 'action'>
  outfits: Ref<OutfitItem[]>
  photoFavoritesOnly: Ref<boolean>
  activeView: Ref<AlbumView>
  visibleOutfits: Ref<OutfitItem[]>
  searchQuery: Ref<string>
  currentPreview: Ref<PhotoDisplayItem | null>
  thumbnailMode: Ref<ThumbnailMode>
  outfitThumbnailMode: Ref<ThumbnailMode>
  homeThumbnailMode: Ref<ThumbnailMode>
  directoryState: Ref<
    { type: 'none' } | { type: 'remembered'; name: string } | { type: 'selected'; name: string }
  >
  language: Ref<'zh' | 'en'>
  locale: ComputedRef<LocaleMessages>
  actionInfo: Ref<Map<string, PhotoActionInfo>>
  actionSort: Ref<ActionSort>
}) {
  const {
    outfits,
    photoFavoritesOnly,
    activeView,
    visibleOutfits,
    searchQuery,
    currentPreview,
    thumbnailMode,
    outfitThumbnailMode,
    homeThumbnailMode,
    directoryState,
    language,
    locale,
    actionInfo,
    actionSort
  } = options
  const photos = ref<PhotoItem[]>([])
  const recentlyDeleted = ref<RecentlyDeletedPhoto[]>([])
  const selectedIds = ref(new Set<string>())
  const trashSelectedIds = ref(new Set<string>())
  const favoriteIds = computed(
    () => new Set(photos.value.filter((photo) => photo.favorite).map((photo) => photo.id))
  )
  const albumThumbnailCache = createPhotoThumbnailCache()
  // 相册与回收站共同使用一个预算，跨视图保留仍有效的缩略图。
  watch(
    [photos, recentlyDeleted],
    ([items, deleted]) => {
      albumThumbnailCache.retainPhotos(new Set([...items, ...deleted]))
    },
    { flush: 'post' }
  )
  function replacePhotos(items: PhotoItem[], deleted: RecentlyDeletedPhoto[] = []) {
    releasePhotoUrls(photos.value)
    releasePhotoUrls(recentlyDeleted.value)
    selectedIds.value = new Set()
    trashSelectedIds.value = new Set()
    currentPreview.value = null
    photos.value = items
    recentlyDeleted.value = deleted
  }
  if (getCurrentScope())
    onScopeDispose(() => {
      albumThumbnailCache.dispose()
      releasePhotoUrls(photos.value)
      releasePhotoUrls(recentlyDeleted.value)
    })
  const outfitLocale = computed(() => locale.value.outfit)
  const normalizedSearch = computed(() => searchQuery.value.trim().toLocaleLowerCase())

  function matchesSearch(value: string): boolean {
    return !normalizedSearch.value || value.toLocaleLowerCase().includes(normalizedSearch.value)
  }

  const favoritePhotos = computed(() =>
    photos.value.filter((photo) => favoriteIds.value.has(photo.id))
  )
  const visiblePhotos = computed(() => {
    const source =
      activeView.value === 'all' && photoFavoritesOnly.value ? favoritePhotos.value : photos.value
    return source.filter((photo) => matchesSearch(`${photo.name} ${photo.note}`))
  })
  const currentPreviewOutfit = computed(() => {
    if (activeView.value !== 'outfits' || !currentPreview.value) return null
    return outfits.value.find((outfit) => outfit.id === currentPreview.value?.id) ?? null
  })
  const dateGroups = computed(() => groupPhotosByDate(visiblePhotos.value))
  const formattedDateGroups = computed(() =>
    dateGroups.value.map((group) => ({
      ...group,
      displayDate: locale.value.date.displayDate(group.dateKey),
      monthDay: locale.value.date.monthDay(group.dateKey)
    }))
  )
  const yearGroups = computed(() => groupDatesByYear(formattedDateGroups.value))
  const actionGroups = computed<ActionGroup[]>(() =>
    groupPhotosByAction(
      visiblePhotos.value,
      actionInfo.value,
      actionSort.value,
      { none: locale.value.sidebar.noAction, unparsed: locale.value.sidebar.unparsed },
      (id) => resourceName('pose', id, language.value)
    )
  )
  const previewPhotos = computed<(PhotoItem | OutfitItem)[]>(() => {
    if (activeView.value === 'trash') return recentlyDeleted.value
    if (activeView.value === 'outfits') return visibleOutfits.value.filter((outfit) => outfit.image)
    const groups = options.sidebarMode.value === 'action' ? actionGroups.value : dateGroups.value
    return groups.flatMap((group) => group.photos)
  })
  const visibleCount = computed(() => visiblePhotos.value.length)
  const favoriteCount = computed(() => favoritePhotos.value.length)
  const trashTotalSize = computed(() =>
    recentlyDeleted.value.reduce((total, photo) => total + (photo.size ?? 0), 0)
  )
  const trashTotalSizeText = computed(() => formatFileSize(trashTotalSize.value))
  const thumbnailModeOptions = computed(() => getThumbnailModeOptions(language.value))
  // 相册、搭配与家园分别记忆比例，切换模块时恢复对应设置。
  const displayedThumbnailMode = computed(() => {
    if (activeView.value === 'home') return homeThumbnailMode.value
    return activeView.value === 'outfits' ? outfitThumbnailMode.value : thumbnailMode.value
  })
  const directoryName = computed(() => {
    if (directoryState.value.type === 'remembered')
      return locale.value.app.rememberedDirectory(directoryState.value.name)
    if (directoryState.value.type === 'selected') return directoryState.value.name
    return locale.value.app.noDirectory
  })
  const viewTitle = computed(() => {
    if (activeView.value === 'outfits') return outfitLocale.value.viewName
    if (activeView.value === 'home') return locale.value.homeScheme.viewName
    if (activeView.value === 'favorites') return locale.value.viewNav.favorites
    if (activeView.value === 'trash') return locale.value.viewNav.recentlyDeleted
    return photoFavoritesOnly.value
      ? locale.value.viewNav.photoFavorites
      : locale.value.viewNav.allPhotos
  })
  const selection = useSelectionState({
    recentlyDeleted,
    visiblePhotos,
    dateGroups,
    favoriteIds,
    selectedIds,
    trashSelectedIds
  })
  return {
    ...selection,
    photos,
    recentlyDeleted,
    favoriteIds,
    selectedIds,
    trashSelectedIds,
    albumThumbnailCache,
    replacePhotos,
    outfitLocale,
    visibleOutfits,
    previewPhotos,
    currentPreviewOutfit,
    dateGroups,
    formattedDateGroups,
    yearGroups,
    actionGroups,
    visibleCount,
    favoriteCount,
    trashTotalSize,
    trashTotalSizeText,
    thumbnailModeOptions,
    displayedThumbnailMode,
    directoryName,
    viewTitle
  }
}
