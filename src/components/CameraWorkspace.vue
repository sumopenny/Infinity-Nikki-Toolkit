<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { PhotoParamsMessages } from '../i18n/messages/photoParams'
import type CameraFavoritesView from './CameraFavorites.vue'
import type { PhotoParamsResult } from '../utils/photo-params/types'
import type { PhotoItem } from '../utils/photoGrouping'
import { readCameraFavorites } from '../utils/photo-params/favorites'
import { reportError } from '../utils/errorReporting/errorReporter'
import { lazyFeature } from '../utils/lazyFeature'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  active: boolean
  contentTarget?: string
  language: 'zh' | 'en'
  messages: PhotoParamsMessages
  searchQuery: string
  confirmAction: (message: string, title?: string, confirmLabel?: string) => Promise<boolean>
}>()
const emit = defineEmits<{
  codesChange: [codes: string[]]
  status: [message: string, tone: 'success' | 'error' | 'warning' | 'info', downloadFiles?: File[]]
}>()
const view = shallowRef<InstanceType<typeof CameraFavoritesView> | null>(null)
const mounted = ref(false)
const pending = shallowRef<{
  result: PhotoParamsResult
  photo: PhotoItem | { name: string } | null
  isCurrent: () => boolean
} | null>(null)
let generation = 0
let disposed = false
const CameraFavorites = lazyFeature(
  () => import('./CameraFavorites.vue'),
  () => props.language,
  {
    active: () => !!pending.value,
    cancel: () => {
      pending.value = null
      mounted.value = props.active
    },
    page: true
  }
)
function updateCodes(codes: string[]) {
  generation++
  emit('codesChange', codes)
}
async function reload() {
  if (view.value) return view.value.reload()
  const run = ++generation
  const library = await readCameraFavorites(false)
  if (!disposed && run === generation)
    emit(
      'codesChange',
      library.records.map((record) => record.code)
    )
}
function refreshMetadata() {
  if (mounted.value) return
  void reload().catch((error) => {
    if (!disposed) reportError(error, { module: 'camera', action: 'load-count' })
  })
}
function openFromResult(
  result: PhotoParamsResult,
  photo: PhotoItem | { name: string } | null,
  isCurrent: () => boolean
) {
  if (pending.value) return
  if (view.value) return view.value.openFromResult(result, photo)
  pending.value = { result, photo, isCurrent }
  mounted.value = true
}
watch(view, (component) => {
  const request = pending.value
  if (!component || !request) return
  pending.value = null
  if (request.isCurrent()) void component.openFromResult(request.result, request.photo)
})
watch(
  () => props.active,
  (active) => {
    if (active) mounted.value = true
  },
  { immediate: true, flush: 'sync' }
)
onMounted(refreshMetadata)
onBeforeUnmount(() => {
  disposed = true
  generation++
  pending.value = null
})
defineExpose({ reload, refreshMetadata, openFromResult })
</script>

<template>
  <Teleport
    :to="active && contentTarget ? contentTarget : 'body'"
    :disabled="!active || !contentTarget"
    defer
  >
    <CameraFavorites
      v-if="mounted"
      ref="view"
      v-bind="$attrs"
      :active="active"
      :language="language"
      :messages="messages"
      :search-query="searchQuery"
      :confirm-action="confirmAction"
      @status="(message, tone, files) => emit('status', message, tone, files)"
      @codes-change="updateCodes"
    />
  </Teleport>
</template>
