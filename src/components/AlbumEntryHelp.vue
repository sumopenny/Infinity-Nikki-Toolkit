<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId } from 'vue'
import { ChevronDown } from 'lucide-vue-next'

const props = defineProps<{ title: string; scrollOnExpand?: boolean }>()
const expanded = ref(false)
const contentId = useId()
const answer = ref<HTMLElement | null>(null)
let toggleId = 0
onBeforeUnmount(() => toggleId++)

async function toggle() {
  const current = ++toggleId
  expanded.value = !expanded.value
  if (!expanded.value || !props.scrollOnExpand) return
  await nextTick()
  const element = answer.value
  if (!element) return
  // Wait for the existing height transition, without duplicating its duration.
  await Promise.allSettled((element.getAnimations?.() ?? []).map((animation) => animation.finished))
  if (current !== toggleId || !expanded.value || !element.isConnected) return
  window.scrollTo({
    top: (document.scrollingElement ?? document.documentElement).scrollHeight,
    behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  })
}
</script>

<template>
  <div class="album-entry-help">
    <button
      type="button"
      class="accordion-toggle"
      :aria-expanded="expanded"
      :aria-controls="contentId"
      @click="toggle"
    >
      <span>{{ title }}</span>
      <ChevronDown :size="17" aria-hidden="true" />
    </button>
    <div
      ref="answer"
      :id="contentId"
      class="accordion-answer"
      :class="{ expanded }"
      :inert="!expanded"
    >
      <div
        ><div class="album-entry-help-content"><slot /></div
      ></div>
    </div>
  </div>
</template>
