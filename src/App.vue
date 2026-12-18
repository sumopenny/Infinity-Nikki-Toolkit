<script setup lang="ts">
import { useMeowRefresh } from './composables/useMeowRefresh'
import { useMeowEvents } from './composables/useMeowEvents'
import { useMeowFocusScan } from './composables/useMeowFocusScan'
import { useMeowCleanup } from './composables/useMeowCleanup'
import { createMeowSession, type MeowSession } from './utils/meowStarSession'
import { discoverMeowService, type MeowPhoto } from './utils/meowStarClient'
const meowSession = shallowRef<MeowSession | null>(null)
const meowCatalogue = shallowRef<{ accountUid: string; albumKey: string }[]>([])
const meowScopeSwitching = ref(false)
const meowAccountOptions = computed(() => [
  ...[
    ...new Set([
      ...meowCatalogue.value.map((p) => p.accountUid),
      meowSession.value?.scope.accountUid ?? ''
    ])
  ]
    .filter(Boolean)
    .sort()
    .map((value) => ({ value, label: gameAccountLabel(value) }))
])
async function switchMeowScope(accountUid: string) {
  const albumKey = ''
  const previous = meowSession.value
  if (!accountUid || !previous || meowScopeSwitching.value || isAnyFileOperationBusy.value) return
  if (previous.scope.accountUid === accountUid && previous.scope.albumKey === albumKey) return
  meowScopeSwitching.value = true
  try {
    const next = previous.withScope({ accountUid, albumKey })
    const rows = await next.list('all')
    if (meowSession.value !== previous || appDisposed || isAnyFileOperationBusy.value) return
    await openMeowStarAlbum(next, rows)
  } catch (error) {
    showStatus({
      message: `切换失败，保留原账号和相册。${error instanceof Error ? error.message : String(error)}`,
      tone: 'warning'
    })
  } finally {
    meowScopeSwitching.value = false
  }
}

import { useRouter } from 'vue-router'
import MeowStarAlbumDialog from './components/MeowStarAlbumDialog.vue'
const meowStarVisible = ref(false)
function handleMeowAction(action: 'connect' | 'directory' | 'disconnect') {
  if (!meowSession.value || isAnyFileOperationBusy.value || meowScopeSwitching.value) return
  switch (action) {
    case 'connect':
      return openMeowEntry()
    case 'directory':
      return openMeowEntry('directory')
    case 'disconnect':
      return disconnectMeowAlbum()
  }
}
const meowEntryMode = ref<'game' | 'directory'>('game')
function openMeowEntry(mode: 'game' | 'directory' = 'game') {
  meowEntryMode.value = mode
  meowStarVisible.value = true
}
import { viewPaths } from './router'
import { HOME_TITLE, updatePageMetadata } from './utils/pageMetadata'
const router = useRouter()

const DataBackup = lazyFeature(
  () => import('./components/DataBackup.vue'),
  () => language.value
)
import { openAnimationKey } from './utils/evolutionAnimations'
const EvolutionAnimations = lazyFeature(
  () => import('./components/EvolutionAnimations.vue'),
  () => language.value
)
const selectedAnimationCid = ref('')
const loadAnimationOnEntry = ref(false)
provide(openAnimationKey, (cid: string) => {
  if (navigationBusy.value) return
  selectedAnimationCid.value = cid
  loadAnimationOnEntry.value = true
  changeAlbumView('animations')
})

import { vSegmentedIndicator } from './utils/segmentedIndicator'
import SkeletonSweep from './components/SkeletonSweep.vue'
import { globalSkeletonSweepKey } from './utils/imageSkeleton'
provide(globalSkeletonSweepKey, true)
import AlbumNoteNotice from './components/AlbumNoteNotice.vue'
import {
  archiveMotionDeadlineKey,
  archiveMotionLoadDelay
} from './composables/useAfterArchiveMotion'
import {
  inspectAlbumNotes,
  recoverAlbumNotes,
  type AlbumNoteSnapshot
} from './utils/file-system/photoMetadata'
import { currentVersion } from './i18n/version'
import { lazyFeature } from './utils/lazyFeature'
import { isAlbumPhoto, isDirectoryPhoto } from './utils/photoGrouping'
import { rotateDirectoryPhoto, rotateStoredPhoto } from './utils/rotatePhotoSource'
import { formatFileSize } from './utils/file-system/photoUrl'
import { readCompatibleAlbum } from './utils/file-system/compatibleAlbum'
import { exportCompatiblePhotos } from './utils/file-system/compatiblePhotoExport'
import { requestBlobDownload } from './utils/backup/downloadFallback'
import { compatibleAlbumMessages, ALBUM_ACCESS_MODE_KEY } from './i18n/messages/compatibleAlbum'
import { gameAlbumMessages } from './i18n/messages/gameAlbum'
import { useGameAlbumProfiles } from './composables/useGameAlbumProfiles'
import { useProfileAvatar, type ProfileAvatar } from './composables/useProfileAvatar'

import {
  reportError as captureDiagnosticError,
  diagnosticMetadata,
  setDiagnosticModule
} from './utils/errorReporting/errorReporter'
import { DirectoryAccessError } from './utils/file-system/directoryErrors'
import { useAppPreferences } from './composables/useAppPreferences'
import { readLocalStorage, writeLocalStorage, removeLocalStorage } from './utils/localStorage'
import { useGameCleanup } from './composables/useGameCleanup'
import { usePhotoTrashActions } from './composables/usePhotoTrashActions'
import { useOutfitWorkspace } from './composables/useOutfitWorkspace'
import { useDirectoryRefresh, albumRefreshStatus } from './composables/useDirectoryRefresh'
import {
  useDirectorySession,
  type DirectoryState,
  type GameAlbumBinding
} from './composables/useDirectorySession'
import {
  createOperationCoordinator,
  operationCoordinatorKey
} from './composables/useOperationCoordinator'
const operations = createOperationCoordinator()
provide(operationCoordinatorKey, operations)
import { archiveCloudKey, useArchiveCloudSync } from './composables/useArchiveCloudSync'
import { cloudMessages } from './i18n/messages/cloud'
import { archiveCloudMessages } from './i18n/messages/archiveCloud'
import ArchiveCloudDialog from './components/ArchiveCloudDialog.vue'
const archiveCloud = useArchiveCloudSync((task) => operations.run('archive-cloud', task))
provide(archiveCloudKey, archiveCloud)
import { useDirectoryBackupLifecycle, directoryBackup } from './composables/useDirectoryBackup'
import {
  getBackupButtonStatus,
  backupButtonStatusMessages
} from './utils/directory-backup/buttonStatus'
import { browserBaseline } from './utils/directory-backup/repository'
import {
  pendingEnabledBackups,
  flushBackupsBeforeReset,
  pauseBackupsForBrowserReset
} from './utils/directory-backup/engine'
useDirectoryBackupLifecycle()
const directoryBackupStatus = computed(() => {
  const result = getBackupButtonStatus({
    config: directoryBackup.config.value,
    statuses: directoryBackup.statuses,
    running: directoryBackup.running.value,
    scheduled: directoryBackup.scheduled.value,
    initialStatusLoading: directoryBackup.initialStatusLoading.value,
    supported: directoryBackup.supported.value,
    serviceError: directoryBackup.serviceError.value
  })
  return { ...result, label: backupButtonStatusMessages[language.value][result.reason] }
})
import { invalidateCacheWrites } from './utils/cacheLifecycle'
import { subscribeDatabaseVersionMismatch } from './utils/file-system/database'
import { clearSiteData } from './utils/clearSiteData'

import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  shallowRef,
  watch
} from 'vue'
import {
  Cat,
  ChartNoAxesColumnIncreasing,
  CircleHelp,
  Download,
  Folder,
  Heart,
  IdCard,
  Image,
  Plus,
  Trash2,
  Upload,
  UsersRound
} from 'lucide-vue-next'
import { updateLogZh, updateLogEn } from './i18n/messages/updateLog'
import { helpAboutZh, helpAboutEn } from './i18n/messages/helpAbout'
import UpdateLogDialog from './components/UpdateLogDialog.vue'
import DataStorageReminder from './components/DataStorageReminder.vue'
import HelpAboutDialog from './components/HelpAboutDialog.vue'
import PrivacyPolicyDialog from './components/PrivacyPolicyDialog.vue'
import AlbumEntryHelp from './components/AlbumEntryHelp.vue'
import AlbumViewSwitcher, { type AlbumView } from './components/AlbumViewSwitcher.vue'
const DesktopHome = lazyFeature(
  () => import('./components/DesktopHome.vue'),
  () => language.value
)
import MobileProfilePage from './components/MobileProfilePage.vue'
import MobileHome from './components/MobileHome.vue'
import CleanupAccountPicker from './components/CleanupAccountPicker.vue'
import CleanupDialog from './components/CleanupDialog.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import DialogChoiceMenu from './components/DialogChoiceMenu.vue'
import DateSidebar from './components/DateSidebar.vue'
import Lightbox from './components/Lightbox.vue'
import OperationNotice from './components/OperationNotice.vue'
import PageScrollbar from './components/PageScrollbar.vue'
import AlbumNoteDialog from './components/AlbumNoteDialog.vue'
const OutfitEditor = lazyFeature(
  () => import('./components/OutfitEditor.vue'),
  () => language.value,
  {
    active: () => isOutfitEditorVisible.value,
    cancel: closeOutfitEditor
  }
)
import OutfitGrid from './components/OutfitGrid.vue'
const OutfitSummaryDialog = lazyFeature(
  () => import('./components/OutfitSummaryDialog.vue'),
  () => language.value
)
import OutfitGuideDialog from './components/OutfitGuideDialog.vue'
const OutfitParseDialog = lazyFeature(
  () => import('./components/OutfitParseDialog.vue'),
  () => language.value,
  {
    active: () => isOutfitParseVisible.value,
    cancel: closeOutfitParse
  }
)
import ParseToolsDialog from './components/ParseToolsDialog.vue'
const isRedeemCodesVisible = ref(false)
const RedeemCodesDialog = lazyFeature(
  () => import('./components/RedeemCodesDialog.vue'),
  () => language.value,
  { active: () => isRedeemCodesVisible.value, cancel: () => (isRedeemCodesVisible.value = false) }
)
const isAvatarSimulatorVisible = ref(false)
const profileAvatarEditor = shallowRef<{
  url: string | null
  saved?: ProfileAvatar | null
  save: (avatar: ProfileAvatar) => void
} | null>(null)
const profileAvatars = useProfileAvatar()
function openAvatarSimulator() {
  profileAvatarEditor.value = null
  isAvatarSimulatorVisible.value = true
}
function openProfileAvatarEditor(uid = albumAccountUid.value) {
  if (!uid) return
  profileAvatars.load(uid)
  profileAvatarEditor.value = {
    url: gameAlbumProfiles.get(uid)?.avatarUrl ?? null,
    saved: profileAvatars.avatars.get(uid),
    save: (avatar) => profileAvatars.save(uid, avatar)
  }
  isAvatarSimulatorVisible.value = true
}
const AvatarSimulatorDialog = lazyFeature(
  () => import('./components/AvatarSimulatorDialog.vue'),
  () => language.value,
  {
    active: () => isAvatarSimulatorVisible.value,
    cancel: () => (isAvatarSimulatorVisible.value = false)
  }
)
import FortuneTimeDialog from './components/FortuneTimeDialog.vue'
import OutfitSidebar, { type OutfitFilter } from './components/OutfitSidebar.vue'
const HomeSchemeWorkspace = lazyFeature(
  () => import('./components/HomeSchemeWorkspace.vue'),
  () => language.value
)
const ResonanceRecords = lazyFeature(
  () => import('./components/ResonanceRecords.vue'),
  () => language.value
)
const PersonalWardrobe = lazyFeature(
  () => import('./components/PersonalWardrobe.vue'),
  () => language.value
)
const MakeupCatalog = lazyFeature(
  () => import('./components/MakeupCatalog.vue'),
  () => language.value
)
const ResonanceSidebar = lazyFeature(
  () => import('./components/ResonanceSidebar.vue'),
  () => language.value
)
import PhotoGrid from './components/PhotoGrid.vue'
import RecentlyDeletedGrid from './components/RecentlyDeletedGrid.vue'
import SelectionBar from './components/SelectionBar.vue'
import AdaptiveFilterPanel from './components/AdaptiveFilterPanel.vue'
import CollectionFilterBar from './components/CollectionFilterBar.vue'
import CollectionActions from './components/CollectionActions.vue'
import MobileNavigation from './components/MobileNavigation.vue'
import { useCompactLayout, useVisualViewport } from './composables/useCompactLayout'
import TopBar from './components/TopBar.vue'
import PhotoTransferProgressDialog from './components/PhotoTransferProgressDialog.vue'
const CardShareDialog = lazyFeature(
  () => import('./components/ShareImageDialog.vue'),
  () => language.value,
  {
    active: () => !!sharingOutfit.value || (autoSharePhoto.value && isPhotoParamsVisible.value),
    cancel: () => {
      sharingOutfit.value ? (sharingOutfit.value = null) : closePhotoParams()
    }
  }
)
const sharingOutfit = ref<OutfitItem | null>(null)
const autoSharePhoto = ref(false)
const loadCardSharePhoto = () => readPhotoBlob(sharingOutfit.value!)
const PhotoParamsDialog = lazyFeature(
  () => import('./components/PhotoParamsDialog.vue'),
  () => language.value,
  {
    active: () => isPhotoParamsVisible.value && !cameraFavoriteModal.value && !autoSharePhoto.value,
    cancel: closePhotoParams
  }
)
import CameraWorkspace from './components/CameraWorkspace.vue'
import AllDataBackup from './components/AllDataBackup.vue'
import { normalizeCameraCode } from './utils/photo-params/favorites'
import type { ThumbnailMode, ThumbnailSize } from './types/thumbnail'
import {
  type ActionSort,
  type PhotoDisplayItem,
  type PhotoItem,
  type AlbumDeletedPhoto as RecentlyDeletedPhoto
} from './utils/photoGrouping'
import {
  clearSavedAlbumDirectoryHandle,
  refreshAlbumDirectory,
  saveAlbumDirectoryHandle,
  type AlbumDirectoryResult,
  type RefreshAlbumResult
} from './utils/file-system/albumFileSystem'
import { listRecentlyDeleted } from './utils/file-system/trashFileSystem'
import { ensureReadWritePermission } from './utils/file-system/directoryPermission'
import { directoryTimeout } from './utils/file-system/directoryRead'
import {
  listGamePlayPhotoAccounts,
  isProtectedAlbumDirectory,
  pickStandaloneX6GameDirectory,
  supportsDirectoryAuthorization
} from './utils/file-system/directoryAccess'
import {
  clearSavedParseCaches,
  getSavedCameraParamUids,
  saveGameAlbumDirectory
} from './utils/file-system/directoryStorage'
import { savePhotoFavorites } from './utils/file-system/photoMetadata'
import { readPhotoBlob, releasePhotoUrl, releasePhotoUrls } from './utils/file-system/photoUrl'
import { preparePhotoTransfer, runPhotoTransfer } from './utils/file-system/photoTransfer'
import {
  type OutfitItem,
  type SharedOutfitSource,
  MAX_OUTFIT_CODE_LENGTH,
  normalizeOutfitCode
} from './utils/outfit/outfitFileSystem'
import {
  useOperationNotice,
  type StatusState,
  type StatusTone
} from './composables/useOperationNotice'
import { copyTextToClipboard } from './utils/clipboard'
import { useConfirmDialog } from './composables/useConfirmDialog'
import { useAlbumWorkspace } from './composables/useAlbumWorkspace'
import { usePhotoParams } from './composables/usePhotoParams'
import { usePhotoActionParsing } from './composables/usePhotoActionParsing'
import { usePhotoTransfer } from './composables/usePhotoTransfer'

import { countHomeSchemes } from './utils/homeBuild/homeSchemeStorage'

import type { ResonanceRecord } from './utils/resonance/resonanceTypes'
import type { ResonanceBannerOrder, ResonanceRarityFilter } from './utils/resonance/resonanceView'

const OUTFIT_GUIDE_DISMISSED_KEY = 'infinity-nikki-outfit-guide-dismissed'
const X6GAME_AUTO_PROMPT_DISMISSED_KEY = 'infinity-nikki-x6game-auto-prompt-dismissed'
const ABOUT_STATE_STORAGE_KEY = 'infinity-nikki-about-state'
const currentAboutVersion = currentVersion.replace(/^v/, '')

function readStoredAboutState() {
  try {
    const parsed = JSON.parse(readLocalStorage(ABOUT_STATE_STORAGE_KEY) ?? 'null') as {
      version?: unknown
      dismissed?: unknown
      dismissedForever?: unknown
    } | null
    if (parsed && typeof parsed.version === 'string')
      return {
        version: parsed.version,
        dismissed: parsed.dismissed === true,
        dismissedForever: parsed.dismissedForever === true
      }
  } catch {
    /* invalid storage is treated as empty */
  }
  return null
}

let suppressLocalPersistence = false
const storedAboutState = readStoredAboutState()

const homeSchemesCount = ref(0)
let homeCountGeneration = 0
const resonanceRecords = ref<ResonanceRecord[]>([])
const resonanceBannerOrder = ref<ResonanceBannerOrder>('newest')
const resonanceRarityFilter = ref<ResonanceRarityFilter>('all')
const parseCodeInput = ref('')
const cameraParamsInput = ref('')
const normalizedCameraParamsInput = computed(() => cameraParamsInput.value.trim())
const isParseToolsVisible = ref(false)
const isFortuneTimeVisible = ref(false)
const parsingOutfitCode = ref('')
const parsingOutfitImage = ref<(() => Promise<Blob>) | undefined>()
const isOutfitParseVisible = ref(false)
const reopenParseToolsAfterOutfitClose = ref(false)
const reopenParseToolsAfterPhotoClose = ref(false)
const isOutfitGuideVisible = ref(false)
const isOutfitSummaryVisible = ref(false)
const isOutfitGuideDismissed = ref(readLocalStorage(OUTFIT_GUIDE_DISMISSED_KEY) === 'true')
const isUpdateLogVisible = ref(false)
const DATA_REMINDER_DISMISSED_KEY = 'infinity-nikki-data-reminder-dismissed'
const isDataReminderDismissed = ref(readLocalStorage(DATA_REMINDER_DISMISSED_KEY) === 'true')
const isDataReminderVisible = ref(false)
const pendingDataReminder = ref(!isDataReminderDismissed.value)
const isHelpAboutVisible = ref(false)
const isPrivacyPolicyVisible = ref(false)
// 标记使用帮助是否从更新记录窗口跳来，关闭帮助后返回更新记录窗口
const returnToUpdateLog = ref(false)
const updateLogDismissal = ref<boolean | 'forever'>(
  storedAboutState?.dismissedForever
    ? 'forever'
    : storedAboutState?.version === currentAboutVersion && storedAboutState.dismissed
)
const isX6GameAutoPromptDismissed = ref(
  readLocalStorage(X6GAME_AUTO_PROMPT_DISMISSED_KEY) === 'true'
)
const didCancelX6GameAutoPrompt = ref(false)
const outfitImportInput = ref<HTMLInputElement | null>(null)
const photoImportInput = ref<HTMLInputElement | null>(null)
const searchQuery = ref('')
const albumNoteDialogRef = ref<InstanceType<typeof AlbumNoteDialog> | null>(null)
// 首次打开后保留组件，使关闭监听、焦点恢复及退出动画继续按原流程执行。
const mountedDialogs = ref(new Set<string>())
function retainDialogAfterOpen(name: string, visible: import('vue').Ref<boolean>) {
  watch(
    visible,
    (open) => {
      if (open) mountedDialogs.value.add(name)
    },
    { immediate: true, flush: 'sync' }
  )
}
retainDialogAfterOpen('OutfitParseDialog', isOutfitParseVisible)

