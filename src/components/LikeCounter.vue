<script setup lang="ts">
import { computed, onMounted, ref, watch, onBeforeUnmount } from 'vue'
import LikeDigit from './LikeDigit.vue'
import { Heart, RefreshCw } from 'lucide-vue-next'
import butterflyRest from '../assets/home-likes/butterfly-rest.png'
import teddyHug from '../assets/home-likes/teddy-hug.png'
import treasureChest from '../assets/home-likes/treasure-chest.png'
import greenWhirl from '../assets/home-likes/green-whirl.png'
import megaphone from '../assets/home-likes/megaphone.png'
import bestFriends from '../assets/home-likes/best-friends.png'

const props = defineProps<{
  messages: { like: string; likeTooltip: string }
  home?: boolean
  language?: 'zh' | 'en'
}>()

const count = ref<number | null>(null)
const available = ref(true)
const clickId = ref(0)
const colors = [
  '#ff648a',
  '#ff9855',
  '#e8bd38',
  '#70c764',
  '#37bbb3',
  '#609cf3',
  '#9e79ef',
  '#e770cb'
]
let likeQueue: Promise<void> = Promise.resolve()
let pendingLikes = 0

const formattedCount = computed(
  () => count.value?.toLocaleString(props.language === 'en' ? 'en' : 'zh-CN') ?? '…'
)
const characters = computed(() => Array.from(formattedCount.value))

const thanking = ref(false)
const caption = computed(() => {
  if (props.language === 'en') return thanking.value ? 'Thanks for the love!' : 'Cheer on NikkiCube'
  return thanking.value ? '收到你的心意啦' : '给暖立方一点鼓励'
})
const art = ref<HTMLElement>()
const illustrations = [butterflyRest, teddyHug, treasureChest, greenWhirl, megaphone, bestFriends]
const artIndex = ref(0)
const refreshLabel = computed(() => (props.language === 'en' ? 'Change illustration' : '换张插画'))
const numberRow = ref<HTMLElement>()
const heartColors = ['#e76d86', '#f49894', '#e47fa6', '#ed7488']
const hearts = ref<{ id: number; drift: string; color: string; fontSize: string }[]>([])
let resetTimer: number | undefined

function resetFeedback() {
  window.clearTimeout(resetTimer)
  thanking.value = false
  hearts.value = []
}

watch(() => props.home, resetFeedback)
onBeforeUnmount(resetFeedback)

function showFeedback(id: number) {
  window.clearTimeout(resetTimer)
  thanking.value = true
  resetTimer = window.setTimeout(resetFeedback, 980)
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

  art.value?.animate?.(
    [
      { transform: 'scale(.95)' },
      { transform: 'translateY(-3px) rotate(' + (id % 2 ? 3 : -3) + 'deg)' },
      { transform: 'none' }
    ],
    { duration: 340, easing: 'ease-out' }
  )
  numberRow.value?.animate?.(
    [{ transform: 'translateY(3px)' }, { transform: 'translateY(-2px)' }, { transform: 'none' }],
    { duration: 220, easing: 'ease-out' }
  )
  hearts.value = [
    ...hearts.value.slice(-7),
    {
      id,
      drift: Math.round(Math.random() * 54 - 27) + 'px',
      color: heartColors[id % heartColors.length],
      fontSize: 16 + (id % 4) * 2 + 'px'
    }
  ]
}

/** 拉取当前点赞总数；接口不可用时（如纯静态环境）隐藏计数器。参数：无。 */
async function loadCount() {
  try {
    const response = await fetch('/api/like', { headers: { accept: 'application/json' } })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = (await response.json()) as { count?: unknown }
    if (typeof data.count !== 'number') throw new Error('bad payload')
    count.value = data.count
  } catch {
    available.value = false
  }
}

