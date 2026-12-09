<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
const props = defineProps<{ count: number; aspectRatio?: number; layoutKey?: string }>()
const root = ref<HTMLElement | null>(null)
const active = ref(false)
const height = ref(0)
let observer: IntersectionObserver | undefined
let resize: ResizeObserver | undefined
let frame = 0
const preloadMargin = 1000

function setActive(value: boolean) {
  const element = root.value
  if (!element || value === active.value) return
  if (!value) {
    if (element.contains(document.activeElement)) return
    height.value = element.getBoundingClientRect().height
  }
  active.value = value
}

function recoverVisibility() {
  const element = root.value
  if (!element || active.value) return
  const rect = element.getBoundingClientRect()
  if (
    rect.width > 0 &&
    rect.bottom >= -preloadMargin &&
    rect.top <= window.innerHeight + preloadMargin &&
    rect.right > 0 &&
    rect.left < window.innerWidth
  )
    setActive(true)
}
function estimate() {
  const element = root.value
  if (!element || active.value) return
  const style = getComputedStyle(element)
  const columns = Math.max(1, style.gridTemplateColumns.split(' ').length)
  const gap = parseFloat(style.rowGap) || 0
  const columnGap = parseFloat(style.columnGap) || 0
  const width = (element.clientWidth - columnGap * (columns - 1)) / columns
  const rows = Math.ceil(props.count / columns)
  // Card padding and border occupy 18px; mobile small cards also have an action row.
  const extra = parseFloat(style.getPropertyValue('--photo-batch-extra-height')) || 0
  const rowHeight = Math.max(0, width - 18) / (props.aspectRatio ?? 1) + 18 + extra
  height.value = rows * rowHeight + Math.max(0, rows - 1) * gap
}
function scheduleEstimate() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    frame = 0
    estimate()
    recoverVisibility()
  })
}
// A missed enter notification must not leave a visible batch as an empty placeholder.
// Scroll checks only read geometry; style/column estimates are reserved for layout changes.
function scheduleRecovery() {
  if (active.value || frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    recoverVisibility()
  })
}
watch(() => [props.count, props.aspectRatio, props.layoutKey], scheduleEstimate, { flush: 'post' })
onMounted(() => {
  estimate()
  if (!('IntersectionObserver' in window)) {
    active.value = true
    return
  }
  observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1]
      if (!entry) return
      setActive(entry.isIntersecting)
      if (!entry.isIntersecting) scheduleRecovery()
    },
    { rootMargin: `${preloadMargin}px 0px` }
  )
  observer.observe(root.value!)
  window.addEventListener('scroll', scheduleRecovery, { passive: true })
  window.addEventListener('resize', scheduleEstimate)
  scheduleRecovery()
  if (typeof ResizeObserver !== 'undefined') {
    resize = new ResizeObserver(scheduleEstimate)
    resize.observe(root.value!)
  }
})
onBeforeUnmount(() => {
  observer?.disconnect()
  resize?.disconnect()
  window.removeEventListener('scroll', scheduleRecovery)
  window.removeEventListener('resize', scheduleEstimate)
  cancelAnimationFrame(frame)
})
</script>
<template>
  <div
    ref="root"
    class="photo-grid"
    :style="active ? undefined : { height: `${height}px`, minHeight: '1px' }"
  >
    <slot v-if="active" />
  </div>
</template>

<style scoped>
.photo-grid + .photo-grid {
  margin-top: 14px;
}
</style>
