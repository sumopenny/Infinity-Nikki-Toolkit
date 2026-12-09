<script setup lang="ts">
import { Heart, HeartOff, RotateCcw, Trash2, Upload, X } from 'lucide-vue-next'
import GlassSurfaceFilter from './GlassSurfaceFilter.vue'
import { useGlassSurface } from '../composables/useGlassSurface'
import type { LocaleMessages } from '../i18n'

const { glassFilterId, refractsBackdrop } = useGlassSurface()
const glassSurfaceAttributes = {
  'data-refraction': refractsBackdrop || undefined,
  style: { '--nav-glass-filter': `url(#${glassFilterId})` }
}

export type SelectionBarMode = 'album' | 'favorites' | 'trash' | 'outfit'

defineProps<{
  allowRemoteMetadata?: boolean
  readOnly?: boolean
  allowRemoteDelete?: boolean
  readOnlyHint?: string
  mode: SelectionBarMode
  selectedCount: number
  allSelected: boolean
  allItemsSelected: boolean
  /** 选中的照片是否全部已收藏，用于切换收藏/取消收藏按钮 */
  allSelectedFavorited: boolean
  isBusy: boolean
  messages: LocaleMessages['selectionBar']
}>()

defineEmits<{
  toggleAll: []
  favorite: []
  unfavorite: []
  deleteRelated: []
  delete: []
  restore: []
  export: []
  cancel: []
}>()
</script>

<template>
  <Transition name="selection-bar">
    <div
      v-if="selectedCount"
      class="selection-bar material-surface"
      v-bind="glassSurfaceAttributes"
      role="toolbar"
      :aria-label="messages.selected(selectedCount)"
    >
      <GlassSurfaceFilter v-if="refractsBackdrop" :filter-id="glassFilterId" />
      <strong>{{ messages.selected(selectedCount) }}</strong>
      <span class="selection-divider"></span>
      <button type="button" :disabled="isBusy" @click="$emit('toggleAll')">
        {{ allSelected ? messages.deselectAll : messages.selectAll }}
      </button>
      <template v-if="mode === 'album' || mode === 'favorites'">
        <button
          v-if="mode === 'album' && !allSelectedFavorited"
          type="button"
          :disabled="isBusy || (readOnly && !allowRemoteMetadata)"
          :title="readOnly && !allowRemoteMetadata ? readOnlyHint : undefined"
          @click="(!readOnly || allowRemoteMetadata) && $emit('favorite')"
        >
          <Heart :size="16" aria-hidden="true" />
          <span>{{ messages.favorite }}</span>
        </button>
        <button
          v-else
          type="button"
          :disabled="isBusy || (readOnly && !allowRemoteMetadata)"
          :title="readOnly && !allowRemoteMetadata ? readOnlyHint : undefined"
          @click="(!readOnly || allowRemoteMetadata) && $emit('unfavorite')"
        >
          <HeartOff :size="16" aria-hidden="true" />
          <span>{{ messages.unfavorite }}</span>
        </button>
        <button type="button" :disabled="isBusy" @click="$emit('export')">
          <Upload :size="16" aria-hidden="true" />
          <span>{{ messages.exportPhotos }}</span>
        </button>
        <button
          class="selection-danger"
          type="button"
          :disabled="isBusy || readOnly"
          :title="
            allowRemoteMetadata
              ? '喵星图模式暂未接入关联低清照片清理'
              : readOnly
                ? readOnlyHint
                : undefined
          "
          @click="!readOnly && $emit('deleteRelated')"
        >
          <Trash2 :size="16" aria-hidden="true" />
          <span>{{ messages.deleteRelated }}</span>
        </button>
        <button
          class="selection-danger"
          type="button"
          :disabled="isBusy || (readOnly && !allowRemoteDelete)"
          :title="allowRemoteDelete ? '移入喵星图回收站' : readOnly ? readOnlyHint : undefined"
          @click="(!readOnly || allowRemoteDelete) && $emit('delete')"
        >
          <Trash2 :size="16" aria-hidden="true" />
          <span>{{ messages.delete }}</span>
        </button>
      </template>
      <template v-else-if="mode === 'trash'">
        <button
          type="button"
          :disabled="isBusy || readOnly"
          :title="readOnly ? readOnlyHint : undefined"
          @click="!readOnly && $emit('restore')"
        >
          <RotateCcw :size="16" aria-hidden="true" />
          <span>{{ messages.restore }}</span>
        </button>
        <button
          class="selection-danger"
          type="button"
          :disabled="isBusy || readOnly"
          :title="readOnly ? readOnlyHint : undefined"
          @click="!readOnly && $emit('delete')"
        >
          <Trash2 :size="16" aria-hidden="true" />
          <span>{{ allItemsSelected ? messages.clearAll : messages.permanentlyDelete }}</span>
        </button>
      </template>
      <button
        v-else
        class="selection-danger"
        type="button"
        :disabled="isBusy"
        @click="$emit('delete')"
      >
        <Trash2 :size="16" aria-hidden="true" />
        <span>{{ messages.permanentlyDelete }}</span>
      </button>
      <button
        class="selection-close"
        type="button"
        :title="messages.cancel"
        :aria-label="messages.cancel"
        :disabled="isBusy"
        @click="$emit('cancel')"
      >
        <X :size="18" aria-hidden="true" />
      </button>
    </div>
  </Transition>
</template>
