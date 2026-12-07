<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  CircleUserRound,
  Clock,
  Gift,
  Ticket,
  Wrench
} from 'lucide-vue-next'
import { topBarZh, topBarEn } from '../i18n/messages/topBar'
import type { AlbumView } from './AlbumViewSwitcher.vue'
import type { GameAlbumProfile } from '../composables/useGameAlbumProfiles'
import type { Language } from '../i18n'
import OfficialSiteLink from './OfficialSiteLink.vue'
import MobileProfileCard from './MobileProfileCard.vue'
import DataMigrationNotice from './DataMigrationNotice.vue'
import { useRedeemCodeNotice } from '../composables/useRedeemCodeNotice'

const props = defineProps<{
  language: Language
  disabled: boolean
  loadProfile: (uid: string) => Promise<GameAlbumProfile | null>
}>()
const emit = defineEmits<{
  navigate: [view: AlbumView]
  editAvatarFrame: [uid: string]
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
const collections = computed(() => [
  {
    view: 'outfits' as const,
    label: t('搭配码', 'Outfit codes'),
    description: t('收藏、管理与分享搭配', 'Collect, manage and share outfits')
  },
  {
    view: 'home' as const,
    label: t('家园方案', 'Home schemes'),
    description: t('记录与管理家园搭配方案', 'Save and organize home schemes')
  },
  {
    view: 'favorites' as const,
    label: t('相机参数', 'Camera parameters'),
    description: t('收藏常用拍照参数与预设', 'Keep your favorite camera presets')
  },
  {
    view: 'resonance' as const,
    label: t('暖暖档案', 'Nikki archive'),
    description: t(
      '共鸣记录、个人衣橱、妆容图鉴、满进动画',
      'Resonance, wardrobe, makeup and evolution animations'
    )
  }
])
</script>

<template>
  <div class="mobile-home">
    <div class="mobile-home-welcome">
      <div ref="likeTarget" class="collection-like-target"></div>
      <OfficialSiteLink :messages="toolLabels" />
      <h1>
        {{ t('欢迎回到暖立方', 'Welcome back to NikkiCube') }}<span aria-hidden="true">✨</span>
      </h1>
    </div>
    <MobileProfileCard
      standalone
      :language="language"
      :load-profile="loadProfile"
      @edit-avatar-frame="emit('editAvatarFrame', $event)"
    />
    <section
      v-if="newCodeCount"
      class="mobile-redeem-notice"
      aria-live="polite"
      :aria-label="t('新兑换码提醒', 'New redeem codes')"
    >
      <span class="mobile-redeem-icon" aria-hidden="true"
        ><Gift :size="28" :stroke-width="1.6"
      /></span>
      <div class="mobile-redeem-copy">
        <strong>{{
          t(`发现 ${newCodeCount} 个新兑换码`, `${newCodeCount} new redeem codes`)
        }}</strong>
        <p>{{
          t('有新码可兑换，去看看吧', 'New game rewards are available. Take a look!')
        }}</p>
      </div>
      <button type="button" :disabled="disabled" @click="emit('openRedeemCodes')">
        {{ t('查看新码', 'View codes') }}<ArrowRight :size="16" aria-hidden="true" />
      </button>
    </section>
    <nav class="mobile-home-collections" :aria-label="t('主要功能', 'Main features')">
      <button
        v-for="entry in collections"
        :key="entry.view"
        type="button"
        class="mobile-home-entry"
        :disabled="disabled"
        @click="emit('navigate', entry.view)"
      >
        <span class="mobile-home-entry-text"
          ><strong>{{ entry.label }}</strong
          ><small>{{ entry.description }}</small></span
        >
      </button>
    </nav>
    <button class="mobile-home-help" type="button" :disabled="disabled" @click="emit('openHelp')">
      <BookOpen :size="22" aria-hidden="true" />
      <span class="mobile-home-entry-text">
        <strong>{{ t('使用帮助', 'Help') }}</strong>
        <small>{{ t('了解手势操作、功能入口', 'Learn gestures and find features') }}</small>
      </span>
      <ChevronRight :size="18" aria-hidden="true" />
    </button>
    <DataMigrationNotice :language="language" />
    <section class="mobile-home-tools" :aria-label="t('更多工具', 'More tools')">
      <div class="mobile-home-tools-heading">
        <h2>
          <Wrench :size="18" aria-hidden="true" />
          <span>{{
            t(
              '更多工具（也可从顶栏「工具」打开）',
              'More tools (also available in the top bar’s Tools menu)'
            )
          }}</span>
        </h2>
      </div>
      <div class="mobile-home-tool-grid">
        <button type="button" :disabled="disabled" @click="emit('openRedeemCodes')"
          ><Ticket :size="24" aria-hidden="true" /><span>{{
            t('兑换码', 'Redeem codes')
          }}</span></button
        >
        <button type="button" :disabled="disabled" @click="emit('openAvatarSimulator')"
          ><CircleUserRound :size="24" aria-hidden="true" /><span>{{
            toolLabels.avatarSimulator
          }}</span></button
        >
        <button type="button" :disabled="disabled" @click="emit('openFortuneTime')"
          ><Clock :size="24" aria-hidden="true" /><span>{{ toolLabels.fortuneTime }}</span></button
        >
      </div>
    </section>
  </div>
</template>

<style scoped>
.mobile-home {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 640px;
  margin: 0 auto;
}
.mobile-home h1,
.mobile-home h2 {
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--heading);
  margin: 0;
}
.mobile-redeem-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  box-sizing: border-box;
  padding: 14px 12px;
  border: 1.5px solid rgba(255, 255, 255, 0.9);
  border-radius: 24px;
  background: rgba(251, 231, 238, 0.86);
  box-shadow: 0 6px 20px rgba(104, 49, 79, 0.14);
  backdrop-filter: blur(12px);
  color: #542f3c;
}
.mobile-redeem-icon {
  display: grid;
  place-items: center;
  flex: 0 0 32px;
  height: 36px;
  border-radius: 50%;
  background: rgba(203, 100, 134, 0.1);
  color: #cb6486;
}
.mobile-redeem-copy {
  flex: 1 1 0;
  min-width: 0;
  padding-left: 10px;
  border-left: 1px solid rgba(203, 100, 134, 0.24);
  overflow-wrap: anywhere;
}
.mobile-redeem-copy strong {
  font-size: 15px;
  line-height: 1.5;
}
.mobile-redeem-copy p {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
}
.mobile-redeem-notice button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  flex-shrink: 0;
  margin-left: auto;
  padding: 8px 12px;
  border: 0;
  border-radius: 999px;
  background: #cb6486;
  color: white;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
}
.mobile-redeem-notice button:focus-visible {
  outline: 2px solid #542f3c;
  outline-offset: 3px;
}
.mobile-redeem-notice button:disabled {
  opacity: 0.5;
}
.mobile-home-welcome {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.mobile-home h1 {
  font-size: 18px;
}
.mobile-home h2 {
  font-size: 17px;
}
.mobile-home-collections {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: var(--surface);
}
.mobile-home-help,
.mobile-home-tool-grid button {
  border: 1px solid var(--line);
  background: var(--surface);
  color: var(--text);
  border-radius: 16px;
  min-height: 48px;
}
.mobile-home-entry {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-width: 0;
  min-height: 88px;
  padding: 12px 16px;
  width: 100%;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: var(--text);
  text-align: center;
  overflow-wrap: anywhere;
}
.mobile-home-entry:nth-child(even) {
  border-left: 1px solid var(--line);
}
.mobile-home-entry:nth-child(n + 3) {
  border-top: 1px solid var(--line);
}
.mobile-home-entry-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1;
}
.mobile-home-help strong,
.mobile-home-entry strong {
  color: var(--heading);
  font-size: 16px;
}
.mobile-home-help small,
.mobile-home-entry small {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.6;
}
.mobile-home-tools {
  display: grid;
  gap: 12px;
}
.mobile-home-help {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  text-align: left;
}
.mobile-home-help > svg {
  flex-shrink: 0;
  color: var(--pink-deep);
}
.mobile-home-tool-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.mobile-home-tool-grid button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 14px 6px;
  font-size: 12px;
  overflow-wrap: anywhere;
}
.mobile-home-tool-grid svg {
  color: var(--pink-deep);
}
.mobile-home-tools-heading {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px 10px;
}
.mobile-home-tools-heading svg {
  flex-shrink: 0;
}
</style>

<style scoped>
.mobile-home-welcome .official-site-link {
  height: var(--mobile-compact-control-size);
  flex-shrink: 0;
  margin: 0;
}
</style>
