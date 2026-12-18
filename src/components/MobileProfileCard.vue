<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'
import { useManualProfile } from '../composables/useManualProfile'
import type { ProfileLoader } from '../composables/useGameAlbumProfiles'
import type { Language } from '../i18n'
import ProfileAvatar from './ProfileAvatar.vue'

const props = defineProps<{
  language: Language
  loadProfile: ProfileLoader
  disabled?: boolean
}>()
const emit = defineEmits<{ openProfile: [] }>()
const { uid, profile } = useManualProfile(props.loadProfile)
const t = (zh: string, en: string) => (props.language === 'zh' ? zh : en)
</script>

<template>
  <button type="button" class="mobile-profile" :disabled="disabled" @click="emit('openProfile')">
    <svg class="ribbon" viewBox="0 0 320 42" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 24 Q60 3 147 27 T320 9 V42 H0Z" fill="currentColor" opacity=".44" />
      <path d="M0 14 C100 58 220 -10 320 24 V42 H0Z" fill="currentColor" opacity=".36" />
      <path
        d="M277 18 Q278 24 283 24 Q278 25 277 31 Q276 25 271 24 Q276 24 277 18Z"
        fill="currentColor"
      />
    </svg>
    <ProfileAvatar :uid="uid" :profile="profile" />
    <span class="identity">
      <span class="name">
        <strong>{{ profile?.nickname || t('我的角色', 'My character') }}</strong>
        <span v-if="profile?.level != null" class="level">{{
          t(profile.level + '级', 'Lv. ' + profile.level)
        }}</span>
      </span>
      <span class="uid">{{
        uid ? 'UID ' + uid : t('点击添加角色资料', 'Tap to add a character')
      }}</span>
    </span>
    <span class="link">
      <span>{{ t('角色资料', 'Profile') }}</span>
      <ChevronRight :size="16" aria-hidden="true" />
    </span>
  </button>
</template>

<style scoped>
button.mobile-profile {
  --portrait-size: 50px;
  position: relative;
  isolation: isolate;
  overflow: hidden;
  min-height: 96px;
  gap: 6px;
  margin-bottom: 18px;
  padding: 16px 10px 16px 18px;
  border-radius: 16px;
  background: linear-gradient(115deg, #fff2ef, #fff9f9 48%, #fbe4eb);
  color: var(--heading);
}
:root[data-theme='dark'] button.mobile-profile {
  background: linear-gradient(115deg, #392c32, #30272f 48%, #472f3b);
}
.ribbon {
  position: absolute;
  inset: auto 0 0;
  width: 100%;
  height: 38%;
  z-index: -1;
  color: var(--surface-strong);
  pointer-events: none;
}
.identity {
  margin-inline-start: 10px;
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
}
.name,
.link {
  display: flex;
  align-items: center;
}
.name {
  gap: 6px;
}
strong {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 16px;
  line-height: 1.4;
}
.level,
.link {
  color: var(--menu-hover-text);
  white-space: nowrap;
  font-size: 12px;
}
.level {
  padding: 1px 6px;
  line-height: 1.5;
  background: var(--surface);
  border: 1px solid var(--accent-border-subtle);
  border-radius: 999px;
}
.uid {
  color: var(--text);
  font-size: 12px;
  line-height: 1.45;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.link {
  gap: 2px;
  font-weight: 600;
}
@media (max-width: 374px) {
  button.mobile-profile {
    --portrait-size: 44px;
    padding-inline: 15px 8px;
    gap: 14px;
  }
  .link span {
    position: absolute;
    clip-path: inset(50%);
    width: 1px;
    height: 1px;
    overflow: hidden;
  }
  .identity {
    margin-inline-start: 0;
  }
}
</style>