retainDialogAfterOpen('HelpAboutDialog', isHelpAboutVisible)
retainDialogAfterOpen('UpdateLogDialog', isUpdateLogVisible)
retainDialogAfterOpen('OutfitGuideDialog', isOutfitGuideVisible)
retainDialogAfterOpen('FortuneTimeDialog', isFortuneTimeVisible)
const compactLayout = useCompactLayout()
useVisualViewport()
const {
  mobileNavStyle,
  setMobileNavStyle,
  surfaceStyle,
  setSurfaceStyle,
  language,
  locale,
  themeMode,
  autoParseActionsEnabled,
  homeWaterEffectEnabled,
  showHomeBottomPanels,
  homeWaterStrength,
  homeWaterDecay,
  thumbnailMode,
  outfitThumbnailMode,
  homeThumbnailMode,
  thumbnailSizes,
  saveThumbnailSize,
  toggleLanguage,
  toggleTheme,
  saveThumbnailMode
} = useAppPreferences({
  compactLayout,
  canPersist: () => !suppressLocalPersistence,
  onStatus: (status) => {
    publishStatus(status)
  }
})
function resetHomeWaterSettings() {
  homeWaterStrength.value = 100
  homeWaterDecay.value = 50
}
const mobileFiltersOpen = ref(false)
const mobileCollectionPicker = computed(
  () =>
    activeView.value === 'outfits' ||
    activeView.value === 'home' ||
    activeView.value === 'resonance' ||
    isCameraFavoritesView.value
)
const topBarRef = ref<InstanceType<typeof TopBar> | null>(null)
// 筛选栏提供当前位置，顶栏保留唯一点赞实例。
provide('mobileLikeTarget', ref<HTMLElement | null>(null))
function viewForLayout(view: AlbumView): AlbumView {
  return compactLayout.value && (view === 'all' || view === 'trash' || view === 'backup')
    ? 'landing'
    : view
}
const activeView = computed<AlbumView>({
  get: () => (router.currentRoute.value.meta.view as AlbumView) ?? 'landing',
  set: (view) => {
    void router.push(viewPaths[view])
  }
})
const profilePage = computed(
  () => compactLayout.value && router.currentRoute.value.name === 'profile'
)
function openMobileProfile() {
  void router.push({ name: 'profile' })
}
function leaveProfile() {
  if (router.options.history.state.back) router.back()
  else void router.replace(viewPaths.landing)
}
const routeNotFound = computed(() => router.currentRoute.value.name === 'not-found')
const isArchiveView = computed(() =>
  ['resonance', 'wardrobe', 'makeup', 'animations'].includes(activeView.value)
)
const archiveToolbarClosing = ref(false)
const archiveToolbarMotionDeadline = ref(0)
provide(archiveMotionDeadlineKey, archiveToolbarMotionDeadline)
const sidebarMode = ref<'date' | 'action'>('date')
const actionSort = ref<ActionSort>('id')
const currentPreview = ref<PhotoDisplayItem | null>(null)
const authorizedGameDirectory = shallowRef<FileSystemDirectoryHandle | null>(null)
const hasX6GameAuthorization = computed(() => Boolean(authorizedGameDirectory.value))
const directoryState = ref<DirectoryState>({ type: 'none' })
const gameAlbum = shallowRef<GameAlbumBinding | null>(null)
const gameAlbumText = computed(() => gameAlbumMessages[language.value])
const { profiles: gameAlbumProfiles, loadProfile: loadGameAlbumProfile } = useGameAlbumProfiles()
const albumAccountUid = computed(() =>
  meowSession.value
    ? meowSession.value.scope.directory
      ? undefined
      : meowSession.value.scope.accountUid
    : gameAlbum.value?.uid
)
const gameAlbumProfile = computed(() =>
  albumAccountUid.value ? (gameAlbumProfiles.get(albumAccountUid.value) ?? undefined) : undefined
)
const gameAccountOptions = computed(() =>
  (gameAlbum.value?.accountUids ?? []).map((uid) => ({
    value: uid,
    label: gameAccountLabel(uid)
  }))
)
function gameAccountLabel(uid: string) {
  return /^\d+$/.test(uid)
    ? gameAlbumText.value.account(uid, gameAlbumProfiles.get(uid)?.nickname)
    : uid
}
const {
  state: photoTransfer,
  begin: beginPhotoTransfer,
  showPrepared: showPreparedPhotoTransfer,
  updateProgress: updatePhotoTransferProgress,
  createController: createPhotoTransferController,
  markCompleted: markPhotoTransferCompleted,
  markExportResult: markPhotoTransferExportResult,
  cancel: cancelPhotoTransferRequest,
  takeMovePending: takePhotoTransferMovePending,
  clearController: clearPhotoTransferController
} = usePhotoTransfer()
const { confirmDialog, openConfirmDialog, closeConfirmDialog, runSecondaryAction } =
  useConfirmDialog()
const albumDirectoryHandle = ref<FileSystemDirectoryHandle | null>(null)
const albumNotes = shallowRef<AlbumNoteSnapshot>()
const notesBlocked = computed(() => Boolean(albumNotes.value?.blocked))
const noteLockedHint = computed(() =>
  language.value === 'zh'
    ? '请先处理相册备注文件，再修改照片或备注。'
    : 'Resolve the album notes file before changing photos or notes.'
)
const isCompatibleAlbum = ref(false)
const hasAlbum = computed(() => Boolean(albumDirectoryHandle.value) || isCompatibleAlbum.value)
const compatibleMessages = computed(() => compatibleAlbumMessages[language.value])
const compatibleAlbumInput = ref<HTMLInputElement | null>(null)

const appShellRef = ref<HTMLElement | null>(null)
let topBarResizeObserver: ResizeObserver | null = null
// 派生视图状态
const mobileText = (zh: string, en: string) => (language.value === 'zh' ? zh : en)
const landingTitle = computed(() =>
  profilePage.value ? mobileText('角色资料', 'Character profile') : mobileText('主页', 'Home')
)
const photoFavoritesOnly = computed({
  get: () => router.currentRoute.value.meta.photoFavorites === true,
  set: (favorites) => {
    if (activeView.value === 'all') void router.push(favorites ? '/album/favorites' : '/album')
  }
})
watch(
  () => {
    const nav = locale.value.viewNav
    const titles: Record<AlbumView, string> = {
      landing: landingTitle.value,
      all: photoFavoritesOnly.value ? mobileText('相册收藏', 'Photo favorites') : nav.allPhotos,
      outfits: locale.value.outfit.viewName,
      home: nav.homeSchemes,
      favorites: nav.favorites,
      resonance: nav.resonanceRecords,
      wardrobe: nav.wardrobe,
      makeup: nav.makeup,
      animations: nav.animations,
      backup: mobileText('数据备份', 'Data backup'),
      trash: nav.recentlyDeleted
    }
    const title = routeNotFound.value
      ? mobileText('找不到页面', 'Page not found')
      : titles[activeView.value]
    const siteTitle = mobileText('暖立方-无限暖暖工具集', 'NikkiCube-Infinity Nikki Toolkit')
    const tabTitle =
      activeView.value === 'landing' && !routeNotFound.value && !profilePage.value
        ? language.value === 'zh'
          ? HOME_TITLE
          : siteTitle
        : `${title} · ${siteTitle}`
    return [router.currentRoute.value.path, language.value, tabTitle] as const
  },
  ([path, language, title]) => updatePageMetadata(path, language, title),
  { immediate: true }
)
const cameraWorkspaceRef = ref<InstanceType<typeof CameraWorkspace> | null>(null)
const allDataBackupRef = ref<InstanceType<typeof AllDataBackup> | null>(null)
const wardrobeRef = ref<InstanceType<typeof PersonalWardrobe> | null>(null)
const resonanceRecordsRef = ref<InstanceType<typeof ResonanceRecords> | null>(null)
const hasBackupData = ref(false)
const allBackupDisabled = computed(() => operations.isBusy.value || archiveCloud.visible.value)
const navigationBusy = computed(
  () =>
    archiveCloud.visible.value ||
    operations.hasPending.value ||
    (activeOperation.value !== null && activeOperation.value !== 'loading')
)

function handleAllBackupBusy(busy: boolean) {
  if (busy) activeOperation.value = 'all-data-backup'
  else if (activeOperation.value === 'all-data-backup') activeOperation.value = null
}
const homeWorkspaceRef = ref<InstanceType<typeof HomeSchemeWorkspace> | null>(null)
async function refreshModules(modules: string[], message: string, source?: string) {
  const refreshers: Record<string, () => unknown> = {
    outfits: () => {
      selectedOutfitIds.value = new Set()
      if (currentPreview.value && 'code' in currentPreview.value) currentPreview.value = null
      return refreshOutfitCollection()
    },
    home: refreshHomeAfterImport,
    camera: () => cameraWorkspaceRef.value?.reload(),
    wardrobe: () => wardrobeRef.value?.reload(),
    // 未挂载页面进入时自行读取最新存档，不为刷新而加载页面或额外保存脏标记。
    resonance: () => {
      if (resonanceRecordsRef.value) return resonanceRecordsRef.value.reload()
      resonanceRecords.value = []
    }
  }
  const updates = await Promise.allSettled(
    [...new Set(modules)]
      .filter((key) => key in refreshers)
      .map((key) => Promise.resolve().then(refreshers[key]))
  )
  if (updates.some((update) => update.status === 'rejected' || update.value === false))
    showStatus({ message, tone: 'warning', source })
}
async function refreshHomeAfterImport() {
  const result = await homeWorkspaceRef.value?.reload()
  // 未挂载或编辑中延迟刷新时，仅更新导航计数。
  if (result === undefined || result === 'deferred') await updateHomeSchemeCount()
  return result
}
/** 两份存档共同参与衣橱推导，因此云恢复同时刷新两者。 */
function refreshAfterArchiveSync() {
  return refreshModules(
    ['wardrobe', 'resonance'],
    language.value === 'zh'
      ? '档案已保存，部分界面刷新失败，请重新加载页面。'
      : 'Saves restored, but some views could not refresh. Reload the page.',
    'archive-cloud'
  )
}
function refreshAfterDirectoryRestore(event: Event) {
  return refreshModules(
    ((event as CustomEvent<string[]>).detail ?? []).filter((key) =>
      ['outfits', 'home', 'camera'].includes(key)
    ),
    language.value === 'zh'
      ? '数据恢复成功，部分界面刷新失败，请重新加载页面查看。'
      : 'Data restored; some views could not refresh. Reload to view them.'
  )
}
function refreshAfterAllImport() {
  return refreshModules(
    ['outfits', 'home', 'camera', 'wardrobe', 'resonance'],
    language.value === 'zh'
      ? '部分模块界面刷新失败，请刷新页面核对导入结果。'
      : 'Some views could not refresh. Reload to check the import results.'
  )
}
const cameraFavoriteCodes = ref<string[]>([])
const cameraFavoriteModal = ref(false)
function saveCameraFavoriteFromParams() {
  const result = photoParamsResult.value
  if (!result) return
  void cameraWorkspaceRef.value?.openFromResult(
    result,
    photoParamsPhoto.value,
    () => isPhotoParamsVisible.value && photoParamsResult.value === result
  )
}
const isCameraFavoritesView = computed(() => activeView.value === 'favorites')
// 共鸣、衣橱及相机参数均禁用比例设置；相机参数另支持独立的大小设置。
const isThumbnailModeDisabled = computed(() => isCameraFavoritesView.value || isArchiveView.value)
const photoParamsSaved = computed(() =>
  cameraFavoriteCodes.value.includes(
    normalizeCameraCode(photoParamsResult.value?.rawCameraParams ?? '')
  )
)
function togglePhotoFavorites() {
  if (isAnyFileOperationBusy.value) return
  photoFavoritesOnly.value = !photoFavoritesOnly.value
  selectedIds.value = new Set()
  currentPreview.value = null
}
const photoParamsMessages = computed(() => locale.value.photoParams)
const photoParams = usePhotoParams({ language, messages: photoParamsMessages })
const photoActionParsing = usePhotoActionParsing({
  language,
  onError: (error) => {
    publishStatus(createErrorStatus(error, { type: 'readFailed' }))
  }
})
const { actionInfo, progress: actionParseProgress } = photoActionParsing
const {
  photo: photoParamsPhoto,
  isVisible: isPhotoParamsVisible,
  result: photoParamsResult,
  error: photoParamsError,
  errorCodes: photoParamsErrorCodes,
  uidRequired: photoParamsUidRequired,
  progress: photoParamsProgress
} = photoParams
retainDialogAfterOpen('PhotoParamsDialog', isPhotoParamsVisible)
const {
  publishStatus,
  notices: statusNotices,
  activeOperation,
  isLoading,
  isDeleting,
  isTrashBusy,
  isSavingOutfit,
  isImportingOutfits,
  isExportingOutfits,
  isImportingPhotos,
  isExportingPhotos,
  isAnyFileOperationBusy,
  showStatus,
  updateLoadingNotice,
  clearStatus: clearOperationStatus,
  closeNotice: closeStatusNotice,
  pauseNotice: pauseStatusNoticeTimer,
  resumeNotice: resumeStatusNoticeTimer,
  createErrorStatus: describeOperationError,
  isUserCancelledFilePicker,
  dispose: disposeStatusNotice
} = useOperationNotice(locale, operations)

const outfitLocale = computed(() => locale.value.outfit)
const {
  showOutfitStatus,
  showOutfitStorageError,
  showOutfitRefreshResult,
  selectedOutfitCount,
  allOutfitsSelected,
  toggleOutfit,
  toggleAllOutfits,
  clearOutfitSelection,
  outfitFilterEntries,
  resetOutfitView,
  outfitCount,
  refreshOutfitSummary,
  refreshOutfitCollection,
  outfits,
  outfitTags,
  unreadableOutfitCount,
  activeOutfitFilter,
  editingOutfit,
  isOutfitEditorVisible,
  selectedOutfitIds,
  visibleOutfits,
  outfitSidebarRef,
  outfitEditorRef,
  changeOutfitFilter,
  openOutfitEditor,
  reloadOutfitCollection,
  refreshOutfitLibrary,
  handleSaveOutfit,
  addOutfitTag,
  reorderOutfitTags,
  removeOutfitTag,
  copyOutfitCode,
  copyOutfitCodeValue,
  removeOutfit,
  deleteSelectedOutfits,
  exportOutfits,
  importOutfits
} = useOutfitWorkspace({
  activeView,
  searchQuery,
  ensureSharedOutfitSource,
  language,
  activeOperation,
  isAnyFileOperationBusy,
  locale,
  currentPreview,
  publishStatus,
  createErrorStatus,
  openConfirmDialog,
  onImportPicked: () => {
    suppressNextFocusRefresh.value = false
  }
})

retainDialogAfterOpen('OutfitEditor', isOutfitEditorVisible)

function createErrorStatus(error: unknown, fallback: StatusState): StatusState {
  const status = describeOperationError(error, fallback)
  const directoryMissing =
    error instanceof DirectoryAccessError &&
    error.code === 'read-failed' &&
    error.cause instanceof DOMException &&
    error.cause.name === 'NotFoundError'
  const trashParentMissing =
    error instanceof DOMException &&
    error.name === 'NotFoundError' &&
    diagnosticMetadata(error).stage === 'create-trash-directory'
  if ((directoryMissing && activeOperation.value === 'refreshing') || trashParentMissing) {
    // 丢弃失效的文件引用，后续操作必须通过已有入口重新选择并扫描相册。
    resetLoadedAlbumState()
    albumDirectoryHandle.value = null
    directoryState.value = { type: 'none' }
    return { type: 'restorePathFailed' }
  }
  return status
}
type BackupNoticeDetail = {
  source: string
  message: string | null
  tone?: 'success' | 'error' | 'info'
  loading?: boolean
}
function handleBackupNotice(event: Event) {
  const { source, message, tone, loading } = (event as CustomEvent<BackupNoticeDetail>).detail
  if (loading) {
    updateLoadingNotice(source, message)
  } else {
    updateLoadingNotice(source, null)
    if (message) showStatus({ message, tone: tone ?? 'success', source })
  }
}
// 更新提醒独立于操作通知，切换相册或清理进度时仍保留。
const siteUpdateNoticeId = 0 // 普通操作通知的编号从 1 开始。
const siteUpdated = ref(false)
function closeTopNotice(id: number) {
  if (id === siteUpdateNoticeId) siteUpdated.value = false
  else closeStatusNotice(id)
}
const topNotices = computed(() =>
  siteUpdated.value
    ? [
        {
          id: siteUpdateNoticeId,
          message: locale.value.app.siteUpdated,
          tone: 'info' as const,
          loading: false
        },
        ...statusNotices.value
      ]
    : statusNotices.value
)
if (import.meta.env.PROD) {
  let timer: number
  onMounted(() => {
    timer = window.setInterval(
      async () => {
        if (document.hidden) return
        try {
          const response = await fetch('/version.json', {
            cache: 'no-store',
            signal: AbortSignal.timeout(10000)
          })
          if (!response.ok) return
          const { buildId } = await response.json()
          if (typeof buildId !== 'string' || !buildId.trim() || buildId === __ERROR_BUILD__.buildId)
            return
          window.clearInterval(timer)
          siteUpdated.value = true
        } catch {
          // 网络异常或版本文件暂不可用，等下一轮再检查。
        }
      },
      3 * 60 * 1000
    )
  })
  onBeforeUnmount(() => window.clearInterval(timer))
}

// A single top notice protects users when an old site build meets a newer local database.
const databaseVersionNotice = () =>
  showStatus({
    message: locale.value.app.databaseVersionMismatch,
    tone: 'error',
    source: 'database-version'
  })
