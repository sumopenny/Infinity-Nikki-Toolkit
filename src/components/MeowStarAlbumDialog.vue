<script setup lang="ts">
import { createMeowSession, type MeowSession } from '../utils/meowStarSession'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  discoverMeowService,
  meowEndpoint,
  meowRequest,
  parseMeowPage,
  type MeowPhoto
} from '../utils/meowStarClient'
const props = defineProps<{
  session?: MeowSession | null
  accountLabel?: (uid: string) => string
  loadProfile?: (uid: string) => Promise<unknown>
}>()
const emit = defineEmits<{
  close: []
  openAlbum: [photos: import('../utils/photoGrouping').FilePhotoItem[], session: MeowSession]
}>()
const address = ref(props.session?.base ?? 'https://127.0.0.1:27124'),
  connected = ref(false),
  error = ref(''),
  busy = ref(false)
const photos = ref<MeowPhoto[]>([]),
  account = ref(props.session?.scope.accountUid ?? ''),
  original = ref(''),
  selected = ref<MeowPhoto | null>(null)
const discovering = ref(false),
  discoveryMessage = ref('')
let discoveryController = new AbortController()
async function discover() {
  if (discovering.value || busy.value || connected.value) return
  discoveryController.abort()
  discoveryController = new AbortController()
  const signal = discoveryController.signal
  discovering.value = true
  discoveryMessage.value = ''
  error.value = ''
  try {
    const found = await discoverMeowService(signal)
    if (signal.aborted) return
    address.value = found
    await load()
    discoveryMessage.value = '已找到暖立方连接服务。'
  } catch (e) {
    if (!signal.aborted) error.value = e instanceof Error ? e.message : String(e)
  } finally {
    if (!signal.aborted) discovering.value = false
  }
}
let controller = new AbortController(),
  imageController = new AbortController()
