<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Camera } from 'lucide-vue-next'
import type { Language } from '../i18n'
import type { ProfileLoader } from '../composables/useGameAlbumProfiles'
import { useManualProfile } from '../composables/useManualProfile'
import { readMobileCover, writeMobileCover } from '../utils/homeWallpaperStorage'
import { snapshotImageFile } from '../utils/image'
import { convertImageForStorage } from '../utils/storedImage'
import DesktopMenuTransition from './DesktopMenuTransition.vue'
import ProfileAvatar from './ProfileAvatar.vue'

const props = defineProps<{ language: Language; disabled: boolean; loadProfile: ProfileLoader }>()
const emit = defineEmits<{ openProfile: [] }>()
const t = (zh: string, en: string) => (props.language === 'zh' ? zh : en)
const { uid, profile } = useManualProfile(props.loadProfile)
const input = ref<HTMLInputElement>()
const trigger = ref<HTMLButtonElement>()
const actions = ref<HTMLElement>()
const expanded = ref(false)
watch(expanded, (open, _, cleanup) => {
  if (!open) return
  function dismiss(event: Event) {
    const target = event.target as Node
    if (!trigger.value?.contains(target) && !actions.value?.contains(target)) expanded.value = false
  }
  document.addEventListener('pointerdown', dismiss)
  document.addEventListener('focusin', dismiss)
  cleanup(() => {
    document.removeEventListener('pointerdown', dismiss)
    document.removeEventListener('focusin', dismiss)
  })
})
function closeActions() {
  expanded.value = false
  trigger.value?.focus({ preventScroll: true })
}
function changeCover() {
  closeActions()
  input.value?.click()
}
const cover = ref('')
const busy = ref(false)
const error = ref(false)
let disposed = false
// 仅在保存或重置成功后忽略迟到的初始读取结果。
let modified = false

function display(blob?: Blob) {
  if (disposed) return
  const next = blob ? URL.createObjectURL(blob) : ''
  if (cover.value) URL.revokeObjectURL(cover.value)
  cover.value = next
}
onMounted(async () => {
  try {
    const saved = await readMobileCover()
    if (!modified && saved) display(saved)
  } catch {
    if (!modified && !busy.value && !disposed) error.value = true
  }
})
onBeforeUnmount(() => {
  disposed = true
  if (cover.value) URL.revokeObjectURL(cover.value)
})

async function save(file?: File) {
  if (busy.value) return
  expanded.value = false
  busy.value = true
  error.value = false
  try {
    const blob = file
      ? await convertImageForStorage(await snapshotImageFile(file), { maxEdge: 1920 })
      : undefined
    if (disposed) return
    await writeMobileCover(blob)
    modified = true
    display(blob)
  } catch {
    error.value = true
  } finally {
    busy.value = false
  }
}

function coverFailed() {
  display()
  error.value = true
}
function choose(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (file) void save(file)
}
</script>
<template>
  <div class="hero" :class="{ custom: cover }" @keydown.esc="closeActions">
    <input ref="input" hidden type="file" accept="image/*" @change="choose" />
    <button
      ref="trigger"
      type="button"
      class="background"
      :disabled="busy"
      :aria-label="busy ? t('处理中…', 'Saving…') : t('更换背景', 'Change cover')"
      :aria-expanded="cover ? expanded : undefined"
      @click="cover ? (expanded = !expanded) : changeCover()"
    >
      <img v-if="cover" :src="cover" alt="" @error="coverFailed" />
      <span class="change" aria-hidden="true"><Camera :size="16" /></span>
    </button>
    <DesktopMenuTransition>
      <div v-if="cover && expanded" ref="actions" class="cover-actions">
        <button type="button" @click="changeCover">{{ t('更换背景', 'Change cover') }}</button>
        <button type="button" class="reset" @click="save()">{{ t('恢复默认', 'Reset') }}</button>
      </div>
    </DesktopMenuTransition>
    <span v-if="busy" role="status">{{ t('处理中…', 'Saving…') }}</span>
    <span v-if="error" role="alert">{{
      t('背景加载或保存失败，请重试。', 'Could not load or save the cover. Try again.')
    }}</span>
    <button class="character" type="button" :disabled="disabled" @click="emit('openProfile')">
      <ProfileAvatar :uid="uid" :profile="profile" />
      <span class="info"
        ><strong>{{ profile?.nickname || t('我的角色', 'My character') }}</strong>
        <span>{{
          uid
            ? 'UID ' + uid + ' · ' + t('查看角色', 'View profile')
            : t('输入游戏 UID，查看角色资料', 'Enter your game UID to view your profile')
        }}</span></span
      >
    </button>
  </div>
