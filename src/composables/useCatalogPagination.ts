import { onBeforeUnmount, ref, watch } from 'vue'

export function useCatalogPagination(count: () => number) {
  const pageSize = 48
  const limit = ref(pageSize)
  const loadMoreTarget = ref<HTMLElement | null>(null)
  let loadMoreObserver: IntersectionObserver | null = null
  watch(
    [loadMoreTarget, limit],
    ([target]) => {
      loadMoreObserver?.disconnect()
      loadMoreObserver = null
      if (!target) return
      if (typeof IntersectionObserver === 'undefined') {
        limit.value = count()
        return
      }
      // 每次追加后重新观察，首屏不足一屏时也能继续补足。
      loadMoreObserver = new IntersectionObserver(
        (entries, observer) => {
          if (observer !== loadMoreObserver || !entries.some((entry) => entry.isIntersecting))
            return
          observer.disconnect()
          loadMoreObserver = null
          limit.value = Math.min(limit.value + pageSize, count())
        },
        { rootMargin: '600px 0px' }
      )
      loadMoreObserver.observe(target)
    },
    { flush: 'post' }
  )
  onBeforeUnmount(() => loadMoreObserver?.disconnect())

  function resetLimit() {
    limit.value = pageSize
  }
  return { limit, loadMoreTarget, resetLimit }
}
