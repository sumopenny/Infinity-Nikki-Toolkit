import { useItemSelection } from './useSelectionState'
import { backupDeleteWarning } from '../utils/directory-backup/engine'
import { outfitBackupMessage } from '../utils/outfit/outfitBackupMessage'
import { DuplicateOutfitCodeError } from '../utils/outfit/outfitTypes'
import {
  reportError as captureDiagnosticError,
  reportPartialFailure
} from '../utils/errorReporting/errorReporter'
import { takeDownloadFiles } from '../utils/backup/downloadFallback'
import {
  assertBackupKind,
  backupInputMessage,
  isBackupInputError
} from '../utils/backup/backupDetector'
import { ref, computed, onScopeDispose, getCurrentScope, type Ref, type ComputedRef } from 'vue'
import type { AlbumView } from '../components/AlbumViewSwitcher.vue'
import { readOutfitCollection, readOutfitCount } from '../utils/outfit/outfitStorage'
import type { LocaleMessages } from '../i18n'
import type { PhotoDisplayItem } from '../utils/photoGrouping'
import type OutfitSidebar from '../components/OutfitSidebar.vue'
import type { OutfitFilter } from '../components/OutfitSidebar.vue'
import type OutfitEditor from '../components/OutfitEditor.vue'
import type { ActiveOperation, StatusState, StatusTone } from './useOperationNotice'
import type { useConfirmDialog } from './useConfirmDialog'
import {
  readOutfitLibrary,
  type SharedOutfitSource,
  deleteOutfit,
  deleteOutfits,
  deleteOutfitTag,
  saveOutfit,
  saveOutfitTags,
  type OutfitItem,
  type OutfitLibraryResult,
  type SaveOutfitInput
} from '../utils/outfit/outfitFileSystem'

