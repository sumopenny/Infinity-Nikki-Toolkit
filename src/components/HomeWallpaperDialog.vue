<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, ChevronDown, ImagePlus, X } from 'lucide-vue-next'
import { homeWallpapers, wallpaperUrl } from '../data/homeWallpapers'
import { wallpaperIntervals, type useHomeWallpaper } from '../composables/useHomeWallpaper'
import { vImageSkeleton } from '../utils/imageSkeleton'
import { vSegmentedIndicator } from '../utils/segmentedIndicator'
import { homeWallpaperMessages } from '../i18n/messages/homeWallpaper'
import { MAX_CUSTOM_WALLPAPERS } from '../data/homeWallpaperLimits'

const props = defineProps<{
  visible: boolean
  language: 'zh' | 'en'
  wallpaper: ReturnType<typeof useHomeWallpaper>
}>()
const emit = defineEmits<{ close: [] }>()
const {
  selected,
  lightness,
  blur,
  customPhotos,
  rotationIds,
  rotating,
  interval,
  toggleRotation,
  setIntervalSeconds,
  remove,
  pending,
  uploading,
  select,
  upload,
  setLightness,
  setBlur,
  persist,
  reset
} = props.wallpaper
const input = ref<HTMLInputElement | null>(null)
const rotationMode = ref(false)
const atLimit = computed(() => customPhotos.value.length >= MAX_CUSTOM_WALLPAPERS)
const t = (zh: string, en: string) => (props.language === 'zh' ? zh : en)
const options = computed(() => [
  ...homeWallpapers.map((item) => ({
    id: item.id,
    name: props.language === 'zh' ? item.label : item.en,
    url: wallpaperUrl(item, true),
    custom: false
  })),
  ...customPhotos.value.map((item) => ({
    ...item,
    name: item.name || t('自定义壁纸', 'Custom wallpaper'),
    custom: true
  }))
])
const intervalLabel = computed(() => t(`${interval.value} 秒`, `${interval.value} sec`))

