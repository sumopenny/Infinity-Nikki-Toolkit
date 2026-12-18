<script setup lang="ts">
import { ref, shallowRef, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { ChevronLeft } from 'lucide-vue-next'
import type { Language } from '../i18n'
import {
  parseProfileUid,
  type GameAlbumProfile,
  type ProfileLoader
} from '../composables/useGameAlbumProfiles'
import { loadManualProfile, manualProfileKey, readManualUid } from '../composables/useManualProfile'
import { gameAlbumMessages } from '../i18n/messages/gameAlbum'
import { copyTextToClipboard } from '../utils/clipboard'
import { formatProfileTime } from '../utils/profileTime'
import ProfileAvatar from './ProfileAvatar.vue'

const props = defineProps<{ language: Language; loadProfile: ProfileLoader }>()
const emit = defineEmits<{ back: []; editAvatarFrame: [uid: string] }>()
const t = (zh: string, en: string) => (props.language === 'zh' ? zh : en)
const labels = computed(() => gameAlbumMessages[props.language])
const uid = ref(readManualUid())
const draft = ref(uid.value)
const profile = shallowRef<GameAlbumProfile>()
const busy = ref(false)
const errors = computed(() => ({
  invalid: t('请输入有效的数字 UID。', 'Enter a valid numeric UID.'),
  storage: t(
    '无法保存 UID，请检查浏览器存储设置后重试。',
    'Unable to save UID. Check browser storage and retry.'
  ),
  query: t('暂未获取到角色，请检查 UID 后重试。', 'Check your UID and try again.')
}))
const error = ref<keyof typeof errors.value | null>(null)
let disposed = false
onBeforeUnmount(() => {
  disposed = true
})

async function query(refresh: boolean) {
  if (busy.value) return
  const value = draft.value.trim()
  if (parseProfileUid(value) === null) {
    error.value = 'invalid'
    return
  }
  busy.value = true
  error.value = null
  const result = await loadManualProfile(props.loadProfile, value, refresh)
  if (disposed) return
  busy.value = false
  if (!result) {
    error.value = 'query'
    return
  }
  if (refresh) {
    try {
      localStorage.setItem(manualProfileKey, value)
    } catch {
      error.value = 'storage'
      return
    }
  }
  uid.value = value
  profile.value = result
}
if (uid.value) void query(false)

const profileTimes = computed(() => [
  { label: labels.value.profileCreatedAt, value: profile.value?.createdAt },
  { label: labels.value.profileUpdatedAt, value: profile.value?.updatedAt }
])
const failed = ref(false)
const copied = ref<boolean>()
const copyLabel = computed(() => {
  if (copied.value === undefined) return t('复制', 'Copy')
  return copied.value ? t('已复制', 'Copied') : t('请手动复制', 'Copy manually')
})
const heading = ref<HTMLElement>()
onMounted(() => {
  document.scrollingElement?.scrollTo?.({ top: 0, behavior: 'instant' })
  heading.value?.focus({ preventScroll: true })
})
watch(profile, () => {
  failed.value = false
  copied.value = undefined
})
async function copy() {
  const value = uid.value
  const ok = await copyTextToClipboard(value)
  if (value === uid.value) copied.value = ok
}
</script>
<template>
  <div class="profile-page">
    <header>
      <button type="button" @click="emit('back')" :aria-label="t('返回', 'Back')"
        ><ChevronLeft :size="24"
      /></button>
      <h1 ref="heading" tabindex="-1">{{ t('角色资料', 'Character profile') }}</h1>
    </header>
    <section v-if="profile" class="details">
      <ProfileAvatar
        class="portrait"
        :key="uid"
        :uid="uid"
        :profile="profile"
        @unavailable="failed = true"
      />
      <div class="identity"
        ><h2>{{ profile.nickname || t('我的角色', 'My character') }}</h2
        ><span v-if="profile.level != null">Lv. {{ profile.level }}</span></div
      >
      <div class="row"
        ><span class="uid">UID {{ uid }}</span
        ><button class="copy" type="button" @click="copy" aria-live="polite">{{
          copyLabel
        }}</button></div
      >
      <dl>
        <div v-for="{ label, value } in profileTimes" :key="label" class="row">
          <dt>{{ label }}</dt>
          <dd>{{ value ? formatProfileTime(value) : labels.profileUnknown }}</dd>
        </div>
      </dl>
      <button
        class="wide"
        type="button"
        :disabled="busy || !profile.avatarUrl || failed"
        @click="emit('editAvatarFrame', uid)"
        >{{ labels.changeAvatarFrame }}</button
      >
    </section>
    <form @submit.prevent="query(true)">
      <h2>{{
        profile ? t('切换角色', 'Switch character') : t('查找我的角色', 'Find my character')
      }}</h2>
      <input
        class="profile-uid-input"
        @input="error = null"
        :aria-describedby="error ? 'profile-uid-feedback' : undefined"
        v-model="draft"
        inputmode="numeric"
        maxlength="16"
        autocomplete="off"
        :aria-label="t('游戏 UID', 'Game UID')"
        :placeholder="t('游戏 UID', 'Game UID')"
        :disabled="busy"
        :aria-invalid="error === 'invalid'"
      />
      <p v-if="error" id="profile-uid-feedback" role="alert">{{ errors[error] }}</p>
      <button class="wide primary" type="submit" :disabled="busy">{{
        busy ? t('查询中…', 'Searching…') : t('查询并更新', 'Search and update')
      }}</button>
    </form>
  </div>
</template>
<style scoped>
.profile-page {
  max-width: 560px;
  margin: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  color: var(--heading);
  padding-bottom: 80px;
}
header,
.identity,
.row {
  display: flex;
  align-items: center;
  gap: 8px;
}
header,
.identity {
  justify-content: center;
  position: relative;
  min-height: 40px;
}
header button {
  position: absolute;
  left: 0;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: none;
  background: transparent;
  color: inherit;
}
h1,
h2 {
  margin: 0;
  line-height: 1.4;
  font-weight: 600;
  font-size: 17px;
  overflow-wrap: anywhere;
}
h1:focus {
  outline: none;
}
section,
form {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 18px;
  font-size: 15px;
}
.portrait {
  --portrait-size: clamp(106px, 35.47vw, 133px);
  margin: 26px auto 40px;
}
.identity {
  flex-wrap: wrap;
  text-align: center;
  margin-bottom: 16px;
}
.identity span,
.copy,
.wide {
  background: var(--surface-accent-subtle);
  color: var(--menu-hover-text);
  border: none;
  border-radius: 999px;
  padding: 5px 12px;
  font-size: 13px;
}
.row {
  justify-content: space-between;
  flex-wrap: wrap;
}
.uid {
  user-select: text;
  overflow-wrap: anywhere;
}
.copy {
  min-height: 34px;
}
dl {
  display: grid;
  gap: 10px;
  margin: 14px 0;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
dt {
  color: var(--text);
}
dd {
  margin: 0;
}
.wide {
  display: block;
  width: 100%;
  min-height: 44px;
  font-size: 15px;
  font-weight: 600;
}
.profile-uid-input {
  display: block;
  min-height: var(--mobile-control-size);
  margin: 12px 0;
  font-size: var(--mobile-input-font-size);
}
.primary {
  background: var(--primary-button-bg);
  color: var(--primary-text);
}
p {
  font-size: 13px;
}
button:disabled {
  opacity: 0.55;
}
</style>