let stopDatabaseVersionNotice: (() => void) | undefined
onMounted(() => {
  stopDatabaseVersionNotice = subscribeDatabaseVersionMismatch(databaseVersionNotice)
})
onBeforeUnmount(() => stopDatabaseVersionNotice?.())
onMounted(() => window.addEventListener('nuan-backup-notice', handleBackupNotice))
onBeforeUnmount(() => window.removeEventListener('nuan-backup-notice', handleBackupNotice))
// 云端进度复用一条顶部通知，结束、失败或关闭后立即撤下。
watch(
  [archiveCloud.visible, archiveCloud.phase, archiveCloud.action, language],
  ([visible, phase, action, lang]) => {
    const t = archiveCloudMessages[lang]
    const message =
      !visible || action === 'login' || action === 'register'
        ? null
        : phase === 'preparing'
          ? t.preparing
          : phase === 'submitting'
            ? action === 'upload'
              ? t.uploading
              : action === 'download'
                ? t.downloading
                : t.deleting
            : null
    updateLoadingNotice('archive-cloud', message)
  },
  { immediate: true, flush: 'sync' }
)
// 退出可直接从菜单触发，提示监听不能依赖云存档弹窗首次挂载。
watch(archiveCloud.logoutNotice, () =>
  showStatus({
    message: cloudMessages[language.value].success,
    tone: 'success',
    source: 'archive-cloud'
  })
)
// 自动解析进度固定占用一条顶部通知；关闭或结束后只撤下进度，不影响其他通知。
watch(
  [actionParseProgress, autoParseActionsEnabled],
  ([progress, enabled]) => {
    updateLoadingNotice(
      'photo-action-auto-parse',
      enabled && progress.running
        ? locale.value.sidebar.parseProgress(progress.completed, progress.total)
        : null
    )
  },
  { immediate: true, deep: true, flush: 'sync' }
)
const {
  photos,
  recentlyDeleted,
  favoriteIds,
  selectedIds,
  trashSelectedIds,
  albumThumbnailCache,
  replacePhotos,
  scopedSelectedPhotos,
  selectedCount,
  trashSelectedCount,
  allSelected,
  allTrashSelected,
  allSelectedFavorited,
  toggleAll,
  togglePhoto,
  toggleTrashPhoto,
  toggleAllTrash,
  clearAlbumSelection,
  clearTrashSelection,
  toggleDate,
  previewPhotos,
  currentPreviewOutfit,
  formattedDateGroups,
  yearGroups,
  visibleCount,
  favoriteCount,
  trashTotalSizeText,
  thumbnailModeOptions,
  displayedThumbnailMode,
  directoryName,
  viewTitle,
  actionGroups
} = useAlbumWorkspace({
  sidebarMode,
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
})
const mobileFilterCount = computed(() =>
  activeView.value === 'outfits'
    ? visibleOutfits.value.length
    : activeView.value === 'resonance'
      ? resonanceRecords.value.filter(
          (record) =>
            resonanceRarityFilter.value === 'all' ||
            record.rarity === Number(resonanceRarityFilter.value)
        ).length
      : visibleCount.value
)
const mobileFilterEntries = computed(() =>
  activeView.value === 'outfits'
    ? outfitFilterEntries.value
    : activeView.value === 'resonance'
      ? [
          { key: 'all', label: mobileText('全部', 'All') },
          { key: '5', label: mobileText('五星', '5-star') },
          { key: '4', label: mobileText('四星', '4-star') }
        ]
      : [
          { key: 'date', label: locale.value.sidebar.title },
          { key: 'action', label: locale.value.sidebar.actionsTitle }
        ]
)
const mobileActiveFilter = computed(() =>
  activeView.value === 'outfits'
    ? activeOutfitFilter.value
    : activeView.value === 'resonance'
      ? resonanceRarityFilter.value
      : sidebarMode.value
)
function changeMobileFilter(key: string) {
  if (activeView.value === 'outfits') changeOutfitFilter(key as OutfitFilter)
  else if (activeView.value === 'resonance')
    resonanceRarityFilter.value = key === 'all' ? 'all' : (Number(key) as ResonanceRarityFilter)
  else sidebarMode.value = key as 'date' | 'action'
}
watch(
  activeView,
  (view) => {
    setDiagnosticModule(view)
    // 进入搭配页一起准备常用编辑与解析工具；首页及其他页面不预取。
    // 预取失败不阻断导航，实际打开时由 lazyFeature 提供重试和取消。
    if (view === 'outfits') {
      void Promise.all([
        import('./components/OutfitEditor.vue'),
        import('./components/OutfitParseDialog.vue')
      ]).catch(() => {})
    }
  },
  { immediate: true }
)
watch(activeView, () => {
  mobileFiltersOpen.value = false
  topBarRef.value?.closeMenus()
})
watch([compactLayout, navigationBusy], ([compact, busy]) => {
  mobileFiltersOpen.value = false
  if (!compact) {
    if (!busy && activeView.value === 'landing') {
      void startupReady.then(() => {
        if (!appDisposed && !compactLayout.value && activeView.value === 'landing')
          return resumeSavedDirectory()
      })
    }
    return
  }
  isOutfitGuideVisible.value = false
  // 写任务或模态操作结束后再切换，避免中断任务；回到电脑布局不恢复旧照片页。
  if (busy) return
  const view = viewForLayout(activeView.value)
  if (view !== activeView.value) changeAlbumView(view)
})

const currentPreviewIndex = computed(() =>
  currentPreview.value
    ? previewPhotos.value.findIndex((photo) => photo.id === currentPreview.value?.id)
    : -1
)
const hasPreviousPreview = computed(() => currentPreviewIndex.value > 0)
const hasNextPreview = computed(
  () => currentPreviewIndex.value >= 0 && currentPreviewIndex.value < previewPhotos.value.length - 1
)
function openPreview(photo: PhotoDisplayItem) {
  currentPreview.value = photo
}
function closePreview() {
  currentPreview.value = null
}
function showPreviousPreview() {
  if (hasPreviousPreview.value) {
    currentPreview.value = previewPhotos.value[currentPreviewIndex.value - 1]
  }
}

function showNextPreview() {
  if (hasNextPreview.value) {
    currentPreview.value = previewPhotos.value[currentPreviewIndex.value + 1]
  }
}
const {
  mergeRecentlyDeleted,
  moveExportedPhotosToTrash,
  movePhotosToTrash,
  restoreTrashPhotos,
  permanentlyDeleteTrashPhotos,
  deleteAllTrash: deleteLocalTrash
} = usePhotoTrashActions({
  albumDirectoryHandle,
  photos,
  recentlyDeleted,
  selectedIds,
  trashSelectedIds,
  favoriteIds,
  currentPreview,
  currentPreviewIndex,
  previewPhotos,
  locale,
  activeOperation,
  isAnyFileOperationBusy: computed(() => isAnyFileOperationBusy.value || notesBlocked.value),
  publishStatus,
  createErrorStatus,
  openConfirmDialog
})

const {
  showCleanupDialog,
  cleanupX6GameHandle,
  cleaningItem,
  showCleanupAccountDialog,
  cleanupAccounts,
  cleanupRememberedChoice,
  openCleanupDialog: openWritableCleanupDialog,
  authorizeCleanupFolder,
  resolveCleanupAccounts,
  cleanSpecialItem: cleanWritableSpecialItem,
  deleteMatchingLowQualityPhotos: cleanMatchingPhotos
} = useGameCleanup({
  albumDirectoryHandle,
  authorizedGameDirectory,
  gameAlbum,
  language,
  locale,
  activeOperation,
  isAnyFileOperationBusy,
  publishStatus,
  createErrorStatus,
  openConfirmDialog
})

watch(
  [
    () => gameAlbum.value?.accountUids,
    cleanupAccounts,
    () =>
      meowSession.value && !meowSession.value.scope.directory
        ? [
            ...new Set([
              meowSession.value.scope.accountUid,
              ...meowCatalogue.value.map((p) => p.accountUid)
            ])
          ].filter(Boolean)
        : []
  ],
  (accountLists) => {
    accountLists.forEach((uids) => uids?.forEach((uid) => loadGameAlbumProfile(uid)))
  }
)

const {
  visible: meowCleanupVisible,
  busy: meowCleanupBusy,
  loading: meowCleanupLoading,
  selected: meowCleanupTarget,
  targets: meowCleanupTargets,
  text: meowCleanupText,
  open: openMeowCleanup,
  clean: cleanMeowPhotos,
  close: closeMeowCleanup
} = useMeowCleanup({
  session: meowSession,
  language,
  activeOperation,
  blocked: () => isAnyFileOperationBusy.value,
  confirm: openConfirmDialog,
  notice: showStatus,
  refresh: () => refreshMeowAlbum(true)
})
function openCleanupDialog() {
  if (meowSession.value) return openMeowCleanup()
  if (isCompatibleAlbum.value) {
    showStatus({ message: compatibleMessages.value.writeDisabled, tone: 'info' })
    return
  }
  return openWritableCleanupDialog()
}
function cleanSpecialItem(...args: Parameters<typeof cleanWritableSpecialItem>) {
  if (meowSession.value) return args[0] === 'lowQuality' ? cleanMeowPhotos() : undefined
  if (isCompatibleAlbum.value) return
  return cleanWritableSpecialItem(...args)
}

function deleteMatchingLowQualityPhotos() {
  if (isCompatibleAlbum.value || activeView.value === 'trash' || activeView.value === 'outfits')
    return
  return cleanMatchingPhotos(scopedSelectedPhotos.value)
}
// 通用通知、偏好与持久化
async function resolveActionCandidateUids(): Promise<string[]> {
  if (meowSession.value && !meowSession.value.scope.directory)
    return [
      ...new Set(
        photos.value.flatMap((p) =>
          p.source === 'file' && p.meowStar?.accountUid ? [p.meowStar.accountUid] : []
        )
      )
    ]
  if (isCompatibleAlbum.value) return getSavedCameraParamUids()
  const source = await ensureSharedOutfitSource(true, false)
  if (!source) return getSavedCameraParamUids()
  const [directoryUids, savedUids] = await Promise.all([
    listGamePlayPhotoAccounts(source.x6GameDirectory),
    getSavedCameraParamUids()
  ])
  return [...new Set([...directoryUids, ...savedUids])]
}

watch(
  [autoParseActionsEnabled, photos, albumDirectoryHandle, isCompatibleAlbum, meowSession],
  ([enabled, currentPhotos, directory, compatible], previous) => {
    if ((!directory && !compatible) || !currentPhotos.length) {
      photoActionParsing.cancel()
      return
    }
    void photoActionParsing.start(
      currentPhotos,
      compatible
        ? `compat:${directoryState.value.type !== 'none' ? directoryState.value.name : ''}`
        : directory!.name,
      resolveActionCandidateUids,
      enabled,
      enabled && previous?.[0] === false,
      meowSession.value ? JSON.stringify([meowSession.value.base, meowSession.value.scope]) : ''
    )
  },
  { immediate: true }
)

async function updateHomeSchemeCount() {
  const generation = ++homeCountGeneration
  const count = await countHomeSchemes()
  if (generation === homeCountGeneration) homeSchemesCount.value = count
}

function handleHomeSchemeCount(count: number) {
  homeCountGeneration++
  homeSchemesCount.value = count
}

// 相册加载、恢复与刷新
/**
 * 替换当前相册并同步其最近删除目录。
 * 参数：result 为新相册结果，nextStatus 为完成后的状态提示。
 */
async function replaceAlbum(
  result: AlbumDirectoryResult,
  nextStatus: StatusState,
  options: { preserveView?: boolean; remember?: boolean; game?: GameAlbumBinding } = {}
) {
  await operations.waitForPending()
  if (appDisposed) {
    releasePhotoUrls(result.photos)
    return
  }
  invalidatePendingRefreshes()
  const nextRecentlyDeleted = await listRecentlyDeleted(
    result.directoryHandle,
    result.notes?.metadata.photos
  )
  if (appDisposed) {
    releasePhotoUrls(result.photos)
    releasePhotoUrls(nextRecentlyDeleted)
    return
  }
  try {
    // 启动恢复只读取快照，避免另一个标签页刚选好的相册被旧记录覆盖。
    if (options.remember !== false) {
      if (options.game) {
        await saveGameAlbumDirectory(options.game.root, result.directoryHandle, options.game.uid)
      } else {
        await saveAlbumDirectoryHandle(result.directoryHandle)
      }
    }
  } catch (error) {
    releasePhotoUrls(result.photos)
    releasePhotoUrls(nextRecentlyDeleted)
    throw error
  }
  if (appDisposed) {
    releasePhotoUrls(result.photos)
    releasePhotoUrls(nextRecentlyDeleted)
    return
  }
  meowSession.value = null
  try {
    localStorage.removeItem('nikkicube.meow.connection')
  } catch {}
  gameAlbum.value = options.game ?? null
  if (options.game) authorizedGameDirectory.value = options.game.root
  isCompatibleAlbum.value = false
  writeLocalStorage(ALBUM_ACCESS_MODE_KEY, 'directory')
  replacePhotos(result.photos, nextRecentlyDeleted)
  if (!options.preserveView) {
    photoFavoritesOnly.value = false
    activeView.value = 'all'
  }
  albumNotes.value = result.notes
  albumDirectoryHandle.value = result.directoryHandle
  directoryState.value = { type: 'selected', name: result.directoryName }
  publishStatus(nextStatus)
}

async function setAlbumFavorites(targets: PhotoItem[], favorite: boolean) {
  if (meowSession.value) {
    if (isAnyFileOperationBusy.value) return
    return operations.run('photo-favorites', async () => {
      try {
        for (const photo of targets) {
          if (!photo.saveMeowFavorite) throw new Error('照片连接不可用')
          await photo.saveMeowFavorite(favorite)
          photo.favorite = favorite
        }
      } catch (error) {
        showStatus({
          message: error instanceof Error ? error.message : String(error),
          tone: 'error'
        })
      }
    })
  }
  const directory = albumDirectoryHandle.value
  if (
    !directory ||
    !targets.length ||
    isCompatibleAlbum.value ||
    notesBlocked.value ||
    isAnyFileOperationBusy.value
  )
    return
  await operations.run('photo-favorites', async () => {
    try {
      const metadata = await savePhotoFavorites(
        directory,
        targets.map((photo) => ({ name: photo.name, favorite, expected: photo.favorite }))
      )
      for (const photo of targets) photo.favorite = metadata.photos[photo.name]?.favorite
    } catch (error) {
      showStatus({
        message:
          language.value === 'zh'
            ? '收藏未保存，原状态已保留。请检查目录权限或相册 JSON；文件有变化时请刷新相册后重试。'
            : 'Favorites were not saved; the previous state is retained. Check folder permissions or album JSON, and refresh the album if the file changed.',
        tone: 'error'
      })
      captureDiagnosticError(error, { module: 'album', action: 'photo-favorites' })
    } finally {
      if (directory === albumDirectoryHandle.value)
        albumNotes.value = await inspectAlbumNotes(directory)
    }
  })
}
function toggleFavorite(id: string) {
  return setAlbumFavorites(
    photos.value.filter((photo) => photo.id === id),
    !favoriteIds.value.has(id)
  )
}
const { refreshAlbum, scheduleFocusRefresh, invalidatePendingRefreshes, suppressNextFocusRefresh } =
  useDirectoryRefresh({
    directory: () => albumDirectoryHandle.value,
    photos: () => photos.value,
    blocked: () =>
      isAnyFileOperationBusy.value || confirmDialog.value.visible || isOutfitEditorVisible.value,
    editorOpen: () => isOutfitEditorVisible.value,
    refreshingMessage: () =>
      activeView.value === 'outfits' ? outfitLocale.value.updating : locale.value.topBar.refreshing,
    locale,
    activeOperation,
    publishStatus,
    createErrorStatus,
    apply: applyRefreshResult,
    refreshCollections: async () => {
      if (activeView.value === 'outfits') await updateOutfitLibrary(false, false)
      else await refreshOutfitSummary()
      cameraWorkspaceRef.value?.refreshMetadata()
    }
  })

const {
  restoreSavedDirectory,
  resumeSavedDirectory,
  chooseDirectory,
  canRestoreDirectory,
  chooseGameDirectory,
  restoreDirectoryAccess,
  switchGameAccount,
  forgetDirectoryRestore
} = useDirectorySession({
  language,
  updateLoadingNotice,
  activeOperation,
  isAnyFileOperationBusy,
  publishStatus,
  locale,
  directoryState,
  gameAlbum,
  authorizedGameDirectory,
  replaceAlbum,
  createErrorStatus
})

const gameDirectoryActionLabel = computed(() =>
  canRestoreDirectory.value || hasX6GameAuthorization.value
    ? gameAlbumText.value.reselect
    : gameAlbumText.value.authorize
)

/** 用户点击时同步打开选择器，避免选择过程触发焦点刷新。 */
function chooseCompatibleAlbum() {
  if (isAnyFileOperationBusy.value) return
  suppressNextFocusRefresh.value = true
  if (compatibleAlbumInput.value) {
    compatibleAlbumInput.value.value = ''
    compatibleAlbumInput.value.click()
  }
}
async function recoverNotes(choice: string | null) {
  const directory = albumDirectoryHandle.value,
    snapshot = albumNotes.value
  if (!directory || !snapshot || isCompatibleAlbum.value || isAnyFileOperationBusy.value) return
  const zh = language.value === 'zh'
  if (
    !(await openConfirmDialog({
      title: zh ? '确认处理相册备注' : 'Confirm album notes recovery',
      message: choice
        ? zh
          ? '将先备份现有正式文件，再从所选副本恢复备注。'
          : 'Back up the current file and restore notes from the selected copy.'
        : zh
          ? '保留当前正式版本，备份有差异的待提交文件。'
          : 'Keep the current version and back up the differing pending copy.',
      confirmLabel: zh ? '确认' : 'Confirm',
      tone: 'warning'
    }))
  )
    return
  if (directory !== albumDirectoryHandle.value || isAnyFileOperationBusy.value) return
  activeOperation.value = 'loading'
  let failed = false,
    cleanupPending = false
  try {
    ;({ cleanupPending } = await recoverAlbumNotes(directory, snapshot, choice))
  } catch {
    failed = true
  } finally {
    activeOperation.value = null
  }
  await refreshAlbum(false)
  if (cleanupPending)
    showStatus({
      message: zh
        ? '正式备注文件已验证，待提交副本暂未清理。'
        : 'Notes verified. The pending copy could not be removed.',
      tone: 'warning'
    })
  if (failed)
    showStatus({
      message: zh
        ? '备注处理未完成。请检查文件和权限，再重新读取相册。'
        : 'Notes recovery did not finish. Check the files and permissions and reopen the album.',
      tone: 'warning'
    })
}

async function openMeowStarAlbum(session: MeowSession, rows: MeowPhoto[]) {
  if (isAnyFileOperationBusy.value) return
  const previous = photos.value
  await operations.waitForPending()
  if (appDisposed || photos.value !== previous || isAnyFileOperationBusy.value) return
  if (!session.scope.directory && !session.scope.accountUid) {
    const allRows = rows
    const uid = session.catalogue
      .map((p) => p.accountUid)
      .filter(Boolean)
      .sort()[0]
    if (!uid) {
      showStatus({ message: '未找到可读取的账号，请先在喵星图扫描高画质相册。', tone: 'info' })
      return
    }
    const catalogue = session.catalogue
    session = session.withScope({ accountUid: uid, albumKey: '' })
    session.catalogue = catalogue
    rows = allRows.filter((p) => p.accountUid === uid)
  }
  resetLoadedAlbumState()
  albumDirectoryHandle.value = null
  isCompatibleAlbum.value = true
  meowSession.value = session
  directoryState.value = {
    type: 'selected',
    name: session.scope.directory?.name ?? '喵星图相册'
  }
  activeView.value = 'all'
  albumNoteDialogRef.value?.reset()
  meowStarVisible.value = false
  try {
    localStorage.setItem(
      'nikkicube.meow.connection',
      JSON.stringify({ base: session.base, scope: session.scope })
    )
  } catch {}
  await readMeowAlbum(session, rows, 'open')
}

function cancelCompatibleAlbum() {
  suppressNextFocusRefresh.value = false
}
async function loadCompatibleAlbum(event: Event) {
  suppressNextFocusRefresh.value = false
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length || isAnyFileOperationBusy.value) return
  activeOperation.value = 'loading'
  try {
    const result = await readCompatibleAlbum(files)
    if (!result.photos.length) {
      showStatus({ message: compatibleMessages.value.empty, tone: 'warning' })
      return
    }
    await operations.waitForPending()
    if (appDisposed) return
    try {
      localStorage.removeItem('nikkicube.meow.connection')
    } catch {}
    resetLoadedAlbumState()
    albumDirectoryHandle.value = null
    isCompatibleAlbum.value = true
    directoryState.value = { type: 'selected', name: result.directoryName }
    photos.value = result.photos
    albumNotes.value = result.notes
    activeView.value = 'all'
    albumNoteDialogRef.value?.reset()
    writeLocalStorage(ALBUM_ACCESS_MODE_KEY, 'compatible')
  } catch (error) {
    publishStatus(createErrorStatus(error, { type: 'readFailed' }))
  } finally {
    if (activeOperation.value === 'loading') activeOperation.value = null
  }
}