</template>
<style scoped>
.hero {
  position: relative;
  aspect-ratio: 4/3;
  isolation: isolate;
  overflow: hidden;
  color: #543f4a;
  background:
    radial-gradient(ellipse 65% 110% at 12% 0%, #fff1df, transparent),
    radial-gradient(ellipse at 93% 0%, #e3dafa, transparent 66%),
    linear-gradient(130deg, #f0d2f0, #ffcfd9 64%, #fff0e7);
}
:root[data-theme='dark'] .hero {
  color: #fff1f6;
  background:
    radial-gradient(ellipse at 93% 0%, #504969, transparent 66%),
    linear-gradient(130deg, #5b435d, #774e66 64%, #483743);
}
button {
  border: 0;
  color: inherit;
  background: none;
  padding: 0;
}
.background,
.background img,
.background:after {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.background:after {
  content: '';
  background:
    linear-gradient(30deg, #ffffff66, transparent 52%),
    radial-gradient(circle at 95% 120%, #ffffff33 35%, #ffffff99 35.15%, transparent 35.6%),
    radial-gradient(circle at 15% -50%, #ffffff22 36%, #ffffff66 36.3%, transparent 36.6%);
}
.custom .background:after {
  top: auto;
  height: 50%;
  /* 在内容区圆角的上沿达到最终不透明度。 */
  background: linear-gradient(
    180deg,
    rgba(28, 28, 28, 0) 0%,
    rgba(28, 28, 28, 0.08) 20%,
    rgba(28, 28, 28, 0.22) 40%,
    rgba(28, 28, 28, 0.41) 60%,
    rgba(28, 28, 28, 0.57) 75%,
    rgba(28, 28, 28, 0.6) calc(100% - 22px)
  );
}
.change {
  position: absolute;
  top: 12px;
  right: 14px;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #ffffff45;
  color: #543f4a;
  z-index: 1;
}
.custom .change,
:root[data-theme='dark'] .change {
  color: white;
  background: rgba(28, 20, 25, 0.25);
  filter: drop-shadow(0 1px 2px #0003);
}
.background:focus-visible .change {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
.cover-actions {
  position: absolute;
  top: 46px;
  right: 14px;
  z-index: 2;
  display: grid;
  padding: 4px;
  border-radius: 14px;
  background: var(--surface-strong);
  color: var(--heading);
  box-shadow: 0 4px 16px #0002;
}
.cover-actions button {
  min-height: 42px;
  padding: 0 16px;
  font-size: 14px;
  border-radius: 10px;
}
.cover-actions button:is(:hover, :active, :focus-visible) {
  background: var(--surface-accent-subtle);
}
[role='alert'],
[role='status'] {
  position: absolute;
  top: 12px;
  left: 14px;
  max-width: calc(100% - 66px);
  padding: 6px 11px;
  font-size: 12px;
  border-radius: 14px;
  color: white;
  background: #281420aa;
  pointer-events: none;
}
.character {
  position: absolute;
  bottom: clamp(42px, 11.47vw, 68px);
  left: 6.4%;
  max-width: 87.2%;
  display: flex;
  align-items: center;
  gap: 24px;
  text-align: left;
}
.custom .character {
  color: white;
  text-shadow: 0 1px 4px #1e0a1488;
}
.info {
  min-width: 0;
  display: grid;
  gap: 4px;
  font-size: 12px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
strong {
  font-size: 17px;
  font-weight: 600;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
