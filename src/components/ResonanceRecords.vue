<script setup lang="ts">
import CrownOutfitName from './CrownOutfitName.vue'
import CatalogQuality from './CatalogQuality.vue'
import { vSegmentedIndicator } from '../utils/segmentedIndicator'
import { vCardReveal } from '../utils/cardReveal'
import { takeDownloadFiles } from '../utils/backup/downloadFallback'
import { downloadBackupBlob } from '../utils/backup/zipBackup'
import { reportError as captureDiagnosticError } from '../utils/errorReporting/errorReporter'
import ContentLoadingSurface from './ContentLoadingSurface.vue'
import { backupBaseName } from '../utils/backup/backupName'
import MobileEmptyScreenshot from './MobileEmptyScreenshot.vue'
import { useCompactLayout } from '../composables/useCompactLayout'
import { useModuleOperation } from '../composables/useOperationCoordinator'
const trackOperation = useModuleOperation('resonance')
import ResonanceDataActions from './ResonanceDataActions.vue'
import { confirmPageReload, lazyFeature } from '../utils/lazyFeature'
import ArchiveCloudActions from './ArchiveCloudActions.vue'
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { useAfterArchiveMotion } from '../composables/useAfterArchiveMotion'
import ConfirmDialog from './ConfirmDialog.vue'
import { ChevronRight } from 'lucide-vue-next'
import { catalogResources } from '../utils/gongeo/catalogResources'
import type { MakeupCatalogData } from '../utils/loadMakeupCatalog'
import type { MakeupEntry } from '../utils/makeupCatalog'
import { groupWardrobeEntries, wardrobeFamilyKey } from '../utils/wardrobe/wardrobeFamilies'
import { useLatestRequest } from '../composables/useLatestRequest'
import type { WardrobeCatalog, WardrobeEntry } from '../utils/wardrobe/wardrobeCatalog'
import { emptyWardrobe, loadWardrobe } from '../utils/wardrobe/wardrobeStorage'
import type { Language } from '../i18n/types'
import { messages } from '../i18n'
import { createResonanceExport } from '../utils/resonance/resonanceFile'
import {
  sortResonanceParts,
  sortResonanceRecords,
  type ResonanceBannerOrder,
  type ResonanceRarityFilter
} from '../utils/resonance/resonanceView'
import { loadResonanceRecords, clearResonanceRecords } from '../utils/resonance/resonanceStorage'
import type {
  ResonanceLocalizedName,
  ResonanceRecord,
  ResonanceSet
} from '../utils/resonance/resonanceTypes'

const props = withDefaults(
  defineProps<{
    language?: Language
    bannerOrder?: ResonanceBannerOrder
    rarityFilter?: ResonanceRarityFilter
    disabled?: boolean
    mobileActionsTarget?: string
  }>(),
  { language: 'zh', bannerOrder: 'newest', rarityFilter: 'all' }
)
const t = computed(() => messages[props.language].resonance)
const emit = defineEmits<{
  notice: [
    payload: {
      message: string
      tone: 'success' | 'warning' | 'error'
      source: 'resonance'
      downloadFiles?: File[]
    }
  ]
  clearNotice: []
  recordsChange: [records: ResonanceRecord[]]
}>()

const assets = shallowRef<typeof import('./resonanceRecordAssets')>()
const previewCatalog = shallowRef<WardrobeCatalog | null>(null)
const previewSnapshot = ref(emptyWardrobe())
const outfitPreview = shallowRef<WardrobeEntry | null>(null)
const expandedRecordId = ref<string | null>(null)
const formFamilies = computed(() => groupWardrobeEntries(previewCatalog.value?.entries ?? []))
const outfitAnchor = (id: string) => document.getElementById(`resonance-outfit-anchor-${id}`)
function formEntry(id: string) {
  const entry = previewCatalog.value?.byId.get(id)
  return entry?.kind === 'outfit' &&
    (formFamilies.value.get(wardrobeFamilyKey(entry))?.length ?? 0) > 1
    ? entry
    : null
}
function setRecordExpanded(id: string, open: boolean) {
  if (open) expandedRecordId.value = id
  else if (expandedRecordId.value === id) expandedRecordId.value = null
}
watch(
  () => [props.bannerOrder, props.rarityFilter, props.disabled],
  () => {
    expandedRecordId.value = null
  }
)
const contextRequest = useLatestRequest()
/** 后台补齐形态与拥有信息，不阻塞共鸣记录的展示。 */
async function loadFormContext() {
  if (!assets.value) return
  const request = contextRequest.begin()
  const results = await Promise.allSettled([assets.value.loadWardrobeCatalog(), loadWardrobe()])
  if (!request.isCurrent()) return
  if (results[0].status === 'fulfilled') previewCatalog.value = results[0].value
  if (results[1].status === 'fulfilled') previewSnapshot.value = results[1].value
}
const itemPreview = shallowRef<WardrobeEntry | null>(null)
const previewRequest = useLatestRequest()
const makeupRequest = useLatestRequest()
const makeupRelationRequest = useLatestRequest()
const makeupByOutfit = shallowRef<Map<string, string[]>>(new Map())
const makeupData = shallowRef<MakeupCatalogData | null>(null)
const makeupPreview = shallowRef<MakeupEntry | null>(null)
const makeupLoading = ref<string | null>(null)