async function downloadCompatiblePhotos(source: PhotoItem[]) {
  activeOperation.value = 'exporting-photos'
  beginPhotoTransfer('export', locale.value.selectionBar.exportPhotos)
  showPreparedPhotoTransfer(source.length)
  const controller = createPhotoTransferController()
  const downloads: File[] = []
  try {
    await exportCompatiblePhotos(
      source,
      controller.signal,
      (file) => {
        downloads.push(file)
        requestBlobDownload(file.name, file)
      },
      (completed) => {
        updatePhotoTransferProgress({
          completed,
          total: source.length,
          succeeded: completed,
          failedNames: [],
          cancelled: false
        })
      }
    )
    markPhotoTransferCompleted()
    showStatus({
      message: compatibleMessages.value.exported,
      tone: 'success',
      downloadFiles: downloads
    })
  } catch (error) {
    if (controller.signal.aborted) {
      updatePhotoTransferProgress({
        completed: photoTransfer.completed,
        total: source.length,
        succeeded: photoTransfer.succeeded,
        failedNames: [],
        cancelled: true
      })
    } else {
      markPhotoTransferCompleted()
      publishStatus(createErrorStatus(error, { type: 'readFailed' }))
    }
    if (downloads.length)
      showStatus({
        message: compatibleMessages.value.exported,
        tone: 'info',
        downloadFiles: downloads
      })
  } finally {
    if (activeOperation.value === 'exporting-photos') activeOperation.value = null
    clearPhotoTransferController()
  }
}

/** 清除页面内已加载的相册和选择状态。参数：无。 */
function resetLoadedAlbumState() {
  meowSession.value = null
  gameAlbum.value = null
  photoFavoritesOnly.value = false
  albumNotes.value = undefined
  invalidatePendingRefreshes()
  photoActionParsing.cancel()
  actionInfo.value = new Map()
  replacePhotos([])
  selectedOutfitIds.value = new Set()
  trashSelectedIds.value = new Set()
  currentPreview.value = null
  editingOutfit.value = null
  isOutfitEditorVisible.value = false
  isOutfitGuideVisible.value = false
}

/** 清除保存的目录授权和当前页面状态。参数：无。 */
async function clearDirectory() {
  try {
    localStorage.removeItem('nikkicube.meow.connection')
  } catch {}
  if (isAnyFileOperationBusy.value) return
  try {
    await clearSavedAlbumDirectoryHandle()
  } catch (error) {
    publishStatus(createErrorStatus(error, { type: 'readFailed' }))
    return
  }
  resetLoadedAlbumState()
  forgetDirectoryRestore()
  albumDirectoryHandle.value = null
  isCompatibleAlbum.value = false
  removeLocalStorage(ALBUM_ACCESS_MODE_KEY)
  activeView.value = 'all'
  directoryState.value = { type: 'none' }
  publishStatus({ type: 'cleared' })
}

/** 标记搭配码界面不再自动弹出 X6Game 授权窗口。参数：无。 */
function dismissX6GameAutoPrompt() {
  isX6GameAutoPromptDismissed.value = true
  didCancelX6GameAutoPrompt.value = true
  if (!suppressLocalPersistence) writeLocalStorage(X6GAME_AUTO_PROMPT_DISMISSED_KEY, 'true')
  publishStatus({
    type: 'custom',
    message: locale.value.app.x6GameAuthorizationCancelledStatus,
    tone: 'info'
  })
}

/** 清除浏览器中的解析缓存。参数：无。 */
async function clearCache() {
  if (isAnyFileOperationBusy.value) return
  const confirmed = await openConfirmDialog({
    title: locale.value.app.clearCacheDialogTitle,
    message: '',
    sections: locale.value.app.clearCacheSections,
    tone: 'warning',
    confirmLabel: locale.value.topBar.clearCache,
    cancelLabel: locale.value.app.dialogCancel
  })
  if (!confirmed) return

  try {
    photoActionParsing.reset()
    await invalidateCacheWrites()
    await clearSavedParseCaches()
    publishStatus({
      type: 'custom',
      message: locale.value.app.clearCacheStatus,
      tone: 'success'
    })
  } catch (error) {
    publishStatus(createErrorStatus(error, { type: 'readFailed' }))
  }
}

/** 完整重置本站数据；提交后重新加载，统一释放模块状态并恢复各端默认入口。 */
async function clearData() {
  if (isAnyFileOperationBusy.value) return
  const confirmed = await openConfirmDialog({
    title: locale.value.app.clearDataDialogTitle,
    message: locale.value.app.clearDataFirstConfirmMessage,
    sections: locale.value.app.clearDataSections,
    consequence: locale.value.app.clearDataConsequence,
    tone: 'danger',
    confirmLabel: locale.value.app.clearDataConfirm,
    cancelLabel: locale.value.app.dialogCancel
  })
  if (!confirmed || isAnyFileOperationBusy.value) return

  let resetBaseline: Awaited<ReturnType<typeof browserBaseline>>
  try {
    resetBaseline = await browserBaseline()
  } catch (error) {
    publishStatus(createErrorStatus(error, { type: 'readFailed' }))
    return
  }
  const stillClear = () =>
    openConfirmDialog({
      title: language.value === 'zh' ? '仍然清除本站数据？' : 'Clear browser data anyway?',
      message:
        language.value === 'zh'
          ? '未备份的最新修改可能丢失。电脑上已保存的副本会保留，但不保证包含最新修改。'
          : 'Unbacked-up edits may be lost. Existing computer copies are preserved, but may not include the latest edits.',
      tone: 'danger',
      confirmLabel: language.value === 'zh' ? '仍然清除' : 'Clear anyway',
      cancelLabel: locale.value.app.dialogCancel
    })
  try {
    if (await pendingEnabledBackups()) {
      const first = await openConfirmDialog({
        title: language.value === 'zh' ? '还有待备份修改' : 'Backup changes are pending',
        tone: 'warning',
        message:
          language.value === 'zh'
            ? '是否先尝试完成电脑备份？未完成的最新修改在清除浏览器后无法找回。'
            : 'Try completing the computer backup first? Pending edits cannot be recovered after clearing the browser.',
        confirmLabel: language.value === 'zh' ? '先尝试备份' : 'Try backup first',
        cancelLabel: language.value === 'zh' ? '暂不备份' : 'Not now'
      })
      const backedUp = first && (await flushBackupsBeforeReset())
      if (!backedUp) {
        resetBaseline = await browserBaseline()
        if (!(await stillClear())) return
      }
    }
  } catch {
    resetBaseline = await browserBaseline()
    if (!(await stillClear())) return
  }

  await operations.run('website-reset', async () => {
    suppressLocalPersistence = true
    let businessCleared = false
    let incomplete = false
    try {
      photoActionParsing.reset()
      photoParams.close()
      await invalidateCacheWrites()
      await pauseBackupsForBrowserReset(async () => {
        const failures = await clearSiteData(() => {
          businessCleared = true
        })
        incomplete = failures.length > 0
        for (const failure of failures)
          captureDiagnosticError(failure.error, {
            module: 'app',
            action: `clear-${failure.target}`
          })
      }, resetBaseline)
    } catch (error) {
      captureDiagnosticError(error, { module: 'app', action: 'clear-site-data' })
      incomplete = true
    } finally {
      if (!businessCleared) suppressLocalPersistence = false
    }
    if (!businessCleared) {
      publishStatus({ type: 'custom', message: locale.value.app.clearDataFailed, tone: 'error' })
      return
    }
    // 即使重载被延迟，旧页面也不能重新写入已清空的存储。
    activeOperation.value = 'loading'
    if (incomplete) {
      await openConfirmDialog({
        title: language.value === 'zh' ? '业务数据已清除' : 'Local records cleared',
        message:
          language.value === 'zh'
            ? '本地业务数据已清除，但部分浏览器设置、缓存或清理收尾未能完成。页面将重新加载。'
            : 'Local records were cleared, but some browser settings, caches or cleanup steps could not be cleared. The page will reload.',
        tone: 'warning',
        confirmLabel: language.value === 'zh' ? '重新加载' : 'Reload'
      })
    } else {
      publishStatus({ type: 'custom', message: locale.value.app.clearDataStatus, tone: 'success' })
    }
    location.reload()
  })
}

/**
 * 应用增量刷新结果并清理失效状态。
 * 参数：result 为文件系统扫描结果。
 */
async function rotatePreviewSource() {
  const photo = currentPreview.value
  if (!photo || isAnyFileOperationBusy.value) return
  const outfit = currentPreviewOutfit.value
  activeOperation.value = 'rotating-photo'
  try {
    if (activeView.value === 'outfits' && outfit?.image) {
      await rotateStoredPhoto('outfit', outfit.id, outfit.updatedAt)
      try {
        await reloadOutfitCollection()
      } catch {
        throw new Error('rotation_refresh')
      }
    } else if (activeView.value !== 'trash' && isAlbumPhoto(photo) && isDirectoryPhoto(photo)) {
      const file = await rotateDirectoryPhoto(photo)
      const replacement = {
        ...photo,
        url: null,
        fileSize: file.size,
        fileSizeText: formatFileSize(file.size),
        lastModified: file.lastModified
      }
      photos.value = photos.value.map((item) => (item.id === photo.id ? replacement : item))
      currentPreview.value = replacement
      releasePhotoUrl(photo)
    }
  } finally {
    activeOperation.value = null
  }
}

function applyRefreshResult(result: RefreshAlbumResult) {
  albumNotes.value = result.notes
  for (const photo of result.removedPhotos) releasePhotoUrl(photo)
  for (const photo of result.replacedPhotos) releasePhotoUrl(photo)
  photos.value = result.photos
  mergeRecentlyDeleted(result.recentlyDeleted)
  const validPhotoIds = new Set(photos.value.map((photo) => photo.id))
  selectedIds.value = new Set([...selectedIds.value].filter((id) => validPhotoIds.has(id)))
  // 收藏记录不随刷新裁剪：其他相册的收藏必须保留，本相册临时缺失的文件重新出现后收藏仍生效
  if (currentPreview.value) {
    const refreshedPreview = previewPhotos.value.find(
      (photo) => photo.id === currentPreview.value?.id
    )
    currentPreview.value = refreshedPreview ?? null
  }
}

const thumbnailKind = computed(() =>
  activeView.value === 'outfits' ? 'outfit' : activeView.value === 'home' ? 'home' : 'photo'
)
const thumbnailSizeKind = computed(() =>
  isCameraFavoritesView.value ? 'camera' : thumbnailKind.value
)
const isThumbnailSizeDisabled = computed(() => isArchiveView.value)
const displayedThumbnailSize = computed(() => thumbnailSizes.value[thumbnailSizeKind.value])

/** 比例与大小独立保存；固定卡片页面拒绝修改。 */
function changeThumbnailSize(size: ThumbnailSize) {
  if (!isThumbnailSizeDisabled.value) saveThumbnailSize(thumbnailSizeKind.value, size)
}

function changeThumbnailMode(mode: ThumbnailMode) {
  if (!isThumbnailModeDisabled.value) saveThumbnailMode(thumbnailKind.value, mode)
}

// X6Game 授权与搭配码流程
/** 获取或恢复当前相册对应的 X6Game 授权，用于自动读取游戏最新搭配码。参数：prompt 表示是否允许弹出授权说明（false 时也不弹系统目录选择器，未授权则静默跳过共享导入），autoPrompt 表示是否为搭配码界面自动触发。 */
async function ensureSharedOutfitSource(
  prompt: boolean,
  autoPrompt = prompt,
  forcePick = false
): Promise<SharedOutfitSource | null> {
  let cancelledPrompt = false
  const confirmAuthorization = async (message: string) => {
    const confirmed = await openConfirmDialog({
      title: locale.value.app.x6GameDirectoryDialogTitle,
      message,
      tone: 'info',
      confirmLabel: locale.value.app.dialogContinueAuthorization,
      cancelLabel: locale.value.app.dialogCancel
    })
    cancelledPrompt = !confirmed
    return confirmed
  }
  try {
    if (gameAlbum.value) {
      if (forcePick) {
        publishStatus({ type: 'custom', message: gameAlbumText.value.changeViaAlbum, tone: 'info' })
        return null
      }
      return { x6GameDirectory: gameAlbum.value.root }
    }
    const cached = authorizedGameDirectory.value
    if (!forcePick && cached) {
      if (await ensureReadWritePermission(cached, false)) return { x6GameDirectory: cached }
      if (authorizedGameDirectory.value === cached) authorizedGameDirectory.value = null
    }
    if (autoPrompt && isX6GameAutoPromptDismissed.value && !forcePick) return null
    // 后台不请求授权；进入模块时，不支持目录授权的设备静默跳过。
    if (!prompt || (autoPrompt && !supportsDirectoryAuthorization())) return null
    const directoryHandle = await pickStandaloneX6GameDirectory(locale.value.fileSystem, {
      forcePick,
      beforeRequestX6GamePermission: () =>
        confirmAuthorization(locale.value.fileSystem.restoreX6GamePermissionPrompt),
      beforePickX6GameDirectory: () =>
        forcePick || confirmAuthorization(locale.value.fileSystem.selectX6GameDirectoryPrompt)
    })
    authorizedGameDirectory.value = directoryHandle
    isX6GameAutoPromptDismissed.value = false
    didCancelX6GameAutoPrompt.value = false
    if (!suppressLocalPersistence) removeLocalStorage(X6GAME_AUTO_PROMPT_DISMISSED_KEY)
    return { x6GameDirectory: directoryHandle }
  } catch (error) {
    if (directoryTimeout(error)) {
      authorizedGameDirectory.value = null
      throw error
    }
    if (autoPrompt && (cancelledPrompt || isUserCancelledFilePicker(error)))
      dismissX6GameAutoPrompt()
    else if (prompt && !cancelledPrompt && !isUserCancelledFilePicker(error))
      showOutfitStorageError(error)
    return null
  }
}

let appDisposed = false
/**
 * 更新搭配码库。
 * 参数：announce 表示是否为用户明确触发，用户触发时立即显示“更新中”和完整结果；
 * 后台扫描无新增且无失败时保持静默。
 */
async function updateOutfitLibrary(announce = true, promptSharedAccess = announce) {
  if (
    appDisposed ||
    isAnyFileOperationBusy.value ||
    isOutfitEditorVisible.value ||
    confirmDialog.value.visible
  )
    return
  activeOperation.value = 'updating-outfits'
  if (announce) showOutfitStatus(outfitLocale.value.updating, 'info', true)
  try {
    didCancelX6GameAutoPrompt.value = false
    const result = await refreshOutfitLibrary(promptSharedAccess)
    if (didCancelX6GameAutoPrompt.value) return
    showOutfitRefreshResult(result, announce)
  } catch (error) {
    publishStatus(createErrorStatus(error, { type: 'readFailed' }))
  } finally {
    if (activeOperation.value === 'updating-outfits') activeOperation.value = null
  }
}

/** 切换相册视图并清空上个视图的选中状态（重复点击当前视图不清空）。参数：view 为目标视图；电脑端进入搭配码时按用户偏好显示操作指南。 */
function changeAlbumView(view: AlbumView) {
  void router.push(viewPaths[view])
}

// 导航与浏览器历史共用边界检查；页面位置只由路由保存。
const removeRouteGuard = router.beforeEach(async (to, from) => {
  if (navigationBusy.value) return false
  const view = to.meta.view as AlbumView | undefined
  const layoutView = view && viewForLayout(view)
  if (layoutView && layoutView !== view) return { path: viewPaths[layoutView], replace: true }
  if (view === 'trash' && meowSession.value) {
    await refreshMeowAlbum()
    return
  }
  if (view === 'trash' && isCompatibleAlbum.value) {
    showStatus({ message: compatibleMessages.value.trash, tone: 'info' })
    return false
  }
  if (
    compactLayout.value &&
    view &&
    ['resonance', 'wardrobe', 'makeup', 'animations'].includes(view) &&
    !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    archiveToolbarMotionDeadline.value = Date.now() + archiveMotionLoadDelay
    if (view === 'resonance' && ['wardrobe', 'makeup'].includes(String(from.meta.view))) {
      archiveToolbarClosing.value = true
      await new Promise((resolve) => setTimeout(resolve, 120))
      archiveToolbarClosing.value = false
      if (navigationBusy.value) return false
    }
  }
})
const removeRouteEffects = router.afterEach((to, from, failure) => {
  if (failure || to.path === from.path) return
  const view = to.meta.view as AlbumView | undefined
  currentPreview.value = null
  selectedIds.value = new Set()
  resetOutfitView()
  trashSelectedIds.value = new Set()
  if (view !== 'animations') loadAnimationOnEntry.value = false
  isOutfitGuideVisible.value =
    view === 'outfits' && !compactLayout.value && !isOutfitGuideDismissed.value
  if (view === 'all' || view === 'trash' || (view === 'landing' && !compactLayout.value)) {
    void startupReady.then(() => {
      if (!appDisposed && activeView.value === view && !meowSession.value)
        return resumeSavedDirectory()
    })
  }
  if (view === 'trash' && albumDirectoryHandle.value) void refreshAlbum(false)
  if (view === 'outfits') {
    if (initialOutfitScanStarted) void updateOutfitLibrary(false, true)
    else {
      promptX6GameOnInitialOutfitScan = true
      void ensureInitialOutfitScan()
    }
  } else promptX6GameOnInitialOutfitScan = false
})
onBeforeUnmount(() => {
  removeRouteGuard()
  removeRouteEffects()
})
onMounted(() => {
  const view = router.currentRoute.value.meta.view as AlbumView | undefined
  const layoutView = view && viewForLayout(view)
  if (layoutView && layoutView !== view) void router.replace(viewPaths[layoutView])
  else if (view === 'trash') void refreshAlbum(false)
})

/** 关闭搭配码操作指南。参数：dontShowAgain 表示后续进入模块时是否不再显示；同时同步本地偏好。 */
function closeOutfitGuide(dontShowAgain: boolean) {
  isOutfitGuideDismissed.value = dontShowAgain
  if (!suppressLocalPersistence) {
    if (dontShowAgain) writeLocalStorage(OUTFIT_GUIDE_DISMISSED_KEY, 'true')
    else removeLocalStorage(OUTFIT_GUIDE_DISMISSED_KEY)
  }
  isOutfitGuideVisible.value = false
}

/** 从更多菜单打开更新记录窗口。参数：无。 */
function openUpdateLog() {
  isUpdateLogVisible.value = true
}

/** 关闭更新记录时，保存当前版本或跨版本的提示偏好。 */
function closeUpdateLog(dismissal: boolean | 'forever') {
  updateLogDismissal.value = dismissal
  if (!suppressLocalPersistence) {
    writeLocalStorage(
      ABOUT_STATE_STORAGE_KEY,
      JSON.stringify({
        version: currentAboutVersion,
        dismissed: dismissal === true,
        dismissedForever: dismissal === 'forever'
      })
    )
  }
  isUpdateLogVisible.value = false
}

function openHelpAbout() {
  isHelpAboutVisible.value = true
}

function showPendingDataReminder() {
  if (
    appDisposed ||
    !pendingDataReminder.value ||
    isUpdateLogVisible.value ||
    isHelpAboutVisible.value ||
    isPrivacyPolicyVisible.value ||
    returnToUpdateLog.value
  )
    return
  pendingDataReminder.value = false
  isDataReminderVisible.value = true
}
function openDataReminder() {
  pendingDataReminder.value = false
  isDataReminderVisible.value = true
}
function closeDataReminder(dismissed: boolean) {
  isDataReminderDismissed.value = dismissed
  if (!suppressLocalPersistence) {
    if (dismissed) writeLocalStorage(DATA_REMINDER_DISMISSED_KEY, 'true')
    else removeLocalStorage(DATA_REMINDER_DISMISSED_KEY)
  }
  isDataReminderVisible.value = false
}
function closeHelpAbout() {
  isHelpAboutVisible.value = false
  // 从更新记录窗口跳来时，关闭帮助窗口后仍返回更新记录窗口。
  if (returnToUpdateLog.value) {
    returnToUpdateLog.value = false
    isUpdateLogVisible.value = true
  }
}

