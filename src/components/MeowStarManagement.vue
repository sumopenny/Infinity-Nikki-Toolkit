<script setup lang="ts">
import { ref } from 'vue'
import type { MeowSession } from '../utils/meowStarSession'
import type { MeowPhoto } from '../utils/meowStarClient'
const props = defineProps<{ session: MeowSession; disabled: boolean }>()
const emit = defineEmits<{
  replace: []
  reconnect: []
  disconnect: []
  busy: [value: boolean]
}>()
const rows = ref<MeowPhoto[]>([]),
  expanded = ref(false),
  error = ref(''),
  info = ref(''),
  busy = ref(false)
const selected = ref<number[]>([]),
  rename = ref('')
async function reload() {
  rows.value = await props.session.list()
  selected.value = []
}
async function run(task: () => Promise<void>) {
  if (busy.value || props.disabled) return
  busy.value = true
  emit('busy', true)
  error.value = ''
  info.value = ''
  try {
    await task()
  } catch (e) {
    error.value = `${e instanceof Error ? e.message : String(e)}。请刷新确认，不要重复提交。`
  } finally {
    busy.value = false
    emit('busy', false)
  }
}
async function showPhotos() {
  emit('replace')
}
function toggleManagement() {
  expanded.value = !expanded.value
  if (expanded.value) void run(reload)
}
async function act(action: string) {
  const ids = [...selected.value]
  if (!ids.length) return
  if (
    action === 'move' &&
    !window.confirm('移动后照片可能离开游戏相册目录。继续后请在喵星图窗口选择目标文件夹。')
  )
    return
  await run(async () => {
    if (ids.length > 100) throw new Error('复制或移动每次最多选择 100 张，以便只选择一次目标目录')
    if (action === 'rename' && (ids.length !== 1 || !rename.value.trim()))
      throw new Error('请选择一张照片并填写新文件名')
    const result = await props.session.operation(
      action,
      ids,
      action === 'rename' ? rename.value : undefined
    )
    await reload()
    await showPhotos()
    if (result.cancelled) info.value = '已取消'
    else if (result.failedCount || result.failed?.length || result.aborted)
      error.value = '部分操作失败，列表已刷新，请在喵星图检查详情。'
    else info.value = '操作完成，列表已刷新'
  })
}
</script>
<template>
  <section class="meow-management">
    <strong>喵星图相册</strong>
    <button :disabled="busy || disabled" @click="emit('reconnect')">重新连接／选择相册</button>
    <button :disabled="busy || disabled" @click="emit('disconnect')">断开连接</button>
    <button :disabled="busy || disabled" @click="run(showPhotos)">刷新照片</button>
    <button
      :disabled="busy || disabled"
      @click="
        run(async () => {
          const result = await session.operation('scan')
          info = result.started ? '扫描已请求，完成后刷新照片' : '扫描未启动，请检查客户端'
        })
      "
      >请求扫描</button
    >
    <button
      :disabled="busy || disabled"
      @click="
        run(async () => {
          const result = await session.operation('scan-status')
          info = `扫描状态：${result.status}，已扫描 ${result.scanned ?? 0} 项`
        })
      "
      >扫描状态</button
    >
    <button @click="toggleManagement">{{ expanded ? '收起管理' : '文件管理' }}</button>
    <p
      >删除使用喵星图软删除，原文件留在游戏目录。收藏和备注保存在喵星图。复制／移动的目标文件夹在客户端选择。</p
    >
    <p v-if="busy">正在处理，请勿重复提交…</p><p v-if="error" role="alert">{{ error }}</p
    ><p v-if="info" role="status">{{ info }}</p>
    <div v-if="expanded">
      <template
        ><input v-model="rename" placeholder="新文件名（含扩展名）" :disabled="busy" /><button
          :disabled="busy || disabled || selected.length !== 1"
          @click="act('rename')"
          >改名</button
        ><button :disabled="busy || disabled || !selected.length" @click="act('copy')"
          >复制到…</button
        ><button :disabled="busy || disabled || !selected.length" @click="act('move')"
          >移动到…</button
        ></template
      >
      <ul
        ><li v-for="photo in rows" :key="photo.id"
          ><label
            ><input v-model="selected" :value="photo.id" type="checkbox" :disabled="busy" />{{
              photo.fileName
            }}
            · {{ photo.accountUid }} {{ photo.missing ? '（缺失）' : '' }}</label
          ></li
        ></ul
      >
      <p v-if="!rows.length">没有记录</p>
    </div>
  </section>
</template>
<style scoped>
.meow-management {
  margin: 16px 0;
  padding: 16px;
  border: 1px solid var(--border-color, #ddd);
  border-radius: 16px;
}
button,
input,
select {
  margin: 4px;
  padding: 6px;
  font: inherit;
}
ul {
  max-height: 320px;
  overflow: auto;
}
[role='alert'] {
  color: #a52230;
}
</style>