/** 只读取关联索引，不为无妆容的套装显示无效入口。 */
async function loadMakeupRelations() {
  const request = makeupRelationRequest.begin()
  try {
    const rows = await catalogResources.makeupOutfits()
    if (!request.isCurrent()) return
    makeupByOutfit.value = new Map<string, string[]>(
      rows.map(([outfitId, ids]) => [
        String(outfitId),
        [...new Set((Array.isArray(ids) ? ids : [ids]).map(String))]
      ])
    )
  } catch (error) {
    if (request.isCurrent()) {
      makeupByOutfit.value = new Map()
      captureDiagnosticError(error, { module: 'resonance', action: 'load-makeup-relations' })
    }
  }
}

async function openMakeup(record: ResonanceRecord) {
  if (!assets.value || props.disabled || makeupLoading.value) return
  const request = makeupRequest.begin()
  makeupLoading.value = record.id
  try {
    const data = makeupData.value ?? (await assets.value.loadMakeupCatalog())
    if (!request.isCurrent()) return
    const makeupIds = makeupByOutfit.value.get(record.outfitId) ?? []
    const entry = makeupIds.map((id) => data.entries.find((item) => item.id === id)).find(Boolean)
    if (!entry) throw new Error('MAKEUP_NOT_FOUND')
    makeupData.value = data
    makeupPreview.value = entry
  } catch (error) {
    if (request.isCurrent()) {
      captureDiagnosticError(error, { module: 'resonance', action: 'load-makeup-detail' })
      notify(
        props.language === 'zh'
          ? '妆容详情加载失败，请重试。'
          : 'Makeup details could not be loaded. Retry.',
        'error'
      )
    }
  } finally {
    if (request.isCurrent()) makeupLoading.value = null
  }
}

const itemOutfits = computed(() =>
  (previewCatalog.value?.entries ?? []).filter(
    (entry) =>
      entry.kind === 'outfit' && !!itemPreview.value && entry.parts.includes(itemPreview.value.id)
  )
)
async function openPreview(id: string, kind: 'outfit' | 'item') {
  expandedRecordId.value = null
  if (!assets.value) return
  contextRequest.invalidate()
  const request = previewRequest.begin()
  try {
    const [catalog, snapshot] = await Promise.all([
      assets.value.loadWardrobeCatalog(),
      loadWardrobe()
    ])
    if (!request.isCurrent()) return
    const entry = catalog.byId.get(id)
    if (!entry || entry.kind !== kind) throw new Error('DETAIL_UNAVAILABLE')
    previewCatalog.value = catalog
    previewSnapshot.value = snapshot
    if (kind === 'outfit') outfitPreview.value = entry
    else itemPreview.value = entry
  } catch (error) {
    if (request.isCurrent())
      captureDiagnosticError(error, { module: 'resonance', action: 'load-detail' })
    if (request.isCurrent())
      notify(
        props.language === 'zh'
          ? '详情加载失败，请稍后重试。'
          : 'Details could not be loaded. Please retry.',
        'error'
      )
  }
}
const records = ref<ResonanceRecord[]>([])
const recordsRead = ref(false)
const motionReady = ref(false)
// 先确认是否有数据：空记录不等待工具栏动画，也不展示卡片骨架。
const recordsLoaded = computed(
  () => recordsRead.value && (!records.value.length || (motionReady.value && !!assets.value))
)
const loadFailure = ref<'records' | 'assets'>()
const selectedSet = ref<Record<string, 1 | 2>>({})
const compactLayout = useCompactLayout()
// 首次打开时才加载导入窗口，之后保留组件以完成关闭动画。
const showAddDialog = ref<boolean>()
const DataImportWindow = lazyFeature(
  () => import('./DataImportWindow.vue'),
  () => props.language,
  { active: () => !!showAddDialog.value, cancel: () => (showAddDialog.value = false) }
)
const showClearConfirm = ref(false)
const clearing = ref(false)
let hasActiveNotice = false
const sortedRecords = computed(() =>
  sortResonanceRecords(records.value, props.bannerOrder, props.rarityFilter)
)
watch(records, (value) => emit('recordsChange', value), { flush: 'sync' })
const clearConfirmLabel = computed(() => (clearing.value ? t.value.clearing : t.value.clearConfirm))

function displayName(value: ResonanceLocalizedName): string {
  return value[props.language] || value.zh || value.en
}