const accounts = computed(() =>
  [...new Set(photos.value.map((x) => x.accountUid))].filter(Boolean).sort()
)
const accountPhotos = computed(() =>
  photos.value.filter((x) => !!account.value && x.accountUid === account.value)
)
const filtered = accountPhotos
const limit = ref(100)
function clearImage() {
  imageController.abort()
  imageController = new AbortController()
  if (original.value) URL.revokeObjectURL(original.value)
  original.value = ''
  selected.value = null
}
function disconnect() {
  discoveryController.abort()
  discovering.value = false
  discoveryMessage.value = ''
  controller.abort()
  controller = new AbortController()
  connected.value = false
  photos.value = []
  busy.value = false
  error.value = ''
  account.value = ''
  clearImage()
}
async function load() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  const signal = controller.signal
  try {
    const base = meowEndpoint(address.value)
    const result = new Map<number, MeowPhoto>(),
      cursors = new Set<string>()
    let cursor: string | null = null
    do {
      const page = parseMeowPage(
        await (
          await meowRequest(
            base,
            `photos${cursor ? '?cursor=' + encodeURIComponent(cursor) : ''}`,
            '',
            signal,
            undefined
          )
        ).json()
      )
      for (const photo of page.items) result.set(photo.id, photo)
      cursor = page.nextCursor ? JSON.stringify(page.nextCursor) : null
      if (cursor && cursors.has(cursor)) throw new Error('重复分页游标')
      if (cursor) cursors.add(cursor)
    } while (cursor && !signal.aborted)
    if (!signal.aborted) {
      clearImage()
      connected.value = true
      photos.value = [...result.values()]
      accounts.value.forEach((uid) => {
        void props.loadProfile?.(uid)
      })
      if (!accounts.value.includes(account.value)) account.value = accounts.value[0] ?? ''
      limit.value = 100
    }
  } catch (e) {
    if (!signal.aborted) error.value = e instanceof Error ? e.message : String(e)
  } finally {
    if (!signal.aborted) busy.value = false
  }
}
async function preview(photo: MeowPhoto) {
  clearImage()
  selected.value = photo
  error.value = ''
  const signal = imageController.signal
  try {
    const blob = await (
      await meowRequest(address.value, `photos/${photo.id}/original`, '', signal)
    ).blob()
    if (!signal.aborted) original.value = URL.createObjectURL(blob)
  } catch (e) {
    if (!signal.aborted) error.value = e instanceof Error ? e.message : String(e)
  }
}
async function openAlbum() {
  if (busy.value || !account.value) return
  busy.value = true
  error.value = ''
  const signal = controller.signal
  try {
    const connection = createMeowSession(address.value, '', undefined, {
      accountUid: account.value,
      albumKey: ''
    })
    const items = []
    for (const photo of filtered.value.filter((p) => !p.missing && !p.corrupted)) {
      items.push(await connection.snapshot(photo))
      if (signal.aborted) return
    }
    if (!signal.aborted) emit('openAlbum', items, connection)
  } catch (e) {
    if (!signal.aborted) error.value = e instanceof Error ? e.message : String(e)
  } finally {
    if (!signal.aborted) busy.value = false
  }
}
async function trashPhoto(photo: MeowPhoto) {
  if (
    busy.value ||
    !window.confirm(
      `将 ${photo.fileName} 移入喵星图回收站？这只从图库隐藏，原文件仍留在游戏目录，可在喵星图恢复。`
    )
  )
    return
  busy.value = true
  error.value = ''
  const signal = controller.signal
  try {
    const result = await (
      await meowRequest(address.value, 'photos/trash', '', signal, { ids: [photo.id] })
    ).json()
    if (signal.aborted) return
    if (result.affected !== 1) throw new Error('删除未完成，请刷新相册确认状态')
    photos.value = photos.value.filter((p) => p.id !== photo.id)
    if (selected.value?.id === photo.id) clearImage()
  } catch (e) {
    if (!signal.aborted) error.value = e instanceof Error ? e.message : String(e)
  } finally {
    if (!signal.aborted) busy.value = false
  }
}
function changeAccount() {
  changeAlbum()
}
function changeAlbum() {
  limit.value = 100
  clearImage()
}
onBeforeUnmount(disconnect)
onMounted(() => {
  if (props.session) void load()
})
</script>
<template>
  <dialog open class="meow-dialog" aria-labelledby="meow-title" @cancel.prevent="emit('close')">
    <header
      ><h2 id="meow-title">通过喵星图读取相册</h2
      ><button type="button" @click="emit('close')">关闭</button></header
    >
    <p>在喵星图「暖立方相册」插件中启动连接服务，即可读取相册。</p>
    <label>连接地址 <input v-model="address" :disabled="connected || busy || discovering" /></label>
    <button v-if="!connected" :disabled="busy || discovering" @click="discover">{{
      discovering ? '正在查找…' : '查找并连接'
    }}</button>
    <p v-if="discoveryMessage" role="status">{{ discoveryMessage }}</p>
    <div>
      <button :disabled="busy || discovering" @click="load">{{
        busy ? '读取中…' : connected ? '刷新相册' : '连接并读取'
      }}</button>
      <button @click="disconnect">断开连接</button>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="meow-filters">
      <label
        >账号
        <select v-model="account" @change="changeAccount"
          ><option v-if="!accounts.length" value="" disabled>暂无账号</option
          ><option v-for="uid in accounts" :key="uid" :value="uid"
            >{{ accountLabel?.(uid) || uid }}（{{
              photos.filter((x) => x.accountUid === uid).length
            }}）</option
          ></select
        ></label
      >
    </div>
    <button
      v-if="connected"
      :disabled="busy || !filtered.some((p) => !p.missing && !p.corrupted)"
      @click="openAlbum"
      >在正式相册中打开</button
    >
    <p v-if="connected"
      >按需读取照片，进入后可管理收藏、备注和喵星图回收站；缺失和异常照片不进入展示。</p
    >
    <p>当前筛选 {{ filtered.length }} 张；范围为高画质相册，进入相册后保留当前连接。</p>
    <div v-if="selected" class="meow-preview"
      ><p>{{ selected.fileName }}</p
      ><img v-if="original" :src="original" :alt="selected.fileName" /><p v-else-if="!error"
        >正在读取原图…</p
      ><a v-if="original" :href="original" :download="selected.fileName">下载原图</a></div
    >
    <p v-if="connected && !busy && !error && filtered.length === 0">当前账号和相册下没有照片。</p>
    <ul
      ><li v-for="photo in filtered.slice(0, limit)" :key="photo.id"
        ><button :disabled="photo.missing || photo.corrupted" @click="preview(photo)"
          >{{ photo.fileName }} · {{ (photo.fileSize / 1048576).toFixed(2) }} MB
          {{ photo.missing ? '（缺失）' : photo.corrupted ? '（异常）' : '' }}</button
        ><button :disabled="busy" @click="trashPhoto(photo)">移入喵星图回收站</button></li
      ></ul
    >
    <button v-if="filtered.length > limit" @click="limit += 100">显示更多</button>
  </dialog>
</template>
<style scoped>
.meow-dialog {
  position: fixed;
  inset: 4vh 4vw;
  z-index: 10000;
  margin: auto;
  width: min(1000px, 92vw);
  max-height: 92vh;
  overflow: auto;
  padding: 24px;
  border: 1px solid var(--border-color, #ddd);
  border-radius: 20px;
  background: var(--bg-color, #fff);
  color: var(--text-color, #333);
  box-shadow: 0 10px 70px #0005;
}
header,
.meow-filters {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
label {
  display: block;
  margin: 12px 0;
}
input,
select,
button {
  font: inherit;
  padding: 8px;
  max-width: 100%;
}
input {
  width: 340px;
}
li {
  margin: 6px 0;
  overflow-wrap: anywhere;
}
.meow-preview img {
  display: block;
  max-width: 100%;
  max-height: 55vh;
  object-fit: contain;
}
[role='alert'] {
  color: #a52230;
}
</style>
