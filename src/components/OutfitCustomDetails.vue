<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue'
import type { Language } from '../i18n'
import type { LookbookDecodeResult } from '../utils/outfit/outfitCodeParser'
import type { OutfitCustomization } from '../utils/outfit/customization'
import { loadCustomization } from '../utils/outfit/customizationWasmClient'
import OutfitCustomParameters from './OutfitCustomParameters.vue'

const props = defineProps<{ result: LookbookDecodeResult; itemId: number; language: Language }>()
const detail = shallowRef<OutfitCustomization>()
const state = ref<'loading' | 'ready' | 'error' | 'legacy'>('loading')
const retry = ref(0)
watch(() => [props.result, props.itemId, retry.value], async (_, __, onCleanup) => {
  let active = true
  onCleanup(() => { active = false })
  detail.value = undefined
  const input = props.result.customizationInput
  if (!input) {
    detail.value = props.result.customizations?.find(item => item.itemId === props.itemId)
    state.value = detail.value ? 'ready' : 'legacy'
    return
  }
  state.value = 'loading'
  try {
    const result = await loadCustomization(input, props.itemId)
    if (active) { detail.value = result; state.value = 'ready' }
  } catch {
    if (active) state.value = 'error'
  }
}, { immediate: true })
</script>

<template>
  <OutfitCustomParameters v-if="detail?.regions.length" :customization="detail" :language="language" />
  <p v-else-if="state === 'loading'" role="status">{{ language === 'zh' ? '正在加载自定义参数…' : 'Loading custom parameters…' }}</p>
  <p v-else-if="state === 'error'" role="alert">
    {{ language === 'zh' ? '自定义参数加载失败。' : 'Could not load custom parameters.' }}
    <button type="button" @click="retry++">{{ language === 'zh' ? '重试' : 'Retry' }}</button>
  </p>
  <p v-else>{{ language === 'zh' ? (state === 'legacy' ? '这份旧记录缺少原始参数，请重新解析搭配码或照片。' : '此部件暂无可用的自定义参数。') : (state === 'legacy' ? 'Parse this outfit or photo again to recover its original parameters.' : 'No custom parameters are available for this item.') }}</p>
</template>