import {
  isReservedOutfitTag,
  isValidOutfitTag,
  MAX_OUTFIT_TAG_LENGTH,
  MAX_OUTFIT_TAGS,
  normalizeOutfitTag,
  normalizeOutfitRecord
} from '../utils/outfit/outfitTypes'
import { releasePhotoUrl, releasePhotoUrls } from '../utils/file-system/photoUrl'
import { copyTextToClipboard } from '../utils/clipboard'
interface OutfitWorkspaceOptions {
  activeView: Ref<AlbumView>
  searchQuery: Ref<string>
  ensureSharedOutfitSource: (prompt: boolean) => Promise<SharedOutfitSource | null>
  language?: Ref<'zh' | 'en'>
  activeOperation: Ref<ActiveOperation | null>
  isAnyFileOperationBusy: ComputedRef<boolean>
  locale: ComputedRef<LocaleMessages>
  currentPreview: Ref<PhotoDisplayItem | null>
  publishStatus: (status: StatusState) => void
  createErrorStatus: (error: unknown, fallback: StatusState) => StatusState
  openConfirmDialog: ReturnType<typeof useConfirmDialog>['openConfirmDialog']
  onImportPicked: () => void
}
/** 搭配操作控制器：集中编辑、标签、删除和备份命令，复用统一忙碌状态与业务存储校验。 */
export function useOutfitWorkspace(options: OutfitWorkspaceOptions) {
  const {
    activeView,
    searchQuery,
    ensureSharedOutfitSource,
    activeOperation,
    isAnyFileOperationBusy,
    locale,
    currentPreview,
    publishStatus,
    createErrorStatus,
    openConfirmDialog,
    onImportPicked
  } = options
  const language = options.language ?? ref<'zh' | 'en'>('zh')
  function showOutfitStatus(
    message: string,
    tone: StatusTone = 'success',
    loading = false,
    source?: string
  ) {
    publishStatus({ type: 'custom', message, tone, loading, ...(source ? { source } : {}) })
  }

  function showOutfitStorageError(error: unknown, source?: string) {
    captureDiagnosticError(error, { module: 'outfits', action: activeOperation.value ?? 'storage' })
    const message =
      error instanceof DuplicateOutfitCodeError
        ? outfitLocale.value.duplicateCode
        : activeOperation.value === 'importing-outfits'
          ? (outfitBackupMessage(error, language.value) ??
            (language.value === 'zh'
              ? '搭配码备份导入失败，请确认文件是完整的搭配码 ZIP 备份后重试。'
              : 'The outfit backup could not be imported. Check the ZIP file and try again.'))
          : error instanceof DOMException && error.name === 'QuotaExceededError'
            ? outfitLocale.value.storageFull
            : error instanceof Error && error.message === 'outfit_record_changed'
              ? outfitLocale.value.recordChanged
              : error instanceof Error && error.message.startsWith('outfit_')
                ? outfitLocale.value.operationFailed
                : null
    if (message) showOutfitStatus(message, 'warning', false, source)
    else {
      const status = createErrorStatus(error, { type: 'readFailed' })
      publishStatus(
        source
          ? {
              type: 'custom',
              message:
                status.type === 'custom' ? status.message : locale.value.app.readFailedStatus,
              tone: status.type === 'custom' ? status.tone : 'error',
              source
            }
          : status
      )
    }
  }

  /** 显示搭配码更新结果。重复的共享搭配码保持静默，其它结果按状态提示。 */
  let lastOutfitWarning = ''
  function showOutfitRefreshResult(result: OutfitLibraryResult, announce = true) {
    const added = result.importedSharedCount
    let message =
      added || result.failedCount ? outfitLocale.value.scanComplete(added, result.failedCount) : ''
    if (result.sharedFailureStage && result.sharedFailureStage !== 'duplicate')
      message += ' ' + outfitLocale.value.sharedImportResult[result.sharedFailureStage]
    if (!message.trim())
      message =
        result.sharedFailureStage === 'duplicate'
          ? outfitLocale.value.sharedImportResult.duplicate
          : outfitLocale.value.upToDate
    const signature = result.failedCount ? message.trim() : ''
    if (!announce && !added && (!result.failedCount || signature === lastOutfitWarning)) return
    lastOutfitWarning = signature
    showOutfitStatus(message.trim(), result.failedCount ? 'warning' : 'success')
  }

  const outfitLocale = computed(() => locale.value.outfit)
  const collection = ref<OutfitItem[] | null>(null)
  const outfits = computed({
    get: () => collection.value ?? [],
    set: (items: OutfitItem[]) => {
      collection.value = items
    }
  })
  const summaryCount = ref<number | null>(null)
  const outfitCount = computed(() => collection.value?.length ?? summaryCount.value)
  async function refreshOutfitSummary() {
    if (collection.value !== null) return reloadOutfitCollection()
    const generation = ++outfitLoadGeneration
    const count = await readOutfitCount()
    if (!disposed && generation === outfitLoadGeneration) summaryCount.value = count
  }
  // 首次进入、导入或后台刷新共享这个入口；未打开搭配时只更新摘要。
  async function refreshOutfitCollection() {
    if (activeView.value === 'outfits' || collection.value !== null) return reloadOutfitCollection()
    return refreshOutfitSummary()
  }
  const unreadableOutfitCount = ref(0)
  const outfitTags = ref<string[]>([])
  const activeOutfitFilter = ref<OutfitFilter>('all')
  const editingOutfit = ref<OutfitItem | null>(null)
  const isOutfitEditorVisible = ref(false)
  const outfitSidebarRef = ref<InstanceType<typeof OutfitSidebar> | null>(null)
  const outfitEditorRef = ref<InstanceType<typeof OutfitEditor> | null>(null)
  const visibleOutfits = computed(() => {
    const search = searchQuery.value.trim().toLocaleLowerCase()
    return outfits.value.filter((outfit) => {
      const filter = activeOutfitFilter.value
      if (filter === 'pending' && outfit.code.trim()) return false
      if (filter === 'uncategorized' && outfit.tags.length) return false
      if (filter.startsWith('tag:') && outfit.tags[0] !== filter.slice(4)) return false
      return (
        !search ||
        `${outfit.name} ${outfit.note} ${outfit.code}`.toLocaleLowerCase().includes(search)
      )
    })
  })
  const {
    selectedIds: selectedOutfitIds,
    count: selectedOutfitCount,
    allSelected: allOutfitsSelected,
    toggle: toggleOutfit,
    toggleAll: toggleAllOutfits,
    clear: clearOutfitSelection
  } = useItemSelection(visibleOutfits)
  const outfitFilterEntries = computed(() => [
    { key: 'all', label: outfitLocale.value.all },
    { key: 'pending', label: outfitLocale.value.pending },
    { key: 'uncategorized', label: outfitLocale.value.uncategorized },
    ...outfitTags.value.map((tag) => ({ key: `tag:${tag}`, label: tag }))
  ])
  function resetOutfitView() {
    clearOutfitSelection()
    activeOutfitFilter.value = 'all'
  }
  function changeOutfitFilter(filter: OutfitFilter) {
    selectedOutfitIds.value = new Set()
    activeOutfitFilter.value = filter
  }
  function openOutfitEditor(outfit: OutfitItem | null = null) {
    editingOutfit.value = outfit
    isOutfitEditorVisible.value = true
  }
  function applyOutfitTags(tags: string[]) {
    outfitTags.value = tags
    if (
      activeOutfitFilter.value.startsWith('tag:') &&
      !tags.includes(activeOutfitFilter.value.slice(4))
    )
      activeOutfitFilter.value = 'all'
  }

  /** 重新扫描搭配方案并应用结果；提示由上层流程统一决定。 */
  function applyOutfitLibraryResult(result: OutfitLibraryResult) {
    // 导入等直接应用结果也使旧读取失效，不能让迟到的快照覆盖已提交的新数据。
    outfitLoadGeneration++
    const previousPreviewId = activeView.value === 'outfits' ? currentPreview.value?.id : null
    releasePhotoUrls(outfits.value)
    unreadableOutfitCount.value = result.unreadableCount ?? 0
    outfits.value = result.outfits
    applyOutfitTags(result.tags)
    const validOutfitIds = new Set(result.outfits.map((outfit) => outfit.id))
    selectedOutfitIds.value = new Set(
      [...selectedOutfitIds.value].filter((id) => validOutfitIds.has(id))
    )
    if (previousPreviewId)
      currentPreview.value =
        result.outfits.find((outfit) => outfit.id === previousPreviewId) ?? null
  }

  /** 扫描搭配方案并在当前任务仍有效时应用结果。 */
  let outfitLoadGeneration = 0
  let disposed = false
  async function reloadOutfitCollection() {
    const generation = ++outfitLoadGeneration
    const library = await readOutfitCollection()
    if (disposed || generation !== outfitLoadGeneration) {
      releasePhotoUrls(library.outfits)
      return
    }
    applyOutfitLibraryResult({ ...library, importedSharedCount: 0, failedCount: 0 })
  }
  async function refreshOutfitLibrary(
    promptSharedAccess = false,
    source?: SharedOutfitSource
  ): Promise<OutfitLibraryResult> {
    const generation = ++outfitLoadGeneration
    const result = await readOutfitLibrary(
      source ?? (await ensureSharedOutfitSource(promptSharedAccess))
    )
    if (!disposed && generation === outfitLoadGeneration) applyOutfitLibraryResult(result)
    else releasePhotoUrls(result.outfits)
    return result
  }
  if (getCurrentScope())
    onScopeDispose(() => {
      disposed = true
      outfitLoadGeneration++
      releasePhotoUrls(outfits.value)
    })
  /** 保存全局搭配并重新读取收藏库，成功后关闭编辑窗口。 */
  async function handleSaveOutfit(input: Omit<SaveOutfitInput, 'outfit'>) {
    if (isAnyFileOperationBusy.value) return
    activeOperation.value = 'saving-outfit'
    showOutfitStatus(outfitLocale.value.saving, 'info', true)
    try {
      await saveOutfit({ ...input, outfit: editingOutfit.value ?? undefined })
      const wasEditing = Boolean(editingOutfit.value)
      await reloadOutfitCollection()
      isOutfitEditorVisible.value = false
      editingOutfit.value = null
      showOutfitStatus(outfitLocale.value.operations.saveSucceeded(wasEditing), 'success')
    } catch (error) {
      showOutfitStorageError(error)
    } finally {
      if (activeOperation.value === 'saving-outfit') activeOperation.value = null
    }
  }

  /** 新增搭配标签。参数：用户输入的原始标签文本。 */
  async function addOutfitTag(rawTag: string, selectInEditor = false) {
    if (isAnyFileOperationBusy.value) return
    const tag = normalizeOutfitTag(rawTag)
    if (!isValidOutfitTag(tag)) {
      showOutfitStatus(outfitLocale.value.operations.invalidTag(MAX_OUTFIT_TAG_LENGTH), 'warning')
      return
    }
    if (isReservedOutfitTag(tag) || outfitTags.value.includes(tag)) {
      showOutfitStatus(outfitLocale.value.operations.duplicateOrReservedTag, 'warning')
      return
    }
    if (outfitTags.value.length >= MAX_OUTFIT_TAGS) {
      showOutfitStatus(outfitLocale.value.operations.tagLimitReached(MAX_OUTFIT_TAGS), 'warning')
      return
    }
    activeOperation.value = 'mutating-outfits'
    try {
      outfitTags.value = await saveOutfitTags([tag, ...outfitTags.value], outfitTags.value)
      outfitSidebarRef.value?.closeTagInput()
      if (selectInEditor) outfitEditorRef.value?.selectCreatedTag(tag)
      showOutfitStatus(outfitLocale.value.operations.tagAdded)
    } catch (error) {
      showOutfitStorageError(error)
    } finally {
      if (activeOperation.value === 'mutating-outfits') activeOperation.value = null
    }
  }

  /** 保存用户在左侧栏调整后的标签顺序。参数：tags 为拖拽完成后的完整标签数组。 */
  async function reorderOutfitTags(tags: string[]) {
    if (isAnyFileOperationBusy.value) return
    const previousTags = [...outfitTags.value]
    outfitTags.value = [...tags]
    activeOperation.value = 'mutating-outfits'
    try {
      outfitTags.value = await saveOutfitTags(tags, previousTags)
    } catch (error) {
      outfitTags.value = previousTags
      showOutfitStorageError(error)
    } finally {
      if (activeOperation.value === 'mutating-outfits') activeOperation.value = null
    }
  }

  async function removeOutfitTag(tag: string) {
    if (isAnyFileOperationBusy.value) return
    const usedCount = outfits.value.filter((outfit) => outfit.tags[0] === tag).length
    if (usedCount) {
      const confirmed = await openConfirmDialog({
        title: outfitLocale.value.operations.deleteTagTitle,
        message: outfitLocale.value.operations.deleteTagMessage(tag, usedCount),
        tone: 'warning',
        confirmLabel: outfitLocale.value.operations.deleteTagTitle,
        cancelLabel: locale.value.app.dialogCancel
      })
      if (!confirmed) return
    }
    try {
      activeOperation.value = 'mutating-outfits'
      const result = await deleteOutfitTag(tag)
      const byId = new Map(outfits.value.map((item) => [item.id, item]))
      const matchesView =
        byId.size === result.previousRecords.length &&
        result.previousRecords.every((previous) => {
          const item = byId.get(previous.id)
          return item && JSON.stringify(normalizeOutfitRecord(item)) === JSON.stringify(previous)
        })
      if (matchesView) {
        // 保留图片对象及当前预览，直接回填事务已提交的字段。
        for (const { id, tags, updatedAt } of result.updatedRecords)
          Object.assign(byId.get(id)!, { tags, updatedAt })
        applyOutfitTags(result.tags)
      } else {
        await reloadOutfitCollection()
      }
      showOutfitStatus(outfitLocale.value.operations.tagDeleted)
    } catch (error) {
      await reloadOutfitCollection().catch(() => undefined)
      showOutfitStorageError(error)
    } finally {
      if (activeOperation.value === 'mutating-outfits') activeOperation.value = null
    }
  }

  async function copyOutfitCode(outfit: OutfitItem) {
    if (!outfit.code) return
    await copyOutfitCodeValue(outfit.code)
  }

  /** 统一复制搭配码并通过顶部操作通知反馈结果。 */
  async function copyOutfitCodeValue(code: string) {
    if (!code) return
    if (await copyTextToClipboard(code)) {
      showOutfitStatus(locale.value.app.copySucceeded)
    } else showOutfitStatus(locale.value.app.copyFailed(code), 'warning')
  }

  /** 删除单个搭配方案，先弹确认框再执行删除。参数：outfit 为待删除的搭配方案。 */
  async function removeOutfit(outfit: OutfitItem) {
    if (isAnyFileOperationBusy.value) return
    const confirmed = await openConfirmDialog({
      title: outfitLocale.value.operations.deleteOutfitTitle,
      message:
        outfitLocale.value.operations.confirmPermanentDelete +
        (await backupDeleteWarning('outfits', options.language?.value ?? 'zh')),
      tone: 'danger',
      confirmLabel: outfitLocale.value.operations.permanentlyDelete,
      cancelLabel: locale.value.app.dialogCancel
    })
    if (!confirmed) return
    activeOperation.value = 'mutating-outfits'
    try {
      await deleteOutfit(outfit, true)
      releasePhotoUrl(outfit)
      if (currentPreview.value?.id === outfit.id) currentPreview.value = null
      selectedOutfitIds.value = new Set(
        [...selectedOutfitIds.value].filter((id) => id !== outfit.id)
      )
      outfits.value = outfits.value.filter((item) => item.id !== outfit.id)
      showOutfitStatus(outfitLocale.value.operations.outfitDeleted)
    } catch (error) {
      await reloadOutfitCollection().catch(() => undefined)
      showOutfitStorageError(error)
    } finally {
      if (activeOperation.value === 'mutating-outfits') activeOperation.value = null
    }
  }

  /** 永久删除当前选中的搭配方案。参数：无；删除结果不会进入最近删除。 */
  async function deleteSelectedOutfits() {
    const targets = visibleOutfits.value.filter((outfit) => selectedOutfitIds.value.has(outfit.id))
    if (!targets.length || isAnyFileOperationBusy.value) return
    const confirmed = await openConfirmDialog({
      title: outfitLocale.value.operations.deleteSelectedTitle,
      message: outfitLocale.value.operations.confirmPermanentDelete,
      tone: 'danger',
      confirmLabel: outfitLocale.value.operations.permanentlyDelete,
      cancelLabel: locale.value.app.dialogCancel
    })
    if (!confirmed) return
    if (
      targets.length === outfits.value.length &&
      (await backupDeleteWarning('outfits', options.language?.value ?? 'zh'))
    ) {
      const cleared = await openConfirmDialog({
        title:
          options.language?.value === 'en' ? 'Clear the computer copy too?' : '同时清空电脑副本？',
        message:
          options.language?.value === 'en'
            ? 'All outfit records and their images will also be removed from the latest computer backup.'
            : '这次删除覆盖全部搭配记录。同步后，电脑最新副本中的全部搭配记录和图片也会删除，不能撤销。',
        tone: 'danger',
        confirmLabel: outfitLocale.value.operations.permanentlyDelete,
        cancelLabel: locale.value.app.dialogCancel
      })
      if (!cleared) return
    }
    activeOperation.value = 'mutating-outfits'
    showOutfitStatus(outfitLocale.value.operations.deletingSelected, 'info', true)
    try {
      const result = await deleteOutfits(targets, true)
      const deletedIds = new Set(result.deleted.map((item) => item.id))
      result.deleted.forEach(releasePhotoUrl)
      if (currentPreview.value && deletedIds.has(currentPreview.value.id))
        currentPreview.value = null
      selectedOutfitIds.value = new Set(
        [...selectedOutfitIds.value].filter((id) => !deletedIds.has(id))
      )
      reportPartialFailure('outfits', 'delete-selected', result.failedNames.length, {
        succeededCount: deletedIds.size
      })
      outfits.value = outfits.value.filter((item) => !deletedIds.has(item.id))
      showOutfitStatus(
        outfitLocale.value.operations.deletedSelected(deletedIds.size, result.failedNames.length),
        result.failedNames.length ? 'warning' : 'success'
      )
    } catch (error) {
      await reloadOutfitCollection().catch(() => undefined)
      showOutfitStorageError(error)
    } finally {
      if (activeOperation.value === 'mutating-outfits') activeOperation.value = null
    }
  }

  /** 通过浏览器直接下载搭配码 ZIP。 */
  async function exportOutfits() {
    if (isAnyFileOperationBusy.value || (!outfits.value.length && !outfitTags.value.length)) return
    activeOperation.value = 'exporting-outfits'
    showOutfitStatus(outfitLocale.value.exporting, 'info', true, 'outfits-export')
    try {
      const { exportOutfitBackup } = await import('../utils/outfit/outfitBackup')
      const result = await exportOutfitBackup()
      publishStatus({
        type: 'custom',
        source: 'outfits-export',
        downloadFiles: takeDownloadFiles('outfits'),
        message: outfitLocale.value.operations.exportSucceeded(
          result.fileNames.join('、'),
          result.count
        ),
        tone: 'success'
      })
    } catch (error) {
      showOutfitStorageError(error, 'outfits-export')
    } finally {
      if (activeOperation.value === 'exporting-outfits') activeOperation.value = null
      takeDownloadFiles('outfits')
    }
  }

  async function importOutfits(event: Event) {
    const input = event.target as HTMLInputElement
    onImportPicked()
    const file = input.files?.[0]
    input.value = ''
    if (!file || isAnyFileOperationBusy.value) return
    activeOperation.value = 'importing-outfits'
    showOutfitStatus(outfitLocale.value.importing, 'info', true)
    try {
      await assertBackupKind(file, 'outfits')
      const { importOutfitBackup } = await import('../utils/outfit/outfitBackup')
      const result = await importOutfitBackup(file)
      applyOutfitLibraryResult(result.library)
      const tagNote = result.rejectedTagCount
        ? outfitLocale.value.operations.rejectedTags(result.rejectedTagCount)
        : ''
      showOutfitStatus(
        outfitLocale.value.operations.importCompleted(
          result.addedCount,
          result.duplicateCount,
          result.failedCount,
          tagNote
        ),
        result.failedCount || result.rejectedTagCount ? 'warning' : 'success'
      )
      reportPartialFailure('outfits', 'import-backup', result.failedCount, {
        savedCount: result.addedCount
      })
    } catch (error) {
      if (isBackupInputError(error))
        showOutfitStatus(
          backupInputMessage(error, options.language?.value ?? 'zh', 'outfits')!,
          'warning'
        )
      else showOutfitStorageError(error)
    } finally {
      if (activeOperation.value === 'importing-outfits') activeOperation.value = null
    }
  }

  return {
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
    applyOutfitLibraryResult,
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
  }
}
