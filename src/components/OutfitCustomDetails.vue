<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue'
import type { Language } from '../i18n'
import type { LookbookDecodeResult } from '../utils/outfit/outfitCodeParser'
import type { OutfitCustomization } from '../utils/outfit/customization'
import { loadCustomization } from '../utils/outfit/customizationWasmClient'
import OutfitCustomParameters from './OutfitCustomParameters.vue'

const props = defineProps<{ result: LookbookDecodeResult; itemId: number; language: Language }>()
const detail = shallowRef<OutfitCustomization | 'loading' | 'error' | 'legacy' | undefined>('loading')
const retry = ref(0)
watch(() => [props.result, props.itemId, retry.value], async (_, __, onCleanup) => {
  let active = true
  onCleanup(() => { active = false })
  const input = props.result.customizationInput
  if (!input) {
    detail.value = props.result.customizations?.find(item => item.itemId === props.itemId) ?? 'legacy'
    return
  }
  detail.value = 'loading'
  try {
    const result = await loadCustomization(input, props.itemId)
    if (active) detail.value = result
  } catch {
    if (active) detail.value = 'error'
  }
}, { immediate: true })
</script>

<template>
  <OutfitCustomParameters v-if="typeof detail === 'object' && detail.regions.length" :customization="detail" :language="language" />
  <p v-else-if="detail === 'loading'" role="status">{{ language === 'zh' ? '正在加载自定义参数…' : 'Loading custom parameters…' }}</p>
  <p v-else-if="detail === 'error'" role="alert">
    {{ language === 'zh' ? '自定义参数加载失败。' : 'Could not load custom parameters.' }}
    <button type="button" @click="retry++">{{ language === 'zh' ? '重试' : 'Retry' }}</button>
  </p>
  <p v-else>{{ language === 'zh' ? (detail === 'legacy' ? '这份旧记录缺少原始参数，请重新解析搭配码或照片。' : '此部件暂无可用的自定义参数。') : (detail === 'legacy' ? 'Parse this outfit or photo again to recover its original parameters.' : 'No custom parameters are available for this item.') }}</p>
</template>