function accept(files?: FileList | File[]) {
  if (files?.length && !uploading.value) void upload(Array.from(files))
}
function chosen(event: Event) {
  const target = event.target as HTMLInputElement
  accept(target.files ?? undefined)
  target.value = ''
}
function paste(event: ClipboardEvent) {
  const files = Array.from(event.clipboardData?.files ?? []).filter((item) =>
    item.type.startsWith('image/')
  )
  if (files.length) {
    event.preventDefault()
    accept(files)
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="wallpaper-drawer">
      <section
        v-if="visible"
        id="home-wallpaper-drawer"
        class="home-wallpaper-drawer"
        :aria-label="t('主页壁纸', 'Home wallpaper')"
        @paste="paste"
      >
        <header class="wallpaper-header">
          <div class="wallpaper-library-header">
            <div
              v-segmented-indicator
              class="wallpaper-modes sidebar-mode-switch"
              role="group"
              :aria-label="t('照片操作', 'Photo actions')"
            >
              <button
                type="button"
                :class="{ active: !rotationMode }"
                :aria-pressed="!rotationMode"
                @click="rotationMode = false"
                >{{ t('选择壁纸', 'Choose wallpaper') }}</button
              >
              <button
                type="button"
                :class="{ active: rotationMode }"
                :aria-pressed="rotationMode"
                @click="rotationMode = true"
                >{{ t('选择轮换照片', 'Choose slideshow photos') }}</button
              >
            </div>
            <p class="wallpaper-count"
              >{{ homeWallpaperMessages[language].count(customPhotos.length)
              }}<span v-if="rotationMode" role="status">
                ·
                {{
                  rotationIds.length < 2
                    ? t(
                        '至少选择两张照片才能开启轮换',
                        'Select at least two photos to start the slideshow'
                      )
                    : t(
                        `已选 ${rotationIds.length} 张，按勾选顺序轮换`,
                        `${rotationIds.length} selected; plays in selection order`
                      )
                }}</span
              ></p
            >
          </div>
          <button type="button" class="wallpaper-reset" :disabled="uploading" @click="reset">{{
            t('恢复默认', 'Restore default')
          }}</button>
          <button
            type="button"
            class="home-wallpaper-close"
            :aria-label="t('收起', 'Collapse')"
            @click="emit('close')"
            ><ChevronDown :size="20"
          /></button>
        </header>
        <div class="wallpaper-content">
          <div
            class="wallpaper-library"
            @dragover.prevent
            @drop.prevent="accept($event.dataTransfer?.files)"
          >
            <div class="wallpaper-list" :aria-label="t('壁纸列表', 'Wallpapers')">
              <div v-for="item in options" :key="item.id" class="wallpaper-tile">
                <button
                  type="button"
                  class="wallpaper-option"
                  :class="{ active: selected === item.id }"
                  :aria-pressed="selected === item.id"
                  :aria-label="item.name"
                  :title="item.name"
                  :disabled="uploading"
                  @click="select(item.id)"
                >
                  <img v-image-skeleton :src="item.url" alt="" loading="lazy" />
                  <span v-if="selected === item.id" class="wallpaper-check" aria-hidden="true">
                    <Check :size="16" />
                  </span>
                  <span v-if="pending === item.id" class="wallpaper-loading">{{
                    t('加载中…', 'Loading…')
                  }}</span>
                </button>
                <button
                  v-if="item.custom"
                  type="button"
                  class="wallpaper-remove"
                  :disabled="uploading"
                  :aria-label="t('移除照片：', 'Remove photo: ') + item.name"
                  @click="remove(item.id)"
                  ><X :size="14"
                /></button>
                <label v-if="rotationMode" class="wallpaper-pick app-checkbox-label">
                  <input
                    class="app-checkbox"
                    type="checkbox"
                    :checked="rotationIds.includes(item.id)"
                    :disabled="uploading"
                    @change="toggleRotation(item.id)"
                  />
                  <span>{{ item.name }}</span>
                </label>
              </div>
              <button
                class="wallpaper-upload"
                type="button"
                :disabled="uploading || atLimit"
                :title="t('点击、拖拽或 Ctrl + V 粘贴图片', 'Choose, drop or paste images')"
                @click="input?.click()"
              >
                <ImagePlus :size="23" /><span>{{
                  uploading ? homeWallpaperMessages[language].working : t('添加照片', 'Add photos')
                }}</span>
              </button>
            </div>
            <input
              ref="input"
              type="file"
              hidden
              multiple
              accept=".jpg,.jpeg,.png,.webp,.avif"
              @change="chosen"
            />
          </div>
          <div class="wallpaper-controls">
            <label class="wallpaper-lightness">
              <span
                >{{ t('文字明暗', 'Text lightness') }} <strong>{{ lightness }}%</strong></span
              >
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                :value="lightness"
                @input="setLightness(Number(($event.target as HTMLInputElement).value))"
                @change="persist"
              />
              <span class="wallpaper-lightness-labels"
                ><small>{{ t('深色', 'Dark') }}</small
                ><small>{{ t('浅色', 'Light') }}</small></span
              >
            </label>
            <label class="wallpaper-lightness">
              <span
                >{{ t('背景模糊度', 'Background blur') }} <strong>{{ blur }}px</strong></span
              >
              <input
                type="range"
                min="0"
                max="20"
                step="1"
                :value="blur"
                @input="setBlur(Number(($event.target as HTMLInputElement).value))"
                @change="persist"
              />
              <span class="wallpaper-lightness-labels"
                ><small>{{ t('清晰', 'Clear') }}</small
                ><small>{{ t('模糊', 'Blurred') }}</small></span
              >
            </label>
            <div class="wallpaper-lightness">
              <div class="wallpaper-rotation-heading">
                <span>{{ t('轮换间隔', 'Slideshow interval') }}</span>
                <small v-if="rotating" class="wallpaper-hint">{{
                  t('收起设置后开始轮换', 'Slideshow starts when settings close')
                }}</small>
                <strong>{{ intervalLabel }}</strong>
              </div>
              <input
                type="range"
                min="0"
                :max="wallpaperIntervals.length - 1"
                step="1"
                :aria-label="t('轮换间隔', 'Slideshow interval')"
                :disabled="!rotating || uploading"
                :value="wallpaperIntervals.findIndex((seconds) => seconds === interval)"
                @input="
                  setIntervalSeconds(
                    wallpaperIntervals[Number(($event.target as HTMLInputElement).value)]!
                  )
                "
              />
              <span class="wallpaper-lightness-labels"
                ><small>{{ t('1 秒', '1 sec') }}</small
                ><small>{{ t('10 秒', '10 sec') }}</small></span
              >
            </div>
          </div>
        </div>
      </section>
    </Transition>
  </Teleport>
</template>

<style scoped>
.home-wallpaper-drawer {
  position: fixed;
  z-index: 90;
  inset: auto 0 0;
  box-shadow: var(--dialog-shadow);
  max-height: 100dvh;
  overflow: auto;
  padding: 16px clamp(18px, 3vw, 44px) 22px;
  border-top: 1px solid var(--line);
  border-radius: 36px 36px 0 0;
  background: var(--surface-strong);
  color: var(--text);
}
.wallpaper-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.wallpaper-reset,
.home-wallpaper-close {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 30px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text);
  font-size: 12px;
}
.wallpaper-reset {
  padding: 4px 10px;
  color: var(--pink-deep);
}
.home-wallpaper-close {
  width: 32px;
}
.wallpaper-reset:hover:not(:disabled),
.home-wallpaper-close:hover {
  background: var(--interactive-hover-bg);
}
.wallpaper-content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(150px, 22.5vw, 310px);
  gap: 20px;
  align-items: center;
}
.wallpaper-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  align-items: start;
  min-width: 0;
  gap: 10px;
  overflow-y: auto;
  max-height: 260px;
  padding: 3px 3px 8px;
  scrollbar-width: thin;
}
.wallpaper-option,
.wallpaper-upload {
  position: relative;
  aspect-ratio: 16/9;
  min-width: 0;
  border: 2px solid var(--line);
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--surface-soft);
}
.wallpaper-option {
  padding: 0;
  width: 100%;
}
.wallpaper-library {
  min-width: 0;
}
.wallpaper-count {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
}
.wallpaper-tile {
  position: relative;
  min-width: 0;
}
.wallpaper-library-header {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 16px;
}
.wallpaper-modes {
  width: fit-content;
}
.wallpaper-remove {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 50%;
  color: var(--text);
  background: var(--surface-strong);
  padding: 0;
}
.wallpaper-pick {
  --checkbox-size: 16px;
  display: flex;
  gap: 5px;
  align-items: center;
  font-size: 11px;
  margin-top: 5px;
}
.wallpaper-pick span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.wallpaper-rotation-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}
.wallpaper-hint {
  color: var(--muted);
  font-size: 11px;
  margin: 8px 0 0;
}
.wallpaper-rotation-heading .wallpaper-hint {
  margin: 0;
}
.wallpaper-lightness input[type='range']:disabled {
  opacity: 0.5;
  cursor: default;
}
.wallpaper-option:hover:not(:disabled),
.wallpaper-option.active {
  border-color: var(--pink-deep);
}
.wallpaper-option img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}
.wallpaper-check,
.wallpaper-loading {
  position: absolute;
  bottom: 5px;
  background: var(--pink-deep);
  color: white;
  border-radius: 999px;
}
.wallpaper-check {
  right: 5px;
  display: flex;
  padding: 2px;
}
.wallpaper-loading {
  left: 5px;
  font-size: 11px;
  padding: 3px 7px;
}
.wallpaper-upload {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 4px;
  border: 1px dashed var(--line);
  color: var(--pink-deep);
  font-size: 12px;
}
.wallpaper-upload:hover:not(:disabled) {
  border-color: var(--pink-deep);
  background: var(--interactive-hover-bg);
}
.wallpaper-controls {
  display: grid;
  gap: 14px;
  min-width: 0;
  padding-left: 20px;
  border-left: 1px solid var(--line-soft);
}
.wallpaper-lightness {
  display: grid;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
}
.wallpaper-lightness span {
  display: flex;
  justify-content: space-between;
  gap: 6px;
}
.wallpaper-lightness input[type='range'] {
  appearance: none;
  width: 100%;
  min-width: 0;
  height: 16px;
  margin: 0;
  background: transparent;
  cursor: pointer;
}
.wallpaper-lightness input[type='range']::-webkit-slider-runnable-track {
  height: 8px;
  border-radius: 99px;
  background: var(--param-slider-track);
}
.wallpaper-lightness input[type='range']::-moz-range-track {
  height: 8px;
  border-radius: 99px;
  background: var(--param-slider-track);
}
.wallpaper-lightness input[type='range']::-webkit-slider-thumb {
  appearance: none;
  box-sizing: border-box;
  width: 16px;
  height: 16px;
  margin-top: -4px;
  border: 2px solid var(--surface);
  border-radius: 50%;
  background: var(--pink-deep);
  box-shadow: var(--param-slider-thumb-shadow);
}
.wallpaper-lightness input[type='range']::-moz-range-thumb {
  box-sizing: border-box;
  width: 16px;
  height: 16px;
  border: 2px solid var(--surface);
  border-radius: 50%;
  background: var(--pink-deep);
  box-shadow: var(--param-slider-thumb-shadow);
}
.wallpaper-lightness-labels {
  color: var(--muted);
}
.wallpaper-drawer-enter-active {
  transition: transform var(--mobile-motion-enter, 220ms) var(--ease-spring);
}
.wallpaper-drawer-leave-active {
  transition: transform var(--mobile-motion-leave, 160ms) ease-in;
  pointer-events: none;
}
.wallpaper-drawer-enter-from,
.wallpaper-drawer-leave-to {
  transform: translateY(100%);
}
@media (max-width: 640px) {
  .wallpaper-content {
    grid-template-columns: 1fr;
    align-items: start;
  }
  .wallpaper-controls {
    border-left: 0;
    border-top: 1px solid var(--line-soft);
    padding: 16px 0 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .wallpaper-drawer-enter-active,
  .wallpaper-drawer-leave-active {
    transition: none;
  }
}
</style>