function notify(message: string, tone: 'success' | 'warning' | 'error', downloadFiles?: File[]) {
  hasActiveNotice = true
  emit('notice', {
    message,
    tone,
    source: 'resonance',
    ...(downloadFiles?.length ? { downloadFiles } : {})
  })
}

function clearNotice() {
  if (!hasActiveNotice) return
  hasActiveNotice = false
  emit('clearNotice')
}

function outfitPulls(record: ResonanceRecord): { total: number; average: number } {
  const obtained = record.sets.flatMap((set) => set.parts).filter((part) => part.pullNumber > 0)
  const total = obtained.reduce((sum, part) => sum + part.pullNumber, 0)
  return { total, average: obtained.length ? total / obtained.length : 0 }
}
/** 两端按套共用统计口径；补录计入拥有进度，但不参与真实抽数和均值。 */
function setSummary(set: ResonanceSet) {
  const parts = set.parts
  const known = parts.filter((part) => part.pullNumber > 0 && !part.manual)
  const total = known.reduce((sum, part) => sum + part.pullNumber, 0)
  return {
    owned: parts.filter((part) => part.pullNumber > 0 || part.manual).length,
    count: parts.length,
    total: known.length ? String(total) : '—',
    average: known.length ? (total / known.length).toFixed(1) : '—',
    manual: parts.some((part) => part.manual && !part.gift)
  }
}

// 记录变化时统一统计和排序，切换套数或弹窗不重复扫描部件。
const recordViews = computed(() =>
  sortedRecords.value.map((record) => ({
    record,
    isCrown: previewCatalog.value?.byId.get(record.outfitId)?.quality === 8,
    pulls: outfitPulls(record),
    sets: record.sets.map((set) => ({
      setNumber: set.setNumber,
      summary: setSummary(set),
      parts: sortResonanceParts(set.parts)
    }))
  }))
)
/** 桌面上下呈现全部套数，移动端只渲染选中套，跨断点保留手机选择。 */
const displayedRecords = computed(() =>
  recordViews.value.map((view) => {
    const currentSet = view.sets[(selectedSet.value[view.record.id] ?? 1) - 1]!
    return {
      ...view,
      currentSet,
      displayedSets: compactLayout.value ? [currentSet] : view.sets
    }
  })
)

function openDialog() {
  if (props.disabled) return
  clearNotice()
  showAddDialog.value = true
}
function exportRecords() {
  if (props.disabled) return
  if (!records.value.length) return
  try {
    const blob = new Blob([JSON.stringify(createResonanceExport(records.value), null, 2)], {
      type: 'application/json'
    })
    downloadBackupBlob(backupBaseName('共鸣记录') + '.json', blob, 'resonance')
    notify(t.value.exportSuccess, 'success', takeDownloadFiles('resonance'))
  } catch (error) {
    captureDiagnosticError(error, { module: 'resonance', action: 'export' })
    notify(t.value.exportError, 'error')
    takeDownloadFiles('resonance')
  }
}
let clearBaseline: ResonanceRecord[] = []
function requestClearRecords() {
  if (!records.value.length || clearing.value) return
  clearNotice()
  clearBaseline = JSON.parse(JSON.stringify(records.value)) as ResonanceRecord[]
  showClearConfirm.value = true
}

function closeClearConfirm() {
  if (!clearing.value) {
    clearNotice()
    showClearConfirm.value = false
  }
}

async function clearRecords() {
  return trackOperation(async () => {
    if (props.disabled || clearing.value || !records.value.length) return
    clearing.value = true
    clearNotice()
    try {
      await clearResonanceRecords(clearBaseline)
      records.value = []
      selectedSet.value = {}
      showClearConfirm.value = false
      notify(t.value.clearSuccess, 'success')
    } catch (error) {
      captureDiagnosticError(error, { module: 'resonance', action: 'clear' })
      notify(t.value.clearError, 'error')
    } finally {
      clearing.value = false
    }
  })
}

/** 与衣橱保持相同刷新契约，调用方可汇总已保存但刷新失败的情况。 */
async function reload(): Promise<boolean> {
  loadFailure.value = undefined
  return trackOperation(async () => {
    try {
      expandedRecordId.value = null
      records.value = await loadResonanceRecords()
      selectedSet.value = {}
      recordsRead.value = true
      if (records.value.length && !assets.value) {
        assets.value = await import('./resonanceRecordAssets')
      }
      return true
    } catch (error) {
      loadFailure.value = records.value.length && !assets.value ? 'assets' : 'records'
      captureDiagnosticError(error, { module: 'resonance', action: 'load' })
      if (loadFailure.value === 'assets') return false
      notify(
        props.language === 'zh'
          ? '共鸣记录读取失败，请刷新页面后重试。'
          : 'Records could not be loaded. Reload the page and retry.',
        'error'
      )
      return false
    }
  })
}
// 本地读取立即开始，非空记录及后续图鉴准备仍避开手机工具栏入场动画。
onMounted(reload)
useAfterArchiveMotion(() => {
  motionReady.value = true
})
watch([records, recordsLoaded], () => {
  if (recordsLoaded.value && records.value.length) {
    void loadFormContext()
    void loadMakeupRelations()
  }
})
defineExpose({ reload })
</script>

