<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  BookOpen,
  ScanLine,
  CircleUserRound,
  CalendarDays,
  Ticket,
  ChevronRight
} from 'lucide-vue-next'
import MobileHomeCover from './MobileHomeCover.vue'
import { topBarZh, topBarEn } from '../i18n/messages/topBar'
import type { ProfileLoader } from '../composables/useGameAlbumProfiles'
import type { Language } from '../i18n'
import OfficialSiteLink from './OfficialSiteLink.vue'
import DataMigrationNotice from './DataMigrationNotice.vue'
import { useRedeemCodeNotice } from '../composables/useRedeemCodeNotice'

const props = defineProps<{
  language: Language
  disabled: boolean
  loadProfile: ProfileLoader
}>()
const emit = defineEmits<{
  openProfile: []
  openParseTools: []
  openRedeemCodes: []
  openAvatarSimulator: []
  openFortuneTime: []
  openHelp: []
}>()
const t = (zh: string, en: string) => (props.language === 'zh' ? zh : en)
const newCodeCount = useRedeemCodeNotice()
const toolLabels = computed(() => (props.language === 'zh' ? topBarZh : topBarEn))
const likeTarget = ref<HTMLElement | null>(null)
const mobileLikeTarget = inject('mobileLikeTarget', ref<HTMLElement | null>(null))
onMounted(() => {
  mobileLikeTarget.value = likeTarget.value
})
onBeforeUnmount(() => {
  if (mobileLikeTarget.value === likeTarget.value) mobileLikeTarget.value = null
})
</script>
<template>
  <div class="mobile-home">
    <MobileHomeCover
      :language="language"
      :disabled="disabled"
      :load-profile="loadProfile"
      @open-profile="emit('openProfile')"
    />
    <div class="panel">
      <div class="links">
        <OfficialSiteLink :messages="toolLabels" />
        <button class="help" type="button" :disabled="disabled" @click="emit('openHelp')"
          ><BookOpen :size="16" />{{ t('使用帮助', 'Help') }}</button
        >
      </div>
      <section v-if="newCodeCount" class="mobile-redeem-notice" aria-live="polite">
        <button type="button" :disabled="disabled" @click="emit('openRedeemCodes')">
          <Ticket :size="23" color="#6c9f7c" /><strong>{{
            t('发现 ' + newCodeCount + ' 个新兑换码', newCodeCount + ' new redeem codes')
          }}</strong>
          <span>{{ t('去查看', 'View') }}<ChevronRight :size="16" /></span> </button
      ></section>
      <nav class="mobile-home-tool-grid" :aria-label="t('快捷工具', 'Quick tools')">
        <button type="button" :disabled="disabled" @click="emit('openParseTools')"
          ><ScanLine :size="25" color="#6e91b8" />{{ t('参数解析', 'Parse') }}</button
        >
        <button type="button" :disabled="disabled" @click="emit('openAvatarSimulator')"
          ><CircleUserRound :size="25" color="#c98486" />{{ t('头像制作', 'Avatar') }}</button
        >
        <button type="button" :disabled="disabled" @click="emit('openFortuneTime')"
          ><CalendarDays :size="25" color="#c49445" />{{ t('抽卡吉时', 'Lucky time') }}</button
        >
        <button type="button" :disabled="disabled" @click="emit('openRedeemCodes')"
          ><Ticket :size="25" color="#6c9f7c" />{{ t('兑换码', 'Codes') }}</button
        >
      </nav>
      <div ref="likeTarget" class="collection-like-target"></div>
      <DataMigrationNotice :language="language" />
    </div>
  </div>
</template>
<style scoped>
.mobile-home {
  display: flex;
  flex-direction: column;
  flex: 1 0 auto;
  min-width: 0;
}
.panel {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  margin-top: -22px;
  flex: 1 0 auto;
  align-content: start;
  padding: 16px 16px calc(var(--mobile-nav-height) + 16px);
  border-radius: 20px 20px 0 0;
  background:
    linear-gradient(
      var(--surface-strong),
      color-mix(in srgb, var(--surface-strong) 65%, transparent) 34px,
      color-mix(in srgb, var(--surface-strong) 25%, transparent) 77px,
      transparent 120px
    ),
    var(--page-bg);
}
.mobile-home-tool-grid,
.mobile-redeem-notice,
.help {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 16px;
}
.mobile-home-tool-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding: 0 5px;
}
.mobile-home-tool-grid button,
.mobile-redeem-notice button,
.help {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  color: var(--heading);
  min-width: 0;
  line-height: 1.45;
}
.mobile-home-tool-grid button,
.mobile-redeem-notice button {
  background: none;
  border: 0;
  border-radius: 15px;
}
.mobile-home-tool-grid button {
  padding: 14px 0;
  flex-direction: column;
}
.mobile-home-tool-grid button:active,
.mobile-redeem-notice button:active,
.help:active {
  background: var(--surface-accent-subtle);
}
.mobile-redeem-notice button {
  width: 100%;
  padding: 13px 14px;
  gap: 10px;
  font-size: 14px;
  text-align: left;
}
.mobile-redeem-notice span {
  color: var(--menu-hover-text);
  display: flex;
  align-items: center;
  margin-left: auto;
  font-size: 12px;
  white-space: nowrap;
}
.collection-like-target {
  position: relative;
  --like-art-width: min(34vw, 116px);
  --like-art-inset: 12px;
}
.links {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.links .official-site-link,
.help {
  height: var(--mobile-compact-control-size);
  margin: 0;
  white-space: nowrap;
}
.help {
  color: var(--pink-deep);
  padding: 0 6px;
  font-weight: 600;
  border-radius: 14px;
}
@media (max-width: 360px) {
  .panel {
    padding-inline: 12px;
  }
  .links .official-site-link {
    padding-inline: 7px;
  }
  .links .official-site-link,
  .help {
    gap: 4px;
  }
}
</style>