/** 从更新记录窗口跳转使用帮助：暂不结算更新记录的关闭状态，帮助关闭后返回。 */
function openHelpFromUpdateLog() {
  returnToUpdateLog.value = true
  isUpdateLogVisible.value = false
  isHelpAboutVisible.value = true
}

function handleHomeSchemeStatus(
  message: string,
  tone: StatusTone,
  downloadFiles?: File[],
  source = 'home-export'
) {
  showStatus({ message, tone, downloadFiles, ...(downloadFiles?.length ? { source } : {}) })
}

function confirmHomeSchemeAction(
  message: string,
  title = locale.value.homeScheme.title,
  confirmLabel = locale.value.app.dialogConfirm
): Promise<boolean> {
  return openConfirmDialog({
    title,
    message,
    tone: 'warning',
    confirmLabel,
    cancelLabel: locale.value.app.dialogCancel
  })
}

function showSummaryTag(tag: string) {
  searchQuery.value = ''
  changeOutfitFilter(tag ? `tag:${tag}` : 'uncategorized')
  isOutfitSummaryVisible.value = false
}

/** 打开搭配码解析窗口。参数：目标搭配方案或直接输入的搭配码；空值时忽略。 */
function openOutfitParse(target: OutfitItem | string) {
  const code = normalizeOutfitCode(typeof target === 'string' ? target : target.code)
  if (!code) return
  parsingOutfitCode.value = code
  const source =
    typeof target === 'string'
      ? outfits.value.find(
          (item) => normalizeOutfitCode(item.code).replace(/#$/, '') === code.replace(/#$/, '')
        )
      : target
  parsingOutfitImage.value = source?.image ? () => readPhotoBlob(source) : undefined
  isOutfitParseVisible.value = true
}

function closeOutfitParse() {
  const shouldReopenParseTools = reopenParseToolsAfterOutfitClose.value
  reopenParseToolsAfterOutfitClose.value = false
  isOutfitParseVisible.value = false
  parsingOutfitCode.value = ''
  parsingOutfitImage.value = undefined
  parseCodeInput.value = ''
  if (shouldReopenParseTools) isParseToolsVisible.value = true
}

function openParseTools() {
  isParseToolsVisible.value = true
}

function closeParseTools() {
  isParseToolsVisible.value = false
}

function parseToolsOutfitCode(code: string) {
  const normalizedCode = normalizeOutfitCode(code)
  if (!normalizedCode) return
  reopenParseToolsAfterOutfitClose.value = true
  closeParseTools()
  openOutfitParse(normalizedCode)
}

function openPhotoParams(photo: PhotoDisplayItem, share = false) {
  autoSharePhoto.value = share
  if (!isAlbumPhoto(photo)) return
  reopenParseToolsAfterPhotoClose.value = false
  return photoParams.openForPhoto(photo as PhotoItem)
}
async function parseHeaderCameraParams(input?: string) {
  const raw = (input ?? normalizedCameraParamsInput.value).trim()
  if (!raw) return
  reopenParseToolsAfterPhotoClose.value = true
  cameraParamsInput.value = ''
  closeParseTools()
  autoSharePhoto.value = false
  photoParams.openCameraParamsTool()
  await photoParams.parseRawCameraParams(raw)
}
function closePhotoParams() {
  const shouldReopenParseTools = reopenParseToolsAfterPhotoClose.value
  reopenParseToolsAfterPhotoClose.value = false
  photoParams.close()
  if (shouldReopenParseTools) isParseToolsVisible.value = true
}
async function copyRawCameraParams() {
  const raw = photoParamsResult.value?.rawCameraParams
  if (!raw) return
  if (await copyTextToClipboard(raw)) {
    showStatus({ message: locale.value.app.copySucceeded, tone: 'success' })
  } else showStatus({ message: locale.value.app.copyFailed(raw), tone: 'error' })
}

/** 关闭搭配码编辑窗口。参数：scan 表示关闭后是否自动重扫搭配码库；自动重扫属于后台行为，无变化时保持静默。 */
async function closeOutfitEditor(scan = true) {
  if (isSavingOutfit.value) return
  isOutfitEditorVisible.value = false
  editingOutfit.value = null
  if (!scan) return
  await updateOutfitLibrary(false)
}

function chooseOutfitBackup() {
  if (isAnyFileOperationBusy.value) return
  suppressNextFocusRefresh.value = true
  outfitImportInput.value?.click()
}

function openPhotoImportPicker() {
  if (!albumDirectoryHandle.value || isAnyFileOperationBusy.value) return
  suppressNextFocusRefresh.value = true
  photoImportInput.value?.click()
}

async function importAlbumPhotos(event: Event) {
  const input = event.target as HTMLInputElement
  suppressNextFocusRefresh.value = false
  const files = Array.from(input.files ?? [])
  input.value = ''
  const directory = albumDirectoryHandle.value
  if (!directory || !files.length || isAnyFileOperationBusy.value) return
  activeOperation.value = 'importing-photos'
  beginPhotoTransfer('import', locale.value.topBar.importPhotos)
  const controller = createPhotoTransferController()
  closeStatusNotice()
  try {
    const prepared = await preparePhotoTransfer(directory, { kind: 'import', files })
    showPreparedPhotoTransfer(prepared.jobs.length)
    await runPhotoTransfer(directory, prepared, {
      signal: controller.signal,
      onProgress: updatePhotoTransferProgress
    })
    markPhotoTransferCompleted()
    const refreshed = await refreshAlbumDirectory(directory, photos.value, {
      requestPermission: false,
      messages: locale.value.fileSystem
    })
    applyRefreshResult(refreshed)
  } catch (error) {
    markPhotoTransferCompleted()
    publishStatus(createErrorStatus(error, { type: 'readFailed' }))
  } finally {
    if (activeOperation.value === 'importing-photos') activeOperation.value = null
    clearPhotoTransferController()
  }
}

async function pickPhotoExportDirectory(): Promise<FileSystemDirectoryHandle | null> {
  if (!window.showDirectoryPicker || !albumDirectoryHandle.value)
    throw new Error(locale.value.fileSystem.unsupportedBrowser)
  const directory = await window.showDirectoryPicker({
    id: 'infinity-nikki-photo-export',
    mode: 'readwrite',
    startIn: 'downloads'
  })
  const album = albumDirectoryHandle.value
  if (await isProtectedAlbumDirectory(album, directory))
    throw new Error(locale.value.app.exportTargetInvalid)
  return directory
}

async function exportAlbumPhotos(targets: PhotoItem[], allPhotos = false) {
  const source = allPhotos ? photos.value : targets
  if (!source.length || isAnyFileOperationBusy.value) return
  if (isCompatibleAlbum.value) return downloadCompatiblePhotos(source)
  let directory: FileSystemDirectoryHandle
  try {
    const picked = await pickPhotoExportDirectory()
    if (!picked) return
    directory = picked
  } catch (error) {
    publishStatus(createErrorStatus(error, { type: 'readFailed' }))
    return
  }

  activeOperation.value = 'exporting-photos'
  beginPhotoTransfer(
    'export',
    allPhotos ? locale.value.topBar.exportAllPhotos : locale.value.selectionBar.exportPhotos
  )
  const controller = createPhotoTransferController()
  closeStatusNotice()
  try {
    const prepared = await preparePhotoTransfer(directory, { kind: 'export', photos: source })
    showPreparedPhotoTransfer(prepared.jobs.length)
    const result = await runPhotoTransfer(directory, prepared, {
      signal: controller.signal,
      onProgress: updatePhotoTransferProgress
    })
    markPhotoTransferExportResult(result.succeededPhotos, result.cancelled)
    if (result.cancelled) {
      return
    }
  } catch (error) {
    markPhotoTransferCompleted()
    publishStatus(createErrorStatus(error, { type: 'readFailed' }))
  } finally {
    if (activeOperation.value === 'exporting-photos') activeOperation.value = null
    clearPhotoTransferController()
  }
}

function cancelPhotoTransfer() {
  cancelPhotoTransferRequest()
}

async function closePhotoTransfer() {
  if (photoTransfer.phase === 'running' || photoTransfer.phase === 'preparing') return
  const succeededPhotos = takePhotoTransferMovePending()
  if (isCompatibleAlbum.value || !succeededPhotos?.length) return
  await moveExportedPhotosToTrash(succeededPhotos)
}

/** 将当前普通视图的选中照片移到最近删除。参数：无。 */
function disconnectMeowAlbum() {
  try {
    localStorage.removeItem('nikkicube.meow.connection')
  } catch {}
  resetLoadedAlbumState()
  isCompatibleAlbum.value = false
  directoryState.value = { type: 'none' }
  activeView.value = 'all'
}
async function restoreMeowConnection() {
  await startupReady
  if (compactLayout.value || appDisposed || meowSession.value || isAnyFileOperationBusy.value)
    return
  try {
    const saved = JSON.parse(localStorage.getItem('nikkicube.meow.connection') || 'null')
    if (
      !saved ||
      typeof saved.base !== 'string' ||
      typeof saved.scope?.accountUid !== 'string' ||
      typeof saved.scope?.albumKey !== 'string'
    )
      return
    if (
      saved.scope.directory &&
      (typeof saved.scope.directory.id !== 'string' ||
        typeof saved.scope.directory.name !== 'string')
    )
      throw new Error('独立相册连接无效')
    const scope = {
      accountUid: saved.scope.directory ? '' : saved.scope.accountUid,
      albumKey: '',
      ...(saved.scope.directory ? { directory: saved.scope.directory } : {})
    }
    let session = createMeowSession(saved.base, undefined, scope)
    const initialAlbum = photos.value
    let rows
    try {
      rows = await session.list('all')
    } catch {
      const base = await discoverMeowService(new AbortController().signal)
      session = createMeowSession(base, undefined, scope)
      rows = await session.list('all')
    }
    if (photos.value !== initialAlbum) return
    if (appDisposed || meowSession.value || isAnyFileOperationBusy.value) return
    await openMeowStarAlbum(session, rows)
  } catch {
    showStatus({ message: '上次的喵星图连接暂不可用，请启动服务后重新连接。', tone: 'info' })
  }
}
function meowAutoRefreshBlocked(afterOperation = false) {
  return !!(
    (meowCleanupVisible.value && !afterOperation) ||
    (isAnyFileOperationBusy.value &&
      !(afterOperation && activeOperation.value === 'trash' && !meowBatchController.value)) ||
    confirmDialog.value.visible ||
    albumNoteDialogRef.value?.visible
  )
}
const meowFocusScan = useMeowFocusScan({
  session: meowSession,
  blocked: meowAutoRefreshBlocked,
  refresh: () => refreshMeowAlbum(),
  onError: (error) => publishStatus(createErrorStatus(error, { type: 'readFailed' }))
})
const meowRefresh = useMeowRefresh({
  session: meowSession,
  blocked: (afterOperation) => meowAutoRefreshBlocked(afterOperation) || meowFocusScan.isScanning(),
  refresh: (session, afterOperation) =>
    readMeowAlbum(session, undefined, afterOperation ? 'none' : 'refresh')
})
useMeowEvents({
  session: meowSession,
  onChange: () => {
    void meowRefresh.request()
  }
})
const revealingMeowPhoto = ref(false)
async function revealMeowPhoto() {
  const photo = currentPreview.value
  const session = meowSession.value
  if (
    !photo ||
    !isAlbumPhoto(photo) ||
    photo.source !== 'file' ||
    !photo.meowStar ||
    !session ||
    revealingMeowPhoto.value ||
    isAnyFileOperationBusy.value
  )
    return
  revealingMeowPhoto.value = true
  try {
    const result = await session.operation('reveal', [photo.meowStar.mediaId])
    if (result?.revealed !== true)
      throw new Error(mobileText('未能定位原文件', 'Could not locate the original file'))
  } catch (error) {
    showStatus({ message: error instanceof Error ? error.message : String(error), tone: 'error' })
  } finally {
    revealingMeowPhoto.value = false
  }
}
function refreshMeowAlbum(afterOperation = false) {
  return meowRefresh.request(afterOperation)
}
async function readMeowAlbum(
  session: MeowSession,
  prefetched?: MeowPhoto[],
  notice: 'refresh' | 'open' | 'none' = 'refresh'
): Promise<boolean> {
  if (notice === 'open') updateLoadingNotice('meow-refresh', locale.value.app.readingStatus)
  try {
    const allRows = prefetched ?? (await session.list('all'))
    if (
      appDisposed ||
      meowSession.value !== session ||
      (isAnyFileOperationBusy.value &&
        !(notice === 'none' && activeOperation.value === 'trash' && !meowBatchController.value)) ||
      albumNoteDialogRef.value?.visible
    ) {
      return appDisposed || meowSession.value !== session
    }
    const rows = allRows.filter((p) => !p.deleted)
    const deleted = session.trashSnapshots(allRows.filter((p) => p.deleted))
    const items = rows.filter((p) => !p.missing && !p.corrupted).map((p) => session.snapshot(p))
    meowCatalogue.value = session.catalogue
    // Reuse unchanged records so refresh does not discard loaded images or selection.
    const old = new Map(photos.value.map((p) => [p.id, p]))
    const nextIds = new Set(items.map((p) => p.id))
    const addedCount = items.filter((p) => !old.has(p.id)).length
    const removedCount = photos.value.filter((p) => !nextIds.has(p.id)).length
    const next = items.map((item) => {
      const existing = old.get(item.id)
      if (
        existing &&
        existing.name === item.name &&
        existing.lastModified === item.lastModified &&
        existing.fileSize === item.fileSize
      ) {
        existing.note = item.note
        existing.favorite = item.favorite
        old.delete(item.id)
        return existing
      }
      return item
    })
    for (const item of old.values()) releasePhotoUrl(item)
    if (
      next.length !== photos.value.length ||
      next.some((photo, index) => photo !== photos.value[index])
    )
      photos.value = next
    const oldTrash = new Map(recentlyDeleted.value.map((p) => [p.id, p]))
    const mergedTrash = deleted.map((item) => {
      const existing = oldTrash.get(item.id)
      if (
        existing &&
        existing.name === item.name &&
        existing.lastModified === item.lastModified &&
        existing.size === item.size
      ) {
        Object.assign(existing, {
          note: item.note,
          favorite: item.favorite,
          deletedAt: item.deletedAt
        })
        oldTrash.delete(item.id)
        return existing
      }
      return item
    })
    for (const item of oldTrash.values()) releasePhotoUrl(item)
    recentlyDeleted.value = mergedTrash
    const valid = new Set(next.map((p) => p.id))
    selectedIds.value = new Set([...selectedIds.value].filter((id) => valid.has(id)))
    trashSelectedIds.value = new Set(
      [...trashSelectedIds.value].filter((id) => deleted.some((p) => p.id === id))
    )
    if (currentPreview.value)
      currentPreview.value =
        (activeView.value === 'trash' ? mergedTrash : next).find(
          (p) => p.id === currentPreview.value?.id
        ) ?? null
    if (notice === 'open')
      publishStatus({ type: 'success', count: next.length, prefix: 'read', suffix: 'remembered' })
    else if (notice === 'refresh') {
      const status = albumRefreshStatus(locale.value, addedCount, removedCount, false)
      if (status) publishStatus(status)
    }
    return true
  } catch (error) {
    if (meowSession.value === session)
      publishStatus(createErrorStatus(error, { type: 'readFailed' }))
    return true
  } finally {
    if (meowSession.value === session) updateLoadingNotice('meow-refresh', null)
  }
}
const meowBatchController = shallowRef<AbortController | null>(null)
async function runMeowTrash(
  action: 'trash' | 'restore' | 'permanent-delete',
  targets: PhotoItem[]
) {
  const session = meowSession.value
  if (!session || !targets.length || isAnyFileOperationBusy.value) return
  if (meowRefresh.isReading()) {
    showStatus({ message: '正在刷新，请稍后操作', tone: 'info' })
    return
  }
  const ids = targets.map((p) => (p.source === 'file' ? p.meowStar?.mediaId : undefined))
  if (ids.some((id) => !id)) return
  if (
    action !== 'restore' &&
    !(await openConfirmDialog({
      title: action === 'trash' ? '移入喵星图回收站' : '彻底删除选中照片',
      message:
        action === 'trash'
          ? `将当前范围内 ${ids.length} 张照片从图库隐藏？原文件仍保留。`
          : `处理当前范围内 ${ids.length} 张真实照片文件，默认移入系统回收站。成功后不能在喵星图恢复；宿主还会按自身规则处理同图衍生副本。仅提交当前范围的选中记录，不调用全库清空。`,
      tone: 'warning',
      confirmLabel: '确认'
    }))
  )
    return
  if (meowSession.value !== session || isAnyFileOperationBusy.value) return
  activeOperation.value = 'trash'
  meowBatchController.value = new AbortController()
  publishStatus({
    type: 'custom',
    message:
      action === 'trash'
        ? locale.value.app.movingPhotosToTrash
        : action === 'restore'
          ? locale.value.app.restoringPhotos
          : locale.value.app.permanentlyDeletingPhotos,
    tone: 'info',
    loading: true
  })
  try {
    await session.batch(action, ids as number[], undefined, meowBatchController.value.signal)
    publishStatus({
      type: 'custom',
      message:
        action === 'trash'
          ? locale.value.trash.movedStatus(ids.length, [])
          : action === 'restore'
            ? locale.value.trash.restoredStatus(ids.length, [])
            : `已从喵星图彻底删除 ${ids.length} 张照片，原文件由宿主按系统回收站规则处理。`,
      tone: 'success'
    })
  } catch (error) {
    publishStatus(createErrorStatus(error, { type: 'readFailed' }))
  } finally {
    meowBatchController.value = null
    if (meowSession.value === session) await refreshMeowAlbum(true)
    if (activeOperation.value === 'trash') activeOperation.value = null
  }
}
async function deleteMeowStarPhotos(targets: PhotoItem[]) {
  await runMeowTrash('trash', targets)
}
async function deleteSelectedPhotos() {
  if (meowSession.value) return deleteMeowStarPhotos(scopedSelectedPhotos.value)
  await movePhotosToTrash(scopedSelectedPhotos.value)
}
async function deleteAllTrash() {
  if (meowSession.value) return runMeowTrash('permanent-delete', recentlyDeleted.value)
  return deleteLocalTrash()
}

/** 将当前预览照片移到最近删除。参数：无。 */
async function deleteCurrentPreview() {
  if (currentPreview.value?.trashViaMeowStar)
    return deleteMeowStarPhotos([currentPreview.value as PhotoItem])
  if (
    !currentPreview.value ||
    !('fileHandle' in currentPreview.value) ||
    activeView.value === 'trash'
  )
    return
  await movePhotosToTrash([currentPreview.value as PhotoItem], true)
}

/** 恢复当前选中的最近删除照片。参数：无。 */
async function restoreSelectedTrash() {
  if (meowSession.value)
    return runMeowTrash(
      'restore',
      recentlyDeleted.value.filter((p) => trashSelectedIds.value.has(p.id))
    )
  await restoreTrashPhotos(
    recentlyDeleted.value.filter((photo) => trashSelectedIds.value.has(photo.id))
  )
}

/** 永久删除当前选中的最近删除照片。参数：无。 */
async function permanentlyDeleteSelectedTrash() {
  if (meowSession.value)
    return runMeowTrash(
      'permanent-delete',
      recentlyDeleted.value.filter((p) => trashSelectedIds.value.has(p.id))
    )
  await permanentlyDeleteTrashPhotos(
    recentlyDeleted.value.filter((photo) => trashSelectedIds.value.has(photo.id))
  )
}

/** 恢复当前最近删除预览照片。参数：无。 */
async function restoreCurrentTrashPreview() {
  if (meowSession.value && currentPreview.value && activeView.value === 'trash')
    return runMeowTrash('restore', [currentPreview.value as PhotoItem])
  if (!currentPreview.value || activeView.value !== 'trash') return
  await restoreTrashPhotos([currentPreview.value as RecentlyDeletedPhoto], true)
}

/** 永久删除当前最近删除预览照片。参数：无。 */
async function permanentlyDeleteCurrentTrashPreview() {
  if (meowSession.value && currentPreview.value && activeView.value === 'trash')
    return runMeowTrash('permanent-delete', [currentPreview.value as PhotoItem])
  if (!currentPreview.value || activeView.value !== 'trash') return
  await permanentlyDeleteTrashPhotos([currentPreview.value as RecentlyDeletedPhoto], {
    keepPreviewOpen: true
  })
}

/** 跳转到指定日期。参数：dateKey 为日期键。 */
function scrollToDate(dateKey: string) {
  mobileFiltersOpen.value = false
  document.getElementById(`date-${dateKey}`)?.scrollIntoView({ block: 'start' })
}

function scrollToAction(actionKey: string) {
  mobileFiltersOpen.value = false
  document.getElementById(`action-${actionKey}`)?.scrollIntoView({ block: 'start' })
}

/** 将侧栏中选中的套装定位到对应共鸣记录卡片。 */
function scrollToResonanceRecord(recordId: string) {
  mobileFiltersOpen.value = false
  document.getElementById(`resonance-record-${recordId}`)?.scrollIntoView({ block: 'start' })
}

function togglePhotoGroup(photoIds: string[]) {
  const next = new Set(selectedIds.value)
  const selected = photoIds.length > 0 && photoIds.every((id) => next.has(id))
  for (const id of photoIds) selected ? next.delete(id) : next.add(id)
  selectedIds.value = next
}

/** 更新左侧栏顶部偏移。参数：无。 */
function updateSidebarStickyOffset() {
  const topBarElement = document.querySelector<HTMLElement>('.app-header')
  if (!appShellRef.value || !topBarElement) return
  appShellRef.value.style.setProperty(
    '--sidebar-sticky-top',
    `${Math.ceil(topBarElement.getBoundingClientRect().height) + 10}px`
  )
}

// 生命周期
let startupReady: Promise<unknown> = Promise.resolve()
let initialOutfitScanStarted = false
let promptX6GameOnInitialOutfitScan = false
const isStartupNoticeVisible = computed(
  () =>
    isUpdateLogVisible.value ||
    isHelpAboutVisible.value ||
    isPrivacyPolicyVisible.value ||
    isDataReminderVisible.value ||
    pendingDataReminder.value
)

async function ensureInitialOutfitScan() {
  await startupReady
  if (
    appDisposed ||
    activeView.value !== 'outfits' ||
    initialOutfitScanStarted ||
    isAnyFileOperationBusy.value ||
    confirmDialog.value.visible
  )
    return
  const prompt =
    promptX6GameOnInitialOutfitScan &&
    !hasX6GameAuthorization.value &&
    !isX6GameAutoPromptDismissed.value &&
    supportsDirectoryAuthorization()
  if (prompt && isStartupNoticeVisible.value) return
  initialOutfitScanStarted = true
  await updateOutfitLibrary(false, prompt)
}

watch(
  [isStartupNoticeVisible, isAnyFileOperationBusy, () => confirmDialog.value.visible],
  () => {
    if (promptX6GameOnInitialOutfitScan && !initialOutfitScanStarted) void ensureInitialOutfitScan()
  },
  { flush: 'post' }
)
onMounted(() => {
  promptX6GameOnInitialOutfitScan = activeView.value === 'outfits'
  activeOperation.value = 'loading'
  // 计数与收藏独立读取；目录恢复只更新相册。
  void updateHomeSchemeCount().catch((error) => {
    if (!appDisposed)
      captureDiagnosticError(error, { module: 'home-schemes', action: 'load-count' })
    if (!appDisposed)
      publishStatus({
        type: 'custom',
        message: locale.value.homeScheme.operationFailed,
        tone: 'error'
      })
  })
  const collectionReady = refreshOutfitCollection().catch((error) => {
    if (!appDisposed) showOutfitStorageError(error)
  })
  const directoryReady = restoreSavedDirectory(
    activeView.value === 'all' ||
      activeView.value === 'trash' ||
      (activeView.value === 'landing' && !compactLayout.value)
  )
  startupReady = Promise.allSettled([collectionReady, directoryReady])
  if (!updateLogDismissal.value) isUpdateLogVisible.value = true
  else showPendingDataReminder()
  // 重型游戏目录扫描推迟到首次进入搭配码，避免打开其他模块时争用 I/O。
  void ensureInitialOutfitScan()
  nextTick(() => {
    updateSidebarStickyOffset()
    const topBarElement = document.querySelector<HTMLElement>('.app-header')
    if (!topBarElement || typeof ResizeObserver === 'undefined') return
    topBarResizeObserver = new ResizeObserver(updateSidebarStickyOffset)
    topBarResizeObserver.observe(topBarElement)
  })
  window.addEventListener('resize', updateSidebarStickyOffset)
  window.addEventListener('nuan-directory-restored', refreshAfterDirectoryRestore)
  window.addEventListener('focus', scheduleFocusRefresh)
  void restoreMeowConnection()
  document.addEventListener('visibilitychange', scheduleFocusRefresh)
})

onBeforeUnmount(() => {
  appDisposed = true
  invalidatePendingRefreshes()
  disposeStatusNotice()
  topBarResizeObserver?.disconnect()
  window.removeEventListener('resize', updateSidebarStickyOffset)
  window.removeEventListener('nuan-directory-restored', refreshAfterDirectoryRestore)
  window.removeEventListener('focus', scheduleFocusRefresh)
  document.removeEventListener('visibilitychange', scheduleFocusRefresh)
})
/** 关闭顶部菜单后打开全部数据导入，保持两个操作的执行顺序。 */
function importAllDataFromMenu() {
  topBarRef.value?.closeMenus()
  allDataBackupRef.value?.chooseImport()
}
</script>

<template>
  <button
    v-if="meowBatchController"
    class="meow-cancel-operation"
    @click="meowBatchController?.abort()"
    >停止后续批次（已发送的操作会继续完成）</button
  >
  <Transition name="confirm-dialog">
    <MeowStarAlbumDialog
      v-if="meowStarVisible && !compactLayout"
      :initial-mode="meowEntryMode"
      :session="meowSession"
      :account-label="gameAccountLabel"
      :load-profile="loadGameAlbumProfile"
      @close="meowStarVisible = false"
      @open-album="openMeowStarAlbum"
    />
  </Transition>
  <div
    ref="appShellRef"
    class="app-shell"
    :class="{ 'is-homepage-shell': activeView === 'landing' && !compactLayout }"
  >
    <div
      v-if="activeView === 'landing' && !compactLayout"
      id="home-wallpaper-layer"
      aria-hidden="true"
    ></div>
    <SkeletonSweep global />
    <PageScrollbar
      :label="language === 'zh' ? '页面滚动' : 'Page scroll'"
      :back-to-top-label="language === 'zh' ? '返回顶部' : 'Back to top'"
    />
    <TopBar
      ref="topBarRef"
      :meow-mode="!!meowSession"
      :meow-busy="isAnyFileOperationBusy || meowScopeSwitching"
      @meow-action="handleMeowAction"
      :active-view="activeView"
      :directory-name="
        isCompatibleAlbum && !meowSession
          ? `${directoryName} · ${compatibleMessages.readOnly}`
          : directoryName
      "
      :is-loading="isLoading || activeOperation === 'all-data-backup'"
      :backup-disabled="allBackupDisabled"
      :has-backup-data="hasBackupData"
      :is-deleting="isDeleting || isTrashBusy"
      :has-album-directory="hasAlbum"
      :game-album-uid="albumAccountUid"
      :load-profile="loadGameAlbumProfile"
      :profile-page="profilePage"
      :game-album-profile="gameAlbumProfile"
      :can-restore-directory="canRestoreDirectory && !isCompatibleAlbum"
      :game-directory-action-label="gameDirectoryActionLabel"
      :thumbnail-mode="displayedThumbnailMode"
      :thumbnail-mode-disabled="isThumbnailModeDisabled"
      :thumbnail-size="displayedThumbnailSize"
      :thumbnail-size-disabled="isThumbnailSizeDisabled"
      :thumbnail-mode-options="thumbnailModeOptions"
      :theme-mode="themeMode"
      :mobile-nav-style="mobileNavStyle"
      :surface-style="surfaceStyle"
      @change-surface-style="setSurfaceStyle"
      @change-mobile-nav-style="setMobileNavStyle"
      :language="language"
      :messages="
        activeView === 'wardrobe'
          ? {
              ...locale.topBar,
              searchPlaceholder: mobileText('搜索服装名称或 ID', 'Search clothes by name or ID')
            }
          : activeView === 'makeup'
            ? {
                ...locale.topBar,
                searchPlaceholder: mobileText('搜索妆容名称或 ID', 'Search makeup by name or ID')
              }
            : locale.topBar
      "
      :search-query="searchQuery"
      @open-home="changeAlbumView('landing')"
      @open-profile="openMobileProfile"
      @choose-directory="chooseDirectory"
      @choose-game-directory="chooseGameDirectory"
      @restore-directory-access="restoreDirectoryAccess"
      @choose-compatible="chooseCompatibleAlbum"
      :compatible-label="compatibleMessages.open"
      :album-read-only="isCompatibleAlbum && (!meowSession || !!meowSession.scope.directory)"
      :read-only-hint="
        meowSession ? '独立相册不支持游戏专项清理' : compatibleMessages.writeDisabled
      "
      @clear-directory="clearDirectory"
      @open-cleanup="openCleanupDialog"
      @open-redeem-codes="isRedeemCodesVisible = true"
      @open-avatar-simulator="openAvatarSimulator"
      @edit-avatar-frame="openProfileAvatarEditor"
      @open-fortune-time="isFortuneTimeVisible = true"
      @open-parse-tools="openParseTools"
      @clear-cache="clearCache"
      @clear-data="clearData"
      @export-all-data="allDataBackupRef?.exportData()"
      @import-all-data="importAllDataFromMenu"
      @refresh-backup-availability="allDataBackupRef?.refreshAvailability()"
      @change-thumbnail-mode="changeThumbnailMode"
      @change-thumbnail-size="changeThumbnailSize"
      @toggle-language="toggleLanguage"
      @toggle-theme="toggleTheme"
      @open-update-log="openUpdateLog"
      @open-help-about="openHelpAbout"
      @open-privacy-policy="isPrivacyPolicyVisible = true"
      @open-data-reminder="openDataReminder"
      @update-search="searchQuery = $event"
    />

    <AllDataBackup
      ref="allDataBackupRef"
      :language="language"
      :disabled="allBackupDisabled"
      @availability="hasBackupData = $event"
      @busy="handleAllBackupBusy"
      @changed="refreshAfterAllImport"
      @status="
        (message, tone, loading, downloadFiles) =>
          showStatus({ message, tone, loading, downloadFiles, source: 'all-data-export' })
      "
    />
    <ArchiveCloudDialog
      :language="language"
      @notice="showStatus"
      @restored="refreshAfterArchiveSync"
    />

    <input
      ref="compatibleAlbumInput"
      data-testid="compatible-album-input"
      type="file"
      webkitdirectory
      multiple
      hidden
      @change="loadCompatibleAlbum"
      @cancel="cancelCompatibleAlbum"
    />
    <main
      class="album-layout"
      :class="{
        'is-homepage': activeView === 'landing' && !compactLayout,
        'without-album':
          !hasAlbum &&
          activeView !== 'backup' &&
          activeView !== 'landing' &&
          activeView !== 'outfits' &&
          activeView !== 'home' &&
          activeView !== 'resonance' &&
          activeView !== 'wardrobe' &&
          activeView !== 'makeup' &&
          activeView !== 'animations' &&
          !isCameraFavoritesView
      }"
    >
      <div class="sidebar-column">
        <div
          v-if="activeView === 'landing' && !compactLayout"
          class="home-sidebar-material material-surface"
          aria-hidden="true"
        ></div>
        <AlbumViewSwitcher
          class="desktop-navigation"
          :active-view="activeView"
          :home-label="mobileText('主页', 'Home')"
          :all-count="photos.length"
          :outfits-count="outfitCount"
          :home-schemes-count="homeSchemesCount"
          :backup-status="directoryBackupStatus"
          :backup-label="mobileText('数据备份', 'Data backup')"
          :resonance-label="locale.viewNav.resonance"
          :favorite-count="cameraFavoriteCodes.length"
          :favorite-count-text="`${cameraFavoriteCodes.length} ${language === 'zh' ? '项' : 'items'}`"
          :outfit-label="outfitLocale.viewName"
          :disabled="navigationBusy"
          :messages="locale.viewNav"
          @change-view="changeAlbumView"
        />

        <section
          v-if="activeView === 'landing' && !compactLayout"
          :aria-label="mobileText('主页显示设置', 'Home display settings')"
        >
          <label class="home-water-toggle">
            <span>{{ mobileText('显示底栏', 'Show bottom bar') }}</span>
            <input v-model="showHomeBottomPanels" type="checkbox" role="switch" />
          </label>
          <label class="home-water-toggle">
            <span>{{ mobileText('水波效果', 'Water ripple effect') }}</span>
            <input v-model="homeWaterEffectEnabled" type="checkbox" role="switch" />
          </label>
          <div v-if="homeWaterEffectEnabled" class="home-water-controls">
            <label class="home-water-slider">
              <span
                >{{ mobileText('波纹强度', 'Ripple strength') }}
                <strong>{{ homeWaterStrength }}%</strong></span
              >
              <input
                v-model.number="homeWaterStrength"
                class="settings-range"
                type="range"
                min="0"
                max="200"
                step="5"
              />
              <small
                ><span>{{ mobileText('弱', 'Weak') }}</span
                ><span>{{ mobileText('强', 'Strong') }}</span></small
              >
            </label>
            <label class="home-water-slider">
              <span
                >{{ mobileText('消退速度', 'Fade speed') }}
                <strong>{{ homeWaterDecay }}</strong></span
              >
              <input
                v-model.number="homeWaterDecay"
                class="settings-range"
                type="range"
                min="0"
                max="100"
                step="1"
              />
              <small
                ><span>{{ mobileText('慢', 'Slow') }}</span
                ><span>{{ mobileText('快', 'Fast') }}</span></small
              >
            </label>
            <button
              type="button"
              class="home-water-reset"
              :disabled="homeWaterStrength === 100 && homeWaterDecay === 50"
              @click="resetHomeWaterSettings"
              >{{ mobileText('恢复默认', 'Reset to default') }}</button
            >
          </div>
        </section>

        <aside
          v-if="activeView === 'wardrobe'"
          v-show="!compactLayout"
          id="wardrobe-sidebar"
          class="date-sidebar"
          :aria-label="mobileText('衣橱分类与筛选', 'Wardrobe categories and filters')"
        ></aside>
        <aside
          v-if="activeView === 'makeup'"
          v-show="!compactLayout"
          id="makeup-sidebar"
          class="date-sidebar"
          :aria-label="mobileText('妆容筛选', 'Makeup filters')"
        ></aside>
        <AdaptiveFilterPanel
          v-if="
            activeView !== 'backup' &&
            activeView !== 'landing' &&
            activeView !== 'wardrobe' &&
            activeView !== 'makeup' &&
            activeView !== 'animations'
          "
          :compact="compactLayout"
          :open="mobileFiltersOpen"
          :tag-picker="mobileCollectionPicker"
          :title="
            activeView === 'resonance'
              ? mobileText('共鸣筛选', 'Resonance filters')
              : mobileCollectionPicker
                ? mobileText('选择标签', 'Select tag')
                : mobileText('筛选与分类管理', 'Filters and categories')
          "
          :close-label="mobileText('关闭筛选', 'Close filters')"
          :apply-label="
            mobileText(`查看 ${mobileFilterCount} 项结果`, `Show ${mobileFilterCount} items`)
          "
          @close="mobileFiltersOpen = false"
        >
          <div id="album-sidebar-column">
            <OutfitSidebar
              :language="language"
              v-if="activeView === 'outfits'"
              ref="outfitSidebarRef"
              :outfits="outfits"
              :tags="outfitTags"
              :active-filter="activeOutfitFilter"
              :picker-open="mobileFiltersOpen"
              :disabled="isAnyFileOperationBusy"
              :messages="outfitLocale"
              @change-filter="changeOutfitFilter"
              @filter-selected="mobileFiltersOpen = false"
              @add-tag="addOutfitTag"
              @delete-tag="removeOutfitTag"
              @reorder-tags="reorderOutfitTags"
            />
            <ResonanceSidebar
              v-else-if="activeView === 'resonance'"
              :records="resonanceRecords"
              :language="language"
              :banner-order="resonanceBannerOrder"
              :rarity-filter="resonanceRarityFilter"
              @change-banner-order="resonanceBannerOrder = $event"
              @change-rarity-filter="resonanceRarityFilter = $event"
              @filter-selected="mobileFiltersOpen = false"
              @jump-to-record="scrollToResonanceRecord"
            />
            <DateSidebar
              v-else-if="activeView !== 'trash' && activeView !== 'home' && !isCameraFavoritesView"
              :year-groups="yearGroups"
              :action-groups="actionGroups"
              :mode="sidebarMode"
              :action-sort="actionSort"
              :language="language"
              :messages="locale.sidebar"
              @jump-to-date="scrollToDate"
              @jump-to-action="scrollToAction"
              @change-mode="sidebarMode = $event"
              @change-action-sort="actionSort = $event"
            />
          </div>
        </AdaptiveFilterPanel>
      </div>

      <section
        v-if="activeView === 'landing' && !routeNotFound"
        class="album-content"
        :aria-label="landingTitle"
      >
        <MobileProfilePage
          v-if="profilePage"
          :language="language"
          :load-profile="loadGameAlbumProfile"
          @back="leaveProfile"
          @edit-avatar-frame="openProfileAvatarEditor"
        />
        <MobileHome
          v-else-if="compactLayout"
          :language="language"
          :disabled="navigationBusy"
          :load-profile="loadGameAlbumProfile"
          @open-profile="openMobileProfile"
          @open-parse-tools="openParseTools"
          @open-help="openHelpAbout"
          @open-redeem-codes="isRedeemCodesVisible = true"
          @open-avatar-simulator="openAvatarSimulator"
          @open-fortune-time="isFortuneTimeVisible = true"
        />
        <DesktopHome
          v-else
          :language="language"
          :hide-bottom-panels="!showHomeBottomPanels"
          :water-effect-enabled="homeWaterEffectEnabled"
          :water-strength="homeWaterStrength"
          :water-decay="homeWaterDecay"
          :backup-status="directoryBackupStatus"
          :nickname="gameAlbumProfile?.nickname"
          :disabled="navigationBusy"
          :all-count="photos.length"
          :outfits-count="outfitCount"
          :home-schemes-count="homeSchemesCount"
          :favorite-count="cameraFavoriteCodes.length"
          @navigate="changeAlbumView"
          @open-redeem-codes="isRedeemCodesVisible = true"
          @open-avatar-simulator="openAvatarSimulator"
          @open-fortune-time="isFortuneTimeVisible = true"
          @open-help="openHelpAbout"
          @wallpaper-loading="(message) => updateLoadingNotice('home-wallpaper', message)"
          @status="(message, tone) => showStatus({ message, tone })"
        />
      </section>
      <section v-else-if="routeNotFound" class="album-content">
        <h1>{{ mobileText('找不到页面', 'Page not found') }}</h1>
        <button type="button" @click="changeAlbumView('landing')">{{
          mobileText('返回首页', 'Go home')
        }}</button>
      </section>
      <section v-else-if="activeView === 'backup'" class="album-content"
        ><DataBackup :language="language"
      /></section>
      <section v-else class="album-content" :aria-label="locale.app.albumContentAria">
        <AlbumNoteNotice
          v-if="albumNotes?.blocked && ['all', 'trash'].includes(activeView)"
          :snapshot="albumNotes"
          :language="language"
          :compatible="isCompatibleAlbum"
          :busy="isAnyFileOperationBusy"
          @recover="recoverNotes"
        />

        <div
          v-if="compactLayout && isArchiveView"
          class="archive-main-toolbar"
          :class="{
            'is-wardrobe': activeView === 'wardrobe',
            'is-category-closing': archiveToolbarClosing,
            'has-category':
              !archiveToolbarClosing && (activeView === 'wardrobe' || activeView === 'makeup')
          }"
        >
          <nav
            v-segmented-indicator
            class="resonance-choice-row archive-main-tabs"
            :aria-label="locale.viewNav.resonance"
          >
            <button
              type="button"
              :disabled="operations.isBusy.value"
              class="resonance-choice"
              :aria-pressed="activeView === 'resonance'"
              @click="changeAlbumView('resonance')"
              >{{ mobileText(locale.viewNav.resonanceRecords, 'Pulls') }}</button
            >
            <button
              type="button"
              :disabled="operations.isBusy.value"
              class="resonance-choice"
              :aria-pressed="activeView === 'wardrobe'"
              @click="changeAlbumView('wardrobe')"
              >{{ mobileText(locale.viewNav.wardrobe, 'Closet') }}</button
            >
            <button
              type="button"
              :disabled="operations.isBusy.value"
              class="resonance-choice"
              :aria-pressed="activeView === 'makeup'"
              @click="changeAlbumView('makeup')"
              >{{ mobileText(locale.viewNav.makeup, 'Makeup') }}</button
            >
            <button
              type="button"
              class="resonance-choice"
              :disabled="operations.isBusy.value"
              :aria-pressed="activeView === 'animations'"
              @click="changeAlbumView('animations')"
              >{{ mobileText(locale.viewNav.animations, 'Videos') }}</button
            >
          </nav>
          <div
            class="archive-category-slot"
            :aria-hidden="
              archiveToolbarClosing || activeView === 'resonance' || activeView === 'animations'
            "
            :inert="
              archiveToolbarClosing || activeView === 'resonance' || activeView === 'animations'
            "
          >
            <div class="archive-category-content" :key="activeView">
              <div
                v-if="activeView === 'wardrobe'"
                id="wardrobe-mobile-category-target"
                class="archive-wardrobe-extra"
              ></div>
              <div
                v-if="activeView === 'makeup'"
                id="makeup-mobile-category-target"
                class="archive-wardrobe-extra"
              ></div>
            </div>
          </div>
        </div>
        <CollectionFilterBar
          v-if="
            activeView !== 'outfits' &&
            activeView !== 'home' &&
            activeView !== 'resonance' &&
            activeView !== 'wardrobe' &&
            activeView !== 'makeup' &&
            activeView !== 'animations' &&
            activeView !== 'trash' &&
            !isCameraFavoritesView
          "
          :entries="mobileFilterEntries"
          :active="String(mobileActiveFilter)"
          :count="mobileFilterCount"
          :language="language"
          :disabled="isAnyFileOperationBusy"
          @change="changeMobileFilter"
          @clear="changeMobileFilter(mobileFilterEntries[0]?.key ?? 'all')"
          @open="mobileFiltersOpen = true"
        />
        <div id="camera-workspace-target" style="display: contents"></div>
        <div
          v-if="
            !hasAlbum &&
            activeView !== 'outfits' &&
            activeView !== 'home' &&
            activeView !== 'resonance' &&
            activeView !== 'wardrobe' &&
            activeView !== 'makeup' &&
            activeView !== 'animations' &&
            !isCameraFavoritesView
          "
          class="empty-album-start"
        >
          <div class="empty-start-mark" aria-hidden="true"></div>
          <h2>{{ locale.grid.emptyTitle }}</h2>
          <div class="empty-album-actions">
            <div class="album-entry-recommended">
              <Folder :size="26" class="album-entry-icon" aria-hidden="true" />
              <div class="album-entry-copy">
                <h3
                  >{{ locale.grid.gameDirectoryTitle }}
                  <span class="album-entry-badge">{{ locale.grid.recommended }}</span></h3
                >
                <p>{{ locale.grid.gameDirectoryHint }}</p>
              </div>
              <div class="empty-album-action-row">
                <button
                  v-if="canRestoreDirectory"
                  class="primary-button"
                  type="button"
                  :disabled="isAnyFileOperationBusy"
                  @click="restoreDirectoryAccess"
                >
                  {{ gameAlbumText.restore }}
                </button>
                <button
                  :class="canRestoreDirectory ? 'album-compatible-button' : 'primary-button'"
                  type="button"
                  :disabled="isAnyFileOperationBusy"
                  @click="chooseGameDirectory"
                >
                  {{ gameDirectoryActionLabel }}
                </button>
              </div>
              <p class="album-authorization-features-title">{{
                gameAlbumText.authorizationFeaturesTitle
              }}</p>
              <ul class="album-authorization-features">
                <li v-for="(feature, index) in gameAlbumText.authorizationFeatures" :key="index">
                  <component
                    :is="[UsersRound, IdCard, Image][index]"
                    :size="24"
                    aria-hidden="true"
                  />
                  <div>
                    <h4>{{ feature.title }}</h4>
                    <p>{{ feature.description }}</p>
                  </div>
                </li>
              </ul>
              <p class="recommended-path album-authorization-path">{{
                gameAlbumText.authorizationPath
              }}</p>
            </div>
            <div class="album-entry-alternatives" :class="{ 'is-single': compactLayout }">
              <button
                class="album-compatible-button album-entry-option"
                type="button"
                :disabled="isAnyFileOperationBusy"
                @click="chooseDirectory"
              >
                <Folder :size="24" class="album-entry-icon" aria-hidden="true" />
                <span class="album-entry-copy">
                  <strong>{{ locale.topBar.chooseDirectory }}</strong>
                  <span>{{ locale.grid.separateDirectoryHint }}</span>
                </span>
              </button>
              <button
                v-if="!compactLayout"
                type="button"
                class="album-compatible-button album-entry-option"
                :disabled="isAnyFileOperationBusy"
                @click="chooseCompatibleAlbum"
              >
                <Folder :size="24" class="album-entry-icon" aria-hidden="true" />
                <span class="album-entry-copy">
                  <strong>{{ compatibleMessages.open }}</strong>
                  <span>{{ locale.grid.compatibleDirectoryHint }}</span>
                </span>
              </button>
            </div>
            <button
              v-if="!compactLayout"
              type="button"
              class="album-compatible-button album-entry-option album-entry-meowstar"
              :disabled="isAnyFileOperationBusy"
              @click="openMeowEntry()"
            >
              <span class="album-entry-meowstar-icon" aria-hidden="true"><Cat :size="32" /></span>
              <span class="album-entry-copy">
                <strong>{{ locale.grid.meowStarTitle }}</strong>
                <span>{{ locale.grid.meowStarHint }}</span>
              </span>
              <span class="album-entry-meowstar-note">{{ locale.grid.meowStarSetup }}</span>
            </button>
          </div>
          <AlbumEntryHelp :title="locale.grid.albumOpeningHelp" scroll-on-expand>
            <dl class="album-entry-faq">
              <template v-if="!compactLayout">
                <dt>{{ compatibleMessages.firstOpenTitle }}</dt>
                <dd>{{
                  compatibleMessages.openingHint(
                    canRestoreDirectory ? gameAlbumText.restore : gameDirectoryActionLabel
                  )
                }}</dd>
              </template>
              <dt>{{ compatibleMessages.separateFolderTitle }}</dt>
              <dd>{{ locale.grid.separateAlbumHint }}</dd>
              <dt>{{ compatibleMessages.gameFolderTitle }}</dt>
              <dd
                ><strong>{{ locale.grid.manualAlbumRecommendation }}</strong
                >{{ ' ' + locale.grid.manualAlbumPath }}</dd
              >
              <dt>{{ compatibleMessages.hiddenFolderTitle }}</dt>
              <dd>{{ locale.grid.hiddenFolderTip }}</dd>
              <dt v-if="!compactLayout">{{ compatibleMessages.systemFolderTitle }}</dt>
              <dd v-if="!compactLayout">
                <p>{{ compatibleMessages.systemFolderHint }}</p>
                <p
                  >{{ compatibleMessages.meowStarAccessHint }}
                  <strong>{{ compatibleMessages.meowStarOutfitLimitation }}</strong></p
                >
              </dd>
              <dt>{{ compatibleMessages.reloadTitle }}</dt>
              <dd>{{ compatibleMessages.reloadHint }}</dd>
            </dl>
          </AlbumEntryHelp>
        </div>

        <header
          v-else-if="activeView === 'all' || activeView === 'outfits' || activeView === 'trash'"
          class="gallery-header"
          :class="{ 'is-outfit-header': activeView === 'outfits' }"
        >
          <div>
            <div v-if="activeView === 'outfits'" class="outfit-title-row">
              <h2>{{ viewTitle }}</h2>
              <button
                v-if="!compactLayout"
                class="outfit-guide-open"
                type="button"
                :title="outfitLocale.guideOpen"
                :aria-label="outfitLocale.guideOpen"
                @click="isOutfitGuideVisible = true"
              >
                <CircleHelp :size="17" aria-hidden="true" />
              </button>
            </div>
            <div v-else-if="activeView === 'all'" class="photo-title-row">
              <h2 class="photo-header-title">{{ viewTitle }}</h2>
              <div v-if="meowSession && !meowSession.scope.directory" class="photo-account-switch">
                <DialogChoiceMenu
                  :model-value="meowSession.scope.accountUid"
                  :label="gameAlbumText.switchAccount"
                  :trigger-label="`${gameAlbumProfile?.nickname || gameAccountLabel(meowSession.scope.accountUid)} · ${gameAlbumText.switchAccount}`"
                  :options="meowAccountOptions"
                  :disabled="isAnyFileOperationBusy || meowScopeSwitching"
                  @update:model-value="switchMeowScope($event)"
                />
              </div>
              <div v-if="gameAlbum && gameAccountOptions.length > 1" class="photo-account-switch">
                <DialogChoiceMenu
                  :model-value="gameAlbum.uid"
                  :label="gameAlbumText.switchAccount"
                  :trigger-label="`${gameAlbumProfile?.nickname || gameAlbumText.account(gameAlbum.uid)} · ${gameAlbumText.switchAccount}`"
                  :options="gameAccountOptions"
                  :disabled="isAnyFileOperationBusy"
                  @update:model-value="switchGameAccount"
                />
              </div>
              <div
                class="outfit-header-actions photo-header-actions collection-actions photo-title-actions"
              >
                <button
                  class="photo-trash-button"
                  type="button"
                  :disabled="navigationBusy || (isCompatibleAlbum && !meowSession)"
                  :title="
                    meowSession
                      ? '喵星图回收站'
                      : isCompatibleAlbum
                        ? compatibleMessages.trash
                        : undefined
                  "
                  @click="changeAlbumView('trash')"
                >
                  <Trash2 :size="16" aria-hidden="true" />{{ locale.viewNav.recentlyDeleted }}
                  <small>{{ recentlyDeleted.length }}</small>
                </button>
                <button
                  class="photo-favorites-button"
                  type="button"
                  :aria-pressed="photoFavoritesOnly"
                  :disabled="isAnyFileOperationBusy"
                  @click="togglePhotoFavorites"
                >
                  <Heart
                    :size="16"
                    :fill="photoFavoritesOnly ? 'currentColor' : 'none'"
                    aria-hidden="true"
                  />{{ locale.viewNav.photoFavorites }}
                  <small>{{ favoriteCount }}</small>
                </button>
              </div>
            </div>
            <h2 v-else class="trash-header-title"
              >{{ viewTitle }}
              <button
                v-if="activeView === 'trash' && recentlyDeleted.length"
                type="button"
                class="trash-clear-all-btn"
                :title="locale.trash.deleteAllTitle"
                :aria-label="locale.trash.deleteAllTitle"
                :disabled="isAnyFileOperationBusy || notesBlocked"
                @click="deleteAllTrash"
              >
                <Trash2 :size="18" aria-hidden="true" />
              </button>
            </h2>
          </div>
          <CollectionActions
            v-if="activeView === 'outfits'"
            mobile-target="#outfit-tag-actions"
            class="outfit-header-actions"
            :label="mobileText('页面操作', 'Page actions')"
            ><button
              class="primary-button"
              type="button"
              :aria-label="outfitLocale.addOutfit"
              :title="outfitLocale.addOutfit"
              :disabled="isAnyFileOperationBusy"
              @click="openOutfitEditor()"
            >
              <Plus :size="16" aria-hidden="true" /><span class="collection-action-label">{{
                outfitLocale.addOutfit
              }}</span> </button
            ><template #secondary>
              <button
                type="button"
                :disabled="isAnyFileOperationBusy"
                @click="isOutfitSummaryVisible = true"
              >
                <ChartNoAxesColumnIncreasing :size="16" aria-hidden="true" />{{
                  mobileText('搭配总结', 'Outfit summary')
                }}
              </button>
              <button type="button" :disabled="isAnyFileOperationBusy" @click="chooseOutfitBackup">
                <Download :size="16" aria-hidden="true" />{{
                  isImportingOutfits ? outfitLocale.importing : outfitLocale.importData
                }}
              </button>
              <button
                type="button"
                :disabled="isAnyFileOperationBusy || (!outfits.length && !outfitTags.length)"
                @click="exportOutfits"
              >
                <Upload :size="16" aria-hidden="true" />{{
                  isExportingOutfits ? outfitLocale.exporting : outfitLocale.exportData
                }}
              </button>
            </template></CollectionActions
          >
          <CollectionActions
            v-else-if="activeView === 'all'"
            class="outfit-header-actions photo-header-actions"
            :label="mobileText('页面操作', 'Page actions')"
            ><button
              type="button"
              :disabled="isAnyFileOperationBusy || isCompatibleAlbum"
              :title="
                meowSession
                  ? '喵星图模式暂未接入照片上传与导入能力'
                  : isCompatibleAlbum
                    ? compatibleMessages.writeDisabled
                    : undefined
              "
              @click="openPhotoImportPicker"
            >
              <Download :size="16" aria-hidden="true" />{{
                isImportingPhotos ? locale.topBar.importingPhotos : locale.topBar.importPhotos
              }} </button
            ><template #secondary>
              <label
                class="auto-parse-actions-toggle app-checkbox-label"
                :data-tooltip="locale.grid.autoParseActionsHint"
              >
                <input
                  v-model="autoParseActionsEnabled"
                  class="app-checkbox"
                  style="--checkbox-size: 17px"
                  type="checkbox"
                  :aria-label="locale.grid.autoParseActions"
                />
                <span>{{ locale.grid.autoParseActions }}</span>
                <span class="auto-parse-actions-help" aria-hidden="true">?</span>
              </label>
              <button
                type="button"
                :disabled="isAnyFileOperationBusy || !photos.length"
                @click="exportAlbumPhotos([], true)"
              >
                <Upload :size="16" aria-hidden="true" />{{
                  isExportingPhotos ? locale.topBar.exportingPhotos : locale.topBar.exportAllPhotos
                }}
              </button>
            </template></CollectionActions
          >

          <p v-if="activeView === 'trash'">{{
            locale.trash.totalSummary(recentlyDeleted.length, trashTotalSizeText)
          }}</p>
        </header>
        <div
          v-if="isCompatibleAlbum && !meowSession && activeView === 'all'"
          class="compatible-album-notice"
          role="status"
        >
          <span>{{ compatibleMessages.readOnly }} · {{ compatibleMessages.hint }}</span>
          <button type="button" :disabled="isAnyFileOperationBusy" @click="chooseCompatibleAlbum">{{
            compatibleMessages.reselect
          }}</button>
        </div>

        <CollectionFilterBar
          v-if="activeView === 'outfits' || activeView === 'resonance'"
          tag-picker
          :actions-id="
            activeView === 'resonance' ? 'resonance-filter-actions' : 'outfit-tag-actions'
          "
          :all-label="
            activeView === 'resonance' ? mobileText('全部星级', 'All rarities') : undefined
          "
          :select-label="
            activeView === 'resonance' ? mobileText('筛选共鸣：', 'Filter resonance: ') : undefined
          "
          :entries="mobileFilterEntries"
          :active="String(mobileActiveFilter)"
          :count="mobileFilterCount"
          :language="language"
          :disabled="isAnyFileOperationBusy"
          @clear="changeMobileFilter('all')"
          @open="mobileFiltersOpen = true"
        />

        <HomeSchemeWorkspace
          ref="homeWorkspaceRef"
          :language="language"
          @open-filters="mobileFiltersOpen = true"
          @close-filters="mobileFiltersOpen = false"
          :filters-open="mobileFiltersOpen"
          v-if="activeView === 'home'"
          :messages="locale.homeScheme"
          :copy-messages="locale.app"
          :disabled="navigationBusy"
          :confirm-action="confirmHomeSchemeAction"
          :search-query="searchQuery"
          :selection-messages="locale.selectionBar"
          :lightbox-messages="locale.lightbox"
          :date-messages="locale.date"
          :thumbnail-mode="displayedThumbnailMode"
          :thumbnail-size="thumbnailSizes.home"
          @status="handleHomeSchemeStatus"
          @count-change="handleHomeSchemeCount"
        />
        <EvolutionAnimations
          v-else-if="activeView === 'animations'"
          v-model:selected-cid="selectedAnimationCid"
          :load-on-entry="loadAnimationOnEntry"
          :language="language"
        />
        <MakeupCatalog
          v-else-if="activeView === 'makeup'"
          sidebar-target="#makeup-sidebar"
          mobile-category-target="#makeup-mobile-category-target"
          :language="language"
          :search-query="searchQuery"
        />
        <PersonalWardrobe
          ref="wardrobeRef"
          v-else-if="activeView === 'wardrobe'"
          sidebar-target="#wardrobe-sidebar"
          :search-query="searchQuery"
          @update-search="searchQuery = $event"
          @notice="showStatus"
          :language="language"
          :disabled="navigationBusy"
        />
        <ResonanceRecords
          ref="resonanceRecordsRef"
          mobile-actions-target="#resonance-filter-actions"
          :disabled="navigationBusy"
          v-else-if="activeView === 'resonance'"
          :language="language"
          :banner-order="resonanceBannerOrder"
          :rarity-filter="resonanceRarityFilter"
          @records-change="resonanceRecords = $event"
          @notice="showStatus"
          @clear-notice="clearOperationStatus('resonance')"
        />
        <RecentlyDeletedGrid
          v-else-if="(albumDirectoryHandle || meowSession) && activeView === 'trash'"
          :thumbnail-cache="albumThumbnailCache"
          :photos="recentlyDeleted"
          :selected-ids="trashSelectedIds"
          :thumbnail-mode="thumbnailMode"
          :thumbnail-size="thumbnailSizes.photo"
          :language="language"
          :messages="locale.trash"
          @toggle-photo="toggleTrashPhoto"
          @open-preview="openPreview"
        />
        <OutfitGrid
          :language="language"
          v-else-if="activeView === 'outfits'"
          :outfits="visibleOutfits"
          :unreadable-count="unreadableOutfitCount"
          :total-count="outfits.length"
          :selected-ids="selectedOutfitIds"
          :thumbnail-mode="outfitThumbnailMode"
          :thumbnail-size="thumbnailSizes.outfit"
          :messages="outfitLocale"
          :disabled="isAnyFileOperationBusy"
          @copy="copyOutfitCode"
          @edit="openOutfitEditor"
          @delete="removeOutfit"
          @parse="openOutfitParse"
          @share="sharingOutfit = $event"
          @open-preview="openPreview"
          @toggle-outfit="toggleOutfit"
        />
        <PhotoGrid
          :thumbnail-cache="albumThumbnailCache"
          :language="language"
          v-else-if="hasAlbum && !isCameraFavoritesView"
          :read-only="(isCompatibleAlbum && !meowSession) || notesBlocked"
          :read-only-hint="notesBlocked ? noteLockedHint : compatibleMessages.writeDisabled"
          :date-groups="formattedDateGroups"
          :action-groups="actionGroups"
          :grouping-mode="sidebarMode"
          :selected-ids="selectedIds"
          :favorite-ids="favoriteIds"
          :thumbnail-mode="thumbnailMode"
          :thumbnail-size="thumbnailSizes.photo"
          :is-favorites-view="photoFavoritesOnly"
          :messages="locale.grid"
          @toggle-photo="togglePhoto"
          @toggle-favorite="toggleFavorite"
          @toggle-date="toggleDate"
          @toggle-group="togglePhotoGroup"
          @open-preview="openPreview"
          @edit-note="albumNoteDialogRef?.open($event)"
          @parse-photo="openPhotoParams($event)"
          @share-photo="openPhotoParams($event, true)"
        />
      </section>
    </main>
    <CameraWorkspace
      content-target="#camera-workspace-target"
      @open-filters="mobileFiltersOpen = true"
      @close-filters="mobileFiltersOpen = false"
      :filters-open="mobileFiltersOpen"
      :disabled="activeOperation === 'all-data-backup'"
      ref="cameraWorkspaceRef"
      sidebar-target="#album-sidebar-column"
      :active="isCameraFavoritesView"
      :thumbnail-size="thumbnailSizes.camera"
      :language="language"
      :messages="photoParamsMessages"
      :search-query="searchQuery"
      :confirm-action="confirmHomeSchemeAction"
      @codes-change="cameraFavoriteCodes = $event"
      @modal-change="cameraFavoriteModal = $event"
      @status="
        (message, tone, files) => handleHomeSchemeStatus(message, tone, files, 'camera-export')
      "
    />
    <MobileNavigation
      :active-view="activeView"
      :disabled="allBackupDisabled"
      :messages="locale.viewNav"
      :outfit-label="outfitLocale.viewName"
      :camera-label="locale.viewNav.favorites"
      @change-view="changeAlbumView"
    />

    <SelectionBar
      :allow-remote-metadata="!!meowSession"
      :allow-remote-delete="
        scopedSelectedPhotos.length > 0 && scopedSelectedPhotos.every((p) => !!p.trashViaMeowStar)
      "
      :read-only="
        ((isCompatibleAlbum && !(meowSession && activeView === 'trash')) || notesBlocked) &&
        activeView !== 'outfits'
      "
      :read-only-hint="notesBlocked ? noteLockedHint : compatibleMessages.writeDisabled"
      v-if="
        activeView !== 'home' &&
        activeView !== 'resonance' &&
        activeView !== 'wardrobe' &&
        activeView !== 'makeup' &&
        activeView !== 'animations' &&
        !isCameraFavoritesView
      "
      :mode="
        activeView === 'trash'
          ? 'trash'
          : activeView === 'outfits'
            ? 'outfit'
            : photoFavoritesOnly
              ? 'favorites'
              : 'album'
      "
      :selected-count="
        activeView === 'trash'
          ? trashSelectedCount
          : activeView === 'outfits'
            ? selectedOutfitCount
            : selectedCount
      "
      :all-selected="
        activeView === 'trash'
          ? allTrashSelected
          : activeView === 'outfits'
            ? allOutfitsSelected
            : allSelected
      "
      :all-selected-favorited="allSelectedFavorited"
      :all-items-selected="activeView === 'trash' && allTrashSelected"
      :is-busy="isAnyFileOperationBusy"
      :messages="locale.selectionBar"
      @toggle-all="
        activeView === 'trash'
          ? toggleAllTrash()
          : activeView === 'outfits'
            ? toggleAllOutfits()
            : toggleAll()
      "
      @favorite="setAlbumFavorites(scopedSelectedPhotos, true)"
      @unfavorite="setAlbumFavorites(scopedSelectedPhotos, false)"
      @delete-related="deleteMatchingLowQualityPhotos"
      @delete="
        activeView === 'trash'
          ? permanentlyDeleteSelectedTrash()
          : activeView === 'outfits'
            ? deleteSelectedOutfits()
            : deleteSelectedPhotos()
      "
      @export="exportAlbumPhotos(scopedSelectedPhotos)"
      @restore="restoreSelectedTrash"
      @cancel="
        activeView === 'trash'
          ? clearTrashSelection()
          : activeView === 'outfits'
            ? clearOutfitSelection()
            : clearAlbumSelection()
      "
    />

    <Lightbox
      :allow-remote-metadata="!!meowSession"
      :allow-remote-delete="!!currentPreview?.trashViaMeowStar"
      :rotate-source="
        activeView === 'trash' || (activeView === 'outfits' && !currentPreviewOutfit?.image)
          ? undefined
          : rotatePreviewSource
      "
      :read-only="
        ((isCompatibleAlbum && !(meowSession && activeView === 'trash')) || notesBlocked) &&
        activeView !== 'outfits'
      "
      :read-only-hint="notesBlocked ? noteLockedHint : compatibleMessages.writeDisabled"
      :photo="currentPreview"
      :has-previous="hasPreviousPreview"
      :has-next="hasNextPreview"
      :is-deleting="isAnyFileOperationBusy || isDeleting || isTrashBusy"
      :keyboard-enabled="
        !confirmDialog.visible &&
        !isOutfitEditorVisible &&
        !isOutfitParseVisible &&
        !isPhotoParamsVisible &&
        !albumNoteDialogRef?.visible &&
        !cameraFavoriteModal
      "
      :mode="activeView === 'trash' ? 'trash' : activeView === 'outfits' ? 'outfit' : 'album'"
      :outfit="currentPreviewOutfit"
      :outfit-messages="outfitLocale"
      :is-favorite="Boolean(currentPreview && favoriteIds.has(currentPreview.id))"
      :messages="locale.lightbox"
      :date-messages="locale.date"
      @close="closePreview"
      @previous="showPreviousPreview"
      @next="showNextPreview"
      @delete-current="deleteCurrentPreview"
      @toggle-favorite="currentPreview && toggleFavorite(currentPreview.id)"
      @restore-current="restoreCurrentTrashPreview"
      @permanently-delete-current="permanentlyDeleteCurrentTrashPreview"
      @copy-outfit="currentPreviewOutfit && copyOutfitCode(currentPreviewOutfit)"
      @edit-outfit="currentPreviewOutfit && openOutfitEditor(currentPreviewOutfit)"
      @edit-photo-note="albumNoteDialogRef?.open(currentPreview)"
      @parse-photo="currentPreview && openPhotoParams(currentPreview)"
    >
      <template #actions="{ disabled }">
        <button
          v-if="
            meowSession &&
            currentPreview &&
            isAlbumPhoto(currentPreview) &&
            currentPreview.source === 'file' &&
            currentPreview.meowStar
          "
          type="button"
          :title="mobileText('在文件夹中显示', 'Show in folder')"
          :aria-label="mobileText('在文件夹中显示', 'Show in folder')"
          :disabled="disabled || revealingMeowPhoto"
          :aria-busy="revealingMeowPhoto"
          @click="revealMeowPhoto"
          ><Folder :size="17" aria-hidden="true"
        /></button>
      </template>
    </Lightbox>

    <CardShareDialog
      v-if="sharingOutfit"
      :language="language"
      :code="sharingOutfit.code"
      :load-photo="loadCardSharePhoto"
      @close="sharingOutfit = null"
    />
    <CardShareDialog
      v-if="autoSharePhoto && isPhotoParamsVisible"
      :language="language"
      :result="photoParamsResult"
      :load-photo="photoParams.loadSourcePhoto"
      :name="photoParamsPhoto?.name"
      :preparing="!photoParamsResult"
      :preparation-error="photoParamsError"
      :preparation-error-codes="photoParamsErrorCodes"
      :preparation-progress="photoParamsProgress"
      :preparation-message="photoParamsProgress.message"
      :uid-required="photoParamsUidRequired"
      @submit-uid="photoParams.submitUid"
      @close="closePhotoParams"
    />
    <PhotoParamsDialog
      :language="language"
      v-if="mountedDialogs.has('PhotoParamsDialog')"
      :visible="isPhotoParamsVisible && !cameraFavoriteModal && !autoSharePhoto"
      :saved="photoParamsSaved"
      :favorite-label="
        photoParamsSaved
          ? language === 'zh'
            ? '已保存'
            : 'Saved'
          : language === 'zh'
            ? '保存参数'
            : 'Save parameters'
      "
      @favorite="saveCameraFavoriteFromParams"
      :photo="photoParamsPhoto"
      :source-file="photoParams.uploadFile.value"
      :load-source-photo="photoParams.loadSourcePhoto"
      :progress="photoParamsProgress"
      :result="photoParamsResult"
      :error="photoParamsError"
      :error-codes="photoParamsErrorCodes"
      :uid-required="photoParamsUidRequired"
      :messages="photoParamsMessages"
      @close="closePhotoParams"
      @copy="copyRawCameraParams"
      @submit-uid="photoParams.submitUid"
    />

    <ParseToolsDialog
      :visible="isParseToolsVisible"
      :camera-params="cameraParamsInput"
      :outfit-code="parseCodeInput"
      :outfit-max-length="MAX_OUTFIT_CODE_LENGTH"
      :busy="isAnyFileOperationBusy"
      :messages="{
        title: locale.topBar.parseTools,
        close: locale.app.dialogCloseAria,
        cameraTitle: locale.topBar.cameraParamsTitle,
        outfitTitle: locale.topBar.outfitCodeTitle,
        cameraPlaceholder: locale.topBar.cameraParamsPlaceholder,
        outfitPlaceholder: outfitLocale.parseInputPlaceholder,
        cameraSubmit: locale.topBar.cameraParamsParse,
        outfitSubmit: outfitLocale.parse,
        busyHint: locale.topBar.parseToolsBusy,
        upload: photoParamsMessages.upload,
        uploadHint: photoParamsMessages.uploadHint
      }"
      @close="closeParseTools"
      @update:camera-params="cameraParamsInput = $event"
      @update:outfit-code="parseCodeInput = $event"
      @parse-camera="parseHeaderCameraParams"
      @parse-outfit="parseToolsOutfitCode"
      @upload="photoParams.openForFile"
    />

    <RedeemCodesDialog
      v-if="isRedeemCodesVisible"
      @close="isRedeemCodesVisible = false"
      @copied="showStatus({ message: '复制成功', tone: 'success' })"
    />
    <AvatarSimulatorDialog
      v-if="isAvatarSimulatorVisible"
      :photos="photos"
      :language="language"
      :profile-editor="profileAvatarEditor"
      @close="isAvatarSimulatorVisible = false"
    />
    <FortuneTimeDialog
      v-if="mountedDialogs.has('FortuneTimeDialog')"
      :visible="isFortuneTimeVisible"
      :messages="locale.fortuneTime"
      @close="isFortuneTimeVisible = false"
    />

    <OutfitEditor
      v-if="mountedDialogs.has('OutfitEditor')"
      ref="outfitEditorRef"
      :visible="isOutfitEditorVisible"
      :selection-busy="isSavingOutfit"
      :outfit="editingOutfit"
      :tags="outfitTags"
      :busy="isAnyFileOperationBusy"
      :messages="outfitLocale"
      @close="closeOutfitEditor()"
      @save="handleSaveOutfit"
      @add-tag="addOutfitTag($event, true)"
    />

    <OutfitSummaryDialog
      v-if="isOutfitSummaryVisible && activeView === 'outfits'"
      :outfits="outfits"
      :language="language"
      @close="isOutfitSummaryVisible = false"
      @tag="showSummaryTag"
    />
    <OutfitParseDialog
      v-if="mountedDialogs.has('OutfitParseDialog')"
      :visible="isOutfitParseVisible"
      :code="parsingOutfitCode"
      :load-photo="parsingOutfitImage"
      :language="language"
      :messages="outfitLocale"
      @close="closeOutfitParse"
      @copy="copyOutfitCodeValue"
    />

    <AlbumNoteDialog
      ref="albumNoteDialogRef"
      :directory="albumDirectoryHandle"
      :blocked="notesBlocked"
      :disabled="isAnyFileOperationBusy"
      :locale="locale"
      :create-error-status="createErrorStatus"
      @status="publishStatus"
      @notes-change="albumNotes = $event"
    />

    <OutfitGuideDialog
      v-if="mountedDialogs.has('OutfitGuideDialog')"
      :visible="isOutfitGuideVisible"
      :dismissed="isOutfitGuideDismissed"
      :messages="outfitLocale"
      @close="closeOutfitGuide"
    />

    <UpdateLogDialog
      v-if="mountedDialogs.has('UpdateLogDialog')"
      :visible="isUpdateLogVisible"
      :dismissed="updateLogDismissal"
      :messages="language === 'zh' ? updateLogZh : updateLogEn"
      @close="closeUpdateLog"
      @after-close="showPendingDataReminder"
      @open-help="openHelpFromUpdateLog"
    />

    <HelpAboutDialog
      v-if="mountedDialogs.has('HelpAboutDialog')"
      :visible="isHelpAboutVisible"
      :compact="compactLayout"
      :messages="language === 'zh' ? helpAboutZh : helpAboutEn"
      @close="closeHelpAbout"
      @after-close="showPendingDataReminder"
    />

    <PrivacyPolicyDialog
      :visible="isPrivacyPolicyVisible"
      :compact="compactLayout"
      :language="language"
      @close="isPrivacyPolicyVisible = false"
      @after-close="showPendingDataReminder"
    />

    <DataStorageReminder
      :visible="isDataReminderVisible"
      :dismissed="isDataReminderDismissed"
      :language="language"
      :can-auto-backup="!compactLayout && directoryBackup.supported.value"
      @close="closeDataReminder"
    />

    <CleanupDialog
      :visible="showCleanupDialog || meowCleanupVisible"
      :remote="!!meowSession"
      :remote-hint="meowCleanupText.hint"
      :authorized-name="
        meowSession
          ? (meowCleanupTargets.find((x) => x.id === meowCleanupTarget)?.root ?? null)
          : (cleanupX6GameHandle?.name ?? null)
      "
      :busy-item="meowSession ? (meowCleanupBusy ? 'lowQuality' : null) : cleaningItem"
      :busy-label="
        meowSession && meowCleanupLoading ? mobileText('加载中...', 'Loading...') : undefined
      "
      :disabled="isAnyFileOperationBusy"
      :messages="locale.cleanup"
      @close="
        () => {
          showCleanupDialog = false
          closeMeowCleanup()
        }
      "
      @authorize="authorizeCleanupFolder"
      @clean="cleanSpecialItem"
    >
      <template v-if="meowSession" #scope>
        <div v-if="meowCleanupTargets.length > 1" class="cleanup-account-form">
          <span class="cleanup-account-input-label">{{ meowCleanupText.select }}</span>
          <DialogChoiceMenu
            v-model="meowCleanupTarget"
            :label="meowCleanupText.select"
            :trigger-label="meowCleanupTarget ? undefined : meowCleanupText.select"
            :options="
              meowCleanupTargets.map((target) => ({
                value: target.id,
                label: `${target.root} · ${target.uid}`
              }))
            "
            :disabled="meowCleanupBusy"
          />
        </div>
      </template>
    </CleanupDialog>

    <CleanupAccountPicker
      :visible="showCleanupAccountDialog"
      :accounts="cleanupAccounts"
      :account-label="gameAccountLabel"
      :remembered-choice="cleanupRememberedChoice"
      :messages="locale.cleanup"
      @confirm="resolveCleanupAccounts"
      @cancel="resolveCleanupAccounts(null)"
    />

    <input
      id="outfit-backup-input"
      ref="outfitImportInput"
      class="visually-hidden"
      type="file"
      accept=".zip,application/zip"
      @change="importOutfits"
    />
    <input
      ref="photoImportInput"
      class="visually-hidden"
      type="file"
      accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif"
      multiple
      @change="importAlbumPhotos"
    />

    <PhotoTransferProgressDialog
      :visible="photoTransfer.phase !== 'idle'"
      :title="photoTransfer.title"
      :completed="photoTransfer.completed"
      :total="photoTransfer.total"
      :preparing="photoTransfer.phase === 'preparing'"
      :failed-names="photoTransfer.failedNames"
      :is-running="photoTransfer.phase === 'running' || photoTransfer.phase === 'preparing'"
      :is-cancelled="photoTransfer.phase === 'cancelled'"
      :can-cancel="photoTransfer.kind === 'export'"
      :cancel-label="locale.app.transferCancel"
      :close-label="locale.app.dialogCloseAria"
      :failed-label="locale.app.transferFailed"
      :cancelled-label="locale.app.transferCancelled"
      :close-action-label="locale.app.transferClose"
      @cancel="cancelPhotoTransfer"
      @close="closePhotoTransfer"
    />

    <ConfirmDialog
      :visible="confirmDialog.visible"
      :title="confirmDialog.title"
      :message="confirmDialog.message"
      :sections="confirmDialog.sections"
      :consequence="confirmDialog.consequence"
      :secondary-label="confirmDialog.secondaryLabel"
      @secondary="runSecondaryAction"
      :tone="confirmDialog.tone"
      :confirm-label="confirmDialog.confirmLabel"
      :cancel-label="confirmDialog.cancelLabel"
      :close-label="locale.app.dialogCloseAria"
      @confirm="closeConfirmDialog(true)"
      @cancel="closeConfirmDialog(false)"
    />

    <OperationNotice
      :language="language"
      :notices="topNotices"
      :title="locale.app.operationNoticeTitle"
      :close-label="locale.app.operationNoticeCloseAria"
      @close="closeTopNotice"
      @pause="pauseStatusNoticeTimer"
      @resume="resumeStatusNoticeTimer"
    />
  </div>