<template>
  <section class="resonance-page" aria-labelledby="resonance-title">
    <header class="gallery-header resonance-header">
      <div>
        <h2 id="resonance-title">{{ t.title }}</h2>
      </div>
      <ResonanceDataActions
        :t="t"
        :mobile-target="mobileActionsTarget"
        :label="language === 'zh' ? '共鸣操作' : 'Resonance actions'"
        :cloud-label="language === 'zh' ? '云端' : 'Cloud'"
        :add-disabled="disabled"
        :clear-disabled="disabled || !records.length || clearing"
        :export-disabled="disabled || !records.length"
        @add="openDialog"
        @clear="requestClearRecords"
        @export="exportRecords"
      >
        <template #cloud
          ><ArchiveCloudActions
            :language="language"
            :disabled="disabled || showAddDialog || showClearConfirm"
        /></template>
      </ResonanceDataActions>
    </header>

    <ContentLoadingSurface
      :loading="!recordsLoaded && !loadFailure"
      :label="language === 'zh' ? '正在加载共鸣记录…' : 'Loading resonance records…'"
    >
      <template #skeleton>
        <div v-if="records.length" class="resonance-list">
          <article v-for="index in 2" :key="index" class="resonance-record" data-skeleton-card>
            <div class="resonance-record-heading" data-load-block>
              <div class="resonance-record-title-row"
                ><h3 class="skeleton-title" data-skeleton-block>&nbsp;</h3></div
              >
              <p class="resonance-overall-summary skeleton-summary" data-skeleton-block>&nbsp;</p>
              <p class="resonance-mobile-progress" data-skeleton-block>&nbsp;</p>
            </div>
            <div class="resonance-set-switch" data-skeleton-block>
              <button v-for="set in 2" :key="set" type="button">&nbsp;</button>
            </div>
            <div class="resonance-mobile-details" data-skeleton-block
              ><p class="resonance-set-summary">&nbsp;</p></div
            >
            <div class="resonance-record-body">
              <div class="resonance-outfit-preview"
                ><div class="resonance-outfit-image" data-skeleton-block></div
              ></div>
              <div class="resonance-sets">
                <section v-for="set in compactLayout ? 1 : 2" :key="set" class="resonance-set-row">
                  <div
                    v-if="!compactLayout"
                    class="resonance-desktop-set-heading"
                    data-skeleton-block
                    >&nbsp;</div
                  >
                  <div class="resonance-parts"
                    ><span
                      v-for="part in 10"
                      :key="part"
                      class="resonance-part"
                      data-skeleton-block
                    ></span
                  ></div>
                </section>
              </div>
            </div>
          </article>
        </div>
      </template>
      <div v-if="loadFailure" class="resonance-empty" role="alert">
        <p v-if="loadFailure === 'assets'">{{
          language === 'zh'
            ? '页面资源加载失败。重试后仍无法显示时，请先保存当前内容，再刷新页面。'
            : 'Page resources could not load. Retry first. If this continues, save your edits and reload.'
        }}</p>
        <p v-else>{{
          language === 'zh' ? '共鸣记录加载失败，请重试。' : 'Could not load records. Please retry.'
        }}</p>
        <button type="button" class="primary-button" @click="reload">{{
          language === 'zh' ? '重新加载' : 'Retry'
        }}</button>
        <button
          v-if="loadFailure === 'assets'"
          type="button"
          class="confirm-dialog-button ghost"
          @click="confirmPageReload(language)"
        >
          {{ language === 'zh' ? '刷新页面' : 'Reload page' }}
        </button>
      </div>
      <div v-else-if="!records.length" class="resonance-empty">
        <h3>{{ t.emptyTitle }}</h3>
        <p>{{ t.emptyDescription }}</p>
        <MobileEmptyScreenshot page="resonance" :language="language" />
        <MobileEmptyScreenshot page="wardrobe" :language="language" />
      </div>

      <div v-else-if="!sortedRecords.length" class="resonance-empty">
        <h3>{{ t.noMatchingRarity }}</h3>
      </div>

      <div v-else-if="assets" class="resonance-list">
        <article
          v-for="(
            { record, isCrown, pulls, currentSet, displayedSets }, recordIndex
          ) in displayedRecords"
          :id="`resonance-record-${record.id}`"
          :key="record.id"
          class="resonance-record"
        >
          <div class="resonance-record-heading" data-load-block>
            <div class="resonance-record-title-row">
              <div class="resonance-title-actions">
                <h3 :title="`${displayName(record.outfitName)} ${t.rarity(record.rarity)}`">
                  <span class="resonance-outfit-title"
                    ><CrownOutfitName v-if="isCrown">{{
                      displayName(record.outfitName)
                    }}</CrownOutfitName
                    ><template v-else>{{ displayName(record.outfitName) }}</template></span
                  >
                  <CatalogQuality v-if="isCrown" :quality="8" :language="language" /><span
                    v-else
                    class="resonance-rarity-tag"
                    >{{ record.rarity }} ★</span
                  >
                </h3>
                <button
                  v-if="makeupByOutfit.has(record.outfitId)"
                  type="button"
                  class="resonance-makeup-link"
                  :disabled="disabled || makeupLoading !== null"
                  @click="openMakeup(record)"
                >
                  {{
                    makeupLoading === record.id
                      ? language === 'zh'
                        ? '正在加载…'
                        : 'Loading…'
                      : language === 'zh'
                        ? '查看妆容'
                        : 'View makeup'
                  }}
                  <ChevronRight :size="15" aria-hidden="true" />
                </button>
              </div>
              <span class="resonance-banner-name" :title="displayName(record.bannerName)">{{
                displayName(record.bannerName)
              }}</span>
            </div>
            <p class="resonance-overall-summary">
              <span class="resonance-summary-group">
                <span class="resonance-summary-label">{{
                  language === 'zh' ? '总抽数' : 'Total pulls'
                }}</span>
                <strong>{{ pulls.total }}</strong>
              </span>
              <span class="resonance-summary-group">
                <span class="resonance-summary-label">{{
                  language === 'zh' ? '平均抽数' : 'Average pulls'
                }}</span>
                <strong>{{ pulls.average.toFixed(1) }}</strong>
              </span>
            </p>
            <p class="resonance-mobile-progress">{{
              t.ownedProgress(currentSet.summary.owned, currentSet.summary.count)
            }}</p>
          </div>
          <!-- 切换按钮直接相对卡片定位，避免摘要入场的 transform 改变绝对定位参照。 -->
          <div
            v-segmented-indicator
            class="resonance-set-switch"
            role="group"
            :aria-label="t.setSelection"
          >
            <button
              v-for="set in record.sets"
              :key="set.setNumber"
              type="button"
              :aria-pressed="(selectedSet[record.id] ?? 1) === set.setNumber"
              @click="selectedSet[record.id] = set.setNumber"
              >{{ set.setNumber === 1 ? t.setOne : t.setTwo }}</button
            >
          </div>
          <div class="resonance-mobile-details" data-load-block>
            <p class="resonance-set-summary" aria-live="polite">
              <span>{{ t.setPulls(currentSet.summary.total) }}</span>
              <span>{{ t.knownAverage(currentSet.summary.average) }}</span>
            </p>
            <p v-if="currentSet.summary.manual" class="resonance-manual-note">{{
              t.manualStatsNote
            }}</p>
          </div>
          <div class="resonance-record-body">
            <div
              :id="`resonance-outfit-anchor-${record.id}`"
              class="resonance-outfit-preview"
              data-load-block
            >
              <button
                type="button"
                class="resonance-outfit-image"
                :class="{ 'is-crown-quality': isCrown }"
                :aria-label="displayName(record.outfitName)"
                @click="openPreview(record.outfitId, 'outfit')"
                ><assets.CatalogImage
                  :language="language"
                  referrerpolicy="strict-origin-when-cross-origin"
                  :src="record.outfitImageUrl"
                  :index="recordIndex * 100"
                  :alt="displayName(record.outfitName)"
              /></button>
              <assets.WardrobeFormPopover
                v-if="formEntry(record.outfitId)"
                :entry="formEntry(record.outfitId)!"
                :catalog="previewCatalog"
                :snapshot="previewSnapshot"
                :language="language"
                :disabled="disabled"
                :anchor="() => outfitAnchor(record.id)"
                :desktop-bottom-offset="44"
                :open="expandedRecordId === record.id"
                @update:open="setRecordExpanded(record.id, $event)"
                @select="openPreview($event.id, 'outfit')"
              />
            </div>
            <div class="resonance-sets">
              <section v-for="set in displayedSets" :key="set.setNumber" class="resonance-set-row">
                <div v-if="!compactLayout" class="resonance-desktop-set-heading">
                  <h4>{{ set.setNumber === 1 ? t.setOne : t.setTwo }}</h4>
                  <span>{{ t.setPulls(set.summary.total) }}</span>
                  <span>{{ t.knownAverage(set.summary.average) }}</span>
                  <p v-if="set.summary.manual" class="resonance-manual-note">{{
                    t.manualStatsNote
                  }}</p>
                </div>
                <div class="resonance-parts">
                  <button
                    type="button"
                    :aria-label="displayName(part.name)"
                    @click="openPreview(part.id, 'item')"
                    v-for="(part, partIndex) in set.parts"
                    :key="part.id"
                    v-card-reveal="`resonance:${record.id}:${set.setNumber}:${part.id}`"
                    class="resonance-part"
                    data-load-block
                    :class="{
                      'is-even-banner': Number(record.bannerId) % 2 === 0,
                      'is-crown-quality': isCrown,
                      'is-missing': part.pullNumber === 0 && !part.manual
                    }"
                  >
                    <assets.CatalogImage
                      :language="language"
                      referrerpolicy="strict-origin-when-cross-origin"
                      :src="assets.getCatalogImageSource('icon', part.id)"
                      :index="recordIndex * 100 + (set.setNumber - 1) * 30 + partIndex + 1"
                      :alt="displayName(part.name)"
                    />
                    <span
                      class="resonance-pull-number"
                      :class="{ missing: part.pullNumber === 0 && !part.manual }"
                      >{{
                        part.gift
                          ? language === 'zh'
                            ? '赠'
                            : 'Gift'
                          : part.manual
                            ? '*'
                            : part.pullNumber
                      }}</span
                    >
                  </button>
                </div>
              </section>
            </div>
          </div>
        </article>
      </div>
    </ContentLoadingSurface>
    <DataImportWindow
      v-if="showAddDialog !== undefined"
      :visible="showAddDialog"
      :language="language"
      :disabled="disabled || !recordsLoaded"
      @close="showAddDialog = false"
      @imported="reload"
      @notice="notify"
    />

    <ConfirmDialog
      :visible="showClearConfirm"
      :title="t.clearTitle"
      :message="t.clearMessage"
      tone="danger"
      :confirm-label="clearConfirmLabel"
      :cancel-label="t.clearCancel"
      :close-label="t.close"
      @confirm="clearRecords"
      @cancel="closeClearConfirm"
    />
  </section>
  <assets.WardrobeItemDialog
    v-if="assets"
    :item="itemPreview"
    :catalog="previewCatalog"
    :snapshot="previewSnapshot"
    @select-form="itemPreview = $event"
    :outfits="itemOutfits"
    :language="language"
    @close="itemPreview = null"
    @open-outfit="openPreview($event.id, 'outfit')"
  />
  <assets.MakeupDetailDialog
    v-if="assets && makeupData"
    :detail="makeupPreview"
    :entries="makeupData.entries"
    :parts="makeupData.parts"
    :relations="makeupData.relations"
    :outfits="makeupData.relatedOutfits"
    :language="language"
    :layer="223"
    @close="makeupPreview = null"
    @select-form="makeupPreview = $event"
    @select-entry="makeupPreview = $event"
  />
  <assets.WardrobeOutfitDialog
    v-if="assets"
    :detail="outfitPreview"
    :catalog="previewCatalog"
    :snapshot="previewSnapshot"
    :language="language"
    @close="outfitPreview = null"
    @open-outfit="openPreview($event.id, 'outfit')"
  />