/** 点赞请求串行发送，避免服务端响应乱序覆盖较新的计数。 */
async function like() {
  if (count.value === null) return
  const currentCount = count.value
  pendingLikes += 1
  clickId.value += 1
  count.value = currentCount + 1
  if (props.home) showFeedback(clickId.value)

  likeQueue = likeQueue
    .catch(() => undefined)
    .then(async () => {
      const confirmedCount = count.value ?? currentCount
      try {
        const response = await fetch('/api/like', {
          method: 'POST',
          headers: { accept: 'application/json' }
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const data = (await response.json()) as { count?: unknown }
        if (typeof data.count !== 'number') throw new Error('bad payload')
        count.value = data.count + pendingLikes - 1
      } catch {
        count.value = Math.max(0, (count.value ?? confirmedCount) - 1)
        if (pendingLikes === 1 && thanking.value) resetFeedback()
      } finally {
        pendingLikes -= 1
      }
    })
  await likeQueue
}

onMounted(loadCount)
</script>

<template>
  <button
    v-if="available"
    class="like-counter"
    :class="{ liked: clickId > 0, 'home-like': home }"
    type="button"
    :title="props.messages.likeTooltip"
    :aria-label="`${props.messages.like} ${formattedCount}`"
    @click="like"
  >
    <span v-if="home" class="home-art" aria-hidden="true">
      <img
        ref="art"
        :src="illustrations[artIndex]"
        alt=""
        draggable="false"
        @error="artIndex = 0"
      />
      <span
        v-for="heart in hearts"
        :key="heart.id"
        class="floating-heart"
        :style="{ '--drift': heart.drift, color: heart.color, fontSize: heart.fontSize }"
        @animationend="hearts = hearts.filter((item) => item.id !== heart.id)"
        >♥</span
      >
    </span>
    <span v-else :key="`heart-${clickId}`" class="like-heart" aria-hidden="true">
      <Heart :size="16" />
      <i
        v-for="(color, index) in clickId ? colors : []"
        :key="color"
        class="like-dot"
        :style="{ background: color, rotate: `${index * 45}deg` }"
      />
    </span>
    <span ref="numberRow" class="like-counter-number" aria-hidden="true">
      <span v-if="home" class="home-heart">♥</span>
      <template v-for="(char, index) in characters" :key="characters.length - index">
        <LikeDigit v-if="/[0-9]/.test(char)" :digit="Number(char)" :animate-leading="clickId > 0" />
        <span v-else>{{ char }}</span>
      </template>
    </span>
    <span v-if="home" class="home-caption" aria-hidden="true">
      {{ caption }}
    </span>
  </button>
  <button
    v-if="available && home"
    class="refresh-art"
    type="button"
    :title="refreshLabel"
    :aria-label="refreshLabel"
    @click="artIndex = (artIndex + 1) % illustrations.length"
  >
    <RefreshCw :size="16" aria-hidden="true" />
  </button>
</template>

<style scoped>
.collection-like-target .like-counter.home-like {
  --blush: #ffe1dfcc;
  --caption: #786a6a;
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--like-art-width);
  grid-template-rows: 1fr 1fr;
  gap: 6px 40px;
  width: 100%;
  height: auto;
  min-height: 104px;
  padding: 0 var(--like-art-inset) 0 16px;
  border-color: var(--line);
  border-radius: 16px;
  background:
    radial-gradient(ellipse at 80% 110%, var(--blush), transparent 60%), var(--surface-strong);
  text-align: left;
  user-select: none;
  touch-action: manipulation;
  font-size: 26px;
  font-weight: 750;
}
:global(html[data-theme='dark'] .collection-like-target .like-counter.home-like) {
  --blush: #593744cc;
  --caption: #cababc;
}
.collection-like-target .home-like:active:not(:disabled) {
  border-color: var(--pink-deep);
  transform: none;
}
.home-art {
  position: relative;
  grid-column: 2;
  grid-row: 1 / 3;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 76px;
  pointer-events: none;
}
.home-art img {
  width: 100%;
  height: auto;
}
.refresh-art {
  position: absolute;
  top: 50%;
  right: calc(var(--like-art-inset) + var(--like-art-width));
  translate: 0 -50%;
  display: grid;
  place-items: center;
  width: 40px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--pink-deep);
  cursor: pointer;
  touch-action: manipulation;
}
@media (prefers-reduced-motion: no-preference) {
  .refresh-art svg {
    transition: transform var(--motion-base) ease;
  }
  .refresh-art:active svg {
    transform: rotate(90deg);
  }
}
.home-like .like-counter-number {
  color: #dc7487;
  align-self: end;
  justify-content: flex-start;
  align-items: center;
  line-height: 1.14;
}
.home-heart {
  margin-right: 7px;
  font-size: 18px;
}
.home-caption {
  align-self: start;
  font-size: 12px;
  font-weight: 400;
  color: var(--caption);
  white-space: normal;
}
.floating-heart {
  position: absolute;
  top: 28%;
  left: 50%;
  translate: -50% -50%;
  opacity: 0;
  animation: float-heart 790ms ease-out;
}
@keyframes float-heart {
  0% {
    transform: scale(0.45);
  }
  22% {
    opacity: 1;
    transform: translateY(-16px) scale(1.12);
  }
  60% {
    opacity: 0.94;
    transform: translate(calc(var(--drift) * 0.55), -36px);
  }
  100% {
    opacity: 0;
    transform: translate(var(--drift), -61px) rotate(12deg) scale(0.75);
  }
}
@media (max-width: 330px) {
  .collection-like-target .like-counter.home-like {
    padding-left: 10px;
    font-size: 22px;
  }
}
</style>
