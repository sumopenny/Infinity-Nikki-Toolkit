<script setup lang="ts">
import { CircleUserRound, ContactRound } from 'lucide-vue-next'
import { computed, ref, shallowRef, watch, watchEffect } from 'vue'
import { useAnimatedHeadFrame } from '../composables/useAnimatedHeadFrame'
import { headFrames } from '../utils/animatedHeadFrames'
import { avatarCanvasSize, drawAvatar } from '../utils/avatarSimulator'
import { useProfileAvatar } from '../composables/useProfileAvatar'
import type { GameAlbumProfile } from '../composables/useGameAlbumProfiles'

const props = defineProps<{ uid: string; profile?: GameAlbumProfile }>()
const emit = defineEmits<{ unavailable: [] }>()
const { avatars, load } = useProfileAvatar()
watch(
  () => props.uid,
  (uid) => {
    if (uid) load(uid)
  },
  { immediate: true }
)
const failedAvatarUrl = ref<string>()
watch(
  () => props.profile,
  () => {
    failedAvatarUrl.value = undefined
  }
)
const savedAvatar = computed(() => {
  const saved = avatars.get(props.uid)
  return saved?.image === failedAvatarUrl.value ? null : saved
})
const avatarUrl = computed(() => {
  const url = props.profile?.avatarUrl
  return url === failedAvatarUrl.value ? null : url
})
const animation = computed(() => headFrames[savedAvatar.value?.frameId ?? '']?.animation)
const photo = shallowRef<HTMLImageElement | null>(null)
const animatedAvatar = ref<HTMLCanvasElement | null>(null)
watch(
  [avatarUrl, animation],
  async ([url, frame], _, cleanup) => {
    photo.value = null
    if (!url || !frame) return
    let stale = false
    const image = new Image()
    cleanup(() => {
      stale = true
      image.removeAttribute('src')
    })
    image.crossOrigin = 'anonymous'
    image.referrerPolicy = 'no-referrer'
    image.src = url
    try {
      await image.decode()
      if (!stale) photo.value = image
    } catch {
      // Keep the saved preview when the original photo cannot be loaded.
    }
  },
  { immediate: true }
)
const { canvas: frameCanvas } = useAnimatedHeadFrame(
  animation,
  () => !!photo.value,
  () => 0,
  repaintAvatar
)
const animationReady = computed(() => !!photo.value && !!frameCanvas.value)
function repaintAvatar() {
  const canvas = animatedAvatar.value
  const saved = savedAvatar.value
  if (!canvas || !saved || !photo.value || !frameCanvas.value) return
  const scale = canvas.width / avatarCanvasSize
  canvas.getContext('2d')!.setTransform(scale, 0, 0, scale, 0, 0)
  drawAvatar(
    canvas,
    photo.value,
    frameCanvas.value,
    saved.zoom,
    saved.x,
    saved.y,
    true,
    animation.value?.photoCrop
  )
}
watchEffect(repaintAvatar, { flush: 'post' })
function onAvatarError(event: Event) {
  const url = (event.currentTarget as HTMLImageElement).src
  if (url === props.profile?.avatarUrl) emit('unavailable')
  failedAvatarUrl.value = url
}
</script>
<template>
  <span class="album-profile-avatar" :class="{ 'has-frame': savedAvatar }">
    <canvas
      v-if="animation"
      v-show="animationReady"
      ref="animatedAvatar"
      width="256"
      height="256"
      aria-hidden="true"
    />
    <img
      v-if="savedAvatar"
      v-show="!animationReady"
      :src="savedAvatar.image"
      alt=""
      @error="onAvatarError"
    />
    <img
      v-else-if="avatarUrl"
      :key="avatarUrl"
      :src="avatarUrl"
      alt=""
      referrerpolicy="no-referrer"
      decoding="async"
      @error="onAvatarError"
    />
    <ContactRound v-else-if="!uid" :size="26" aria-hidden="true" />
    <CircleUserRound v-else :size="26" aria-hidden="true" />
  </span>
</template>
<style scoped>
.album-profile-avatar {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  box-sizing: border-box;
  width: var(--portrait-size, 64px);
  height: var(--portrait-size, 64px);
  flex-shrink: 0;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: var(--surface-accent-subtle);
  color: var(--menu-hover-text);
}

.album-profile-avatar img,
.album-profile-avatar canvas {
  width: 100%;
  height: 100%;
  border-radius: inherit;
  object-fit: cover;
}

.album-profile-avatar.has-frame {
  border-color: transparent;
  background: transparent;
}

.album-profile-avatar.has-frame img,
.album-profile-avatar.has-frame canvas {
  /* Transparent canvas margins extend beyond the original 64px avatar slot. */
  position: absolute;
  top: 50%;
  left: 50%;
  width: calc(var(--portrait-size, 64px) * 1.6875);
  height: calc(var(--portrait-size, 64px) * 1.6875);
  max-width: none;
  transform: translate(-50%, -50%);
  pointer-events: none;
  border-radius: 0;
  object-fit: contain;
}
</style>