</template>

<style scoped>
button.resonance-outfit-image,
button.resonance-part {
  padding: 0;
  border: 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
  box-shadow: var(--photo-shadow);
  transition:
    outline-color var(--motion-fast) ease,
    box-shadow var(--motion-fast) ease;
}
button.resonance-outfit-image {
  --photo-hover-shadow: 0 1px 5px rgba(201, 132, 134, 0.202);
  box-sizing: border-box;
  border: 1px solid var(--line);
  transition:
    border-color var(--motion-fast) ease,
    box-shadow var(--motion-fast) ease;
}
:where(:root[data-theme='dark']) button.resonance-outfit-image {
  --photo-hover-shadow: 0 2px 8px rgba(185, 126, 126, 0.524);
}
button.resonance-outfit-image:hover,
button.resonance-outfit-image:focus-visible {
  border-color: var(--pink-deep);
  box-shadow: var(--photo-hover-shadow);
}
button.resonance-part {
  /* 常态轮廓随底图配色，沿用内侧绘制以免挤压图片。 */
  outline: 1px solid var(--part-outline-color);
  outline-offset: -1px;
}
button.resonance-part:hover,
button.resonance-part:focus-visible {
  outline-color: var(--pink-deep);
  box-shadow: var(--photo-hover-shadow);
}