</template>

<style scoped>
.photo-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  white-space: nowrap;
}
.photo-title-actions {
  flex: 0 0 auto;
}
.photo-account-switch {
  flex: none;
}
.photo-account-switch :deep(.cleanup-account-select) {
  min-height: 34px;
  padding: 6px 10px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 700;
}
.photo-account-switch :deep(.cleanup-account-menu) {
  right: auto;
  width: min(15rem, calc(100vw - 9rem));
  min-width: 100%;
  white-space: normal;
}
.photo-trash-button {
  --action-ink: #786c85;
  --action-border: #ddd3e3;
  --action-hover: #f5f1f7;
}
.photo-favorites-button {
  --action-ink: #a95368;
  --action-border: #eac3ce;
  --action-hover: #fff0f3;
  --action-selected-bg: #f5d2dd;
  --action-selected-border: #be7086;
}
:root[data-theme='dark'] .photo-trash-button {
  --action-ink: #cbbbd9;
  --action-border: #584963;
  --action-hover: #302a37;
}
:root[data-theme='dark'] .photo-favorites-button {
  --action-ink: #f0b1c3;
  --action-border: #704454;
  --action-hover: #3b2831;
  --action-selected-bg: #633c4c;
  --action-selected-border: #ce8ba0;
}
.photo-header-actions.collection-actions button:is(.photo-trash-button, .photo-favorites-button) {
  color: var(--action-ink);
  background: var(--surface-strong);
  border-color: var(--action-border);
  transition-property: background-color, border-color, color;
}
.photo-header-actions.collection-actions
  button:is(.photo-trash-button, .photo-favorites-button):hover:not(:disabled) {
  background: var(--action-hover);
}
.photo-header-actions.collection-actions button.photo-favorites-button[aria-pressed='true'] {
  background: var(--action-selected-bg);
  border-color: var(--action-selected-border);
}
</style>
