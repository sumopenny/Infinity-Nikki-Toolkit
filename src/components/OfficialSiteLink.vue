<script setup lang="ts">
import { Globe } from 'lucide-vue-next'
defineProps<{ messages: { officialSite: string; officialSiteHint: string } }>()
</script>

<template>
  <a
    class="official-site-link"
    href="https://nikki3.pages.dev"
    target="_blank"
    rel="noopener noreferrer"
    :title="messages.officialSiteHint"
    :aria-label="messages.officialSiteHint"
  >
    <span class="official-site-glow" aria-hidden="true"></span>
    <Globe :size="16" aria-hidden="true" class="official-site-icon" />
    <span class="official-site-text">{{ messages.officialSite }}</span>
    <span class="official-site-spark" aria-hidden="true">✦</span>
  </a>
</template>