.resonance-page {
  min-width: 0;
}
.resonance-header {
  margin-bottom: 18px;
}
.resonance-empty {
  display: grid;
  min-height: 280px;
  place-items: center;
  align-content: center;
  gap: 10px;
  padding: 32px;
  border: 1px dashed var(--line);
  border-radius: var(--radius-lg);
  color: var(--muted);
  text-align: center;
}
.resonance-empty h3,
.resonance-empty p {
  margin: 0;
}
.resonance-record {
  scroll-margin-top: calc(var(--sidebar-sticky-top) + 12px);
  margin-bottom: 16px;
  padding: 18px;
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  background: var(--surface);
}
/* 桌面标题两侧允许收缩并省略长名称；移动布局在下方覆盖为纵向摘要。 */
.resonance-record-title-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.resonance-title-actions {
  display: flex;
  align-items: baseline;
  flex: 1;
  min-width: 0;
  gap: 10px;
}
.resonance-makeup-link {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 3px 2px;
  border: 0;
  background: transparent;
  color: var(--pink-deep);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  text-decoration: underline;
  text-decoration-color: currentColor;
  text-decoration-color: color-mix(in srgb, currentColor 50%, transparent);
  text-underline-offset: 3px;
  cursor: pointer;
  transition:
    color var(--motion-fast) ease,
    transform var(--motion-fast) ease;
}
.resonance-makeup-link svg {
  flex: none;
  transition: transform var(--motion-fast) ease;
}
.resonance-makeup-link:hover:not(:disabled) {
  color: var(--menu-hover-text);
}
:global(:root[data-theme='dark'] .resonance-makeup-link:hover:not(:disabled)) {
  color: var(--heading);
}
.resonance-makeup-link:hover:not(:disabled) svg {
  transform: translateX(2px);
}
.resonance-makeup-link:active:not(:disabled) {
  transform: scale(0.97);
}
.resonance-makeup-link:focus-visible {
  outline: 2px solid var(--pink-deep);
  outline-offset: 2px;
}
.resonance-makeup-link:disabled {
  cursor: wait;
  opacity: 0.65;
}
.resonance-record-title-row h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 1 auto;
  min-width: 0;
}
.resonance-outfit-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* 星级沿用衣橱胶囊配色，尺寸适配共鸣记录标题。 */
.resonance-rarity-tag {
  flex: none;
  padding: 2px 9px;
  border-radius: 999px;
  color: #966719;
  background: #fff0c5;
  font-size: 0.78em;
  font-weight: 500;
  line-height: 1.5;
  white-space: nowrap;
}
:root[data-theme='dark'] .resonance-rarity-tag {
  color: #f8d78c;
  background: #59451f;
}
.resonance-record-heading h3,
.resonance-record-heading p {
  margin: 0;
}
.resonance-record-heading p {
  margin-top: 7px;
  color: var(--muted);
  font-size: 13px;
}
.resonance-overall-summary {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 20px;
  font-variant-numeric: tabular-nums;
}
.resonance-summary-group {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  white-space: nowrap;
}
.resonance-summary-group strong {
  color: var(--heading);
  font-weight: 600;
}
.resonance-banner-name {
  max-width: 45%;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--muted);
  font-size: 13px;
  text-align: right;
}
.resonance-record-body {
  display: flex;
  gap: 18px;
  margin-top: 18px;
  align-items: flex-start;
}
.resonance-outfit-preview {
  position: relative;
  flex-shrink: 0;
  width: clamp(140px, 22%, 180px);
  align-self: flex-start;
}
.resonance-outfit-preview .resonance-outfit-image {
  width: 100%;
}
.resonance-outfit-image {
  position: relative;
  flex-shrink: 0;
  /* 电脑立绘随正文宽度变化，上下限避免过小或挤占部件区域。 */
  width: clamp(140px, 22%, 180px);
  aspect-ratio: 448 / 656;
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--archive-background-image, url('../../img/云绸.webp')) center / cover no-repeat;
  background-color: var(--frame-bg);
  /* 背景覆盖整个卡片区域。 */
  background-origin: border-box;
}
.resonance-outfit-image img,
.resonance-part img {
  /* 图片不参与固有尺寸计算，避免撑高比例容器或产生行内基线间隙。 */
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.resonance-outfit-image img[hidden],
.resonance-part img[hidden] {
  display: none;
}
.resonance-sets {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 18px;
}
.resonance-set-row {
  min-width: 0;
}
.resonance-desktop-set-heading {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-bottom: 10px;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
}
.resonance-desktop-set-heading h4 {
  margin: 0;
  color: var(--text);
  font-size: inherit;
}
.resonance-desktop-set-heading .resonance-manual-note {
  flex-basis: 100%;
  margin: 0;
  font-size: 12px;
}
.resonance-parts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(74px, 1fr));
  gap: 10px;
}
.resonance-part {
  --part-outline-color: #e7bfc1;
  position: relative;
  aspect-ratio: 1;
  overflow: visible;
  border-radius: 12px;
  background: var(--archive-pink-card-background) center / 100% 100% no-repeat;
  background-color: var(--frame-bg);
  /* 方形底图按实际宽高铺满，避免移动端亚像素取整留下细条。 */
  background-origin: border-box;
}
.resonance-part.is-even-banner {
  --part-outline-color: #cec4dd;
  background-image: var(--archive-purple-card-background);
}
.resonance-part.is-crown-quality:not(.is-missing) {
  --part-outline-color: #cec4dd;
  background-image: url('../../img/crown-part-background.webp');
  background-size: cover;
}
.resonance-part.is-missing {
  --part-outline-color: #d0d0d3;
  background-image: var(--archive-silver-card-background);
}
.resonance-part img {
  border-radius: inherit;
}
.resonance-pull-number {
  position: absolute;
  right: -4px;
  bottom: -4px;
  display: grid;
  width: 25px;
  height: 25px;
  place-items: center;
  border: 2px solid var(--surface);
  border-radius: 50%;
  background: var(--pink-deep);
  color: #fff;
  font-size: 11px;
  font-weight: 800;
}
.resonance-part.is-crown-quality .resonance-pull-number:not(.missing) {
  background: #9273b1;
}
.resonance-pull-number.missing {
  background: var(--muted);
}
/* 移动卡片由同一张立绘组成摘要，当前套部件独占整行；桌面同时展示两套。 */
.resonance-mobile-details,
.resonance-set-switch,
.resonance-record-heading .resonance-mobile-progress {
  display: none;
}
@media (max-width: 899px) {
  .resonance-record {
    position: relative;
    display: grid;
    grid-template-columns: clamp(64px, 20vw, 80px) minmax(0, 1fr);
    gap: 14px 12px;
    padding: 14px;
  }
  .resonance-record-heading {
    grid-column: 2;
    grid-row: 1;
    align-self: center;
    min-width: 0;
    padding-right: 76px;
  }
  .resonance-record-title-row {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
  .resonance-title-actions {
    flex-wrap: wrap;
    gap: 3px 8px;
    max-width: 100%;
  }
  .resonance-record-title-row h3 {
    flex: 0 1 auto;
    min-width: 0;
    max-width: 100%;
    font-size: 16px;
    line-height: 1.4;
  }
  .resonance-outfit-title {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .resonance-banner-name {
    max-width: 100%;
    white-space: normal;
    overflow-wrap: anywhere;
    text-align: left;
    font-size: 12px;
    line-height: 1.5;
  }
  /* 整体统计沿用两套合计，置于卡池名和当前套进度之间；每个指标完整换行。 */
  .resonance-record-heading .resonance-overall-summary {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    font-size: 12px;
    line-height: 1.5;
    font-variant-numeric: tabular-nums;
  }
  .resonance-overall-summary > span {
    white-space: nowrap;
    color: var(--text);
  }
  .resonance-record-heading .resonance-mobile-progress {
    display: block;
    font-size: 12px;
  }
  .resonance-record-body,
  .resonance-sets,
  .resonance-set-row {
    display: contents;
  }
  .resonance-outfit-preview {
    grid-column: 1;
    grid-row: 1;
    width: 100%;
    align-self: start;
  }
  .resonance-mobile-details {
    display: block;
    grid-column: 1 / -1;
    min-width: 0;
  }
  /* 套数切换固定在卡片右上角，竖向排列，不再独占下方整行。 */
  .resonance-set-switch {
    position: absolute;
    top: 14px;
    right: 14px;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
    width: 70px;
    padding: 3px;
    border: 1px solid var(--line-soft);
    border-radius: var(--radius-md);
    background: var(--frame-bg);
  }
  .resonance-set-switch button {
    min-height: 36px;
    min-width: 0;
    border: 0;
    border-radius: 12px;
    background: transparent;
    color: var(--muted);
    font: inherit;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }
  .resonance-set-switch button[aria-pressed='true'] {
    background: var(--surface);
    color: var(--pink-deep);
    box-shadow: 0 1px 4px rgb(0 0 0 / 6%);
  }
  .resonance-set-switch button:focus-visible {
    outline: 2px solid var(--pink-deep);
    outline-offset: -2px;
  }
  .resonance-set-summary {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 6px 12px;
    margin: 0;
    color: var(--text);
    font-size: 13px;
    line-height: 1.5;
    font-variant-numeric: tabular-nums;
  }
  .resonance-manual-note {
    margin: 6px 0 0;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.5;
  }
  .resonance-parts {
    grid-column: 1 / -1;
    min-width: 0;
    /* 手机与平板按可用宽度自动排列，避免固定列数挤压或放大部件。 */
    grid-template-columns: repeat(auto-fill, minmax(51px, 1fr));
    gap: 8px;
    padding: 0 4px 4px 0;
  }
}
/* 展开屏和平板使用更大的摘要立绘，图片继续填满首列并保持原比例。 */
@media (min-width: 600px) and (max-width: 899px) {
  .resonance-record {
    grid-template-columns: clamp(88px, 14vw, 112px) minmax(0, 1fr);
  }
}
.resonance-outfit-image.is-crown-quality {
  background: var(--frame-bg) url('../../img/星冕.webp') center / cover no-repeat;
}
</style>
