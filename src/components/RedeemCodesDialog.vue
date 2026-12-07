<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { Copy, CheckCircle2, X } from 'lucide-vue-next'
import { useModalFocus } from '../composables/useModalFocus'
import { useBodyScrollLock } from '../utils/bodyScrollLock'
import { copyTextToClipboard } from '../utils/clipboard'
const emit = defineEmits<{ close: []; copied: [] }>()
const active = ref(true),
  panel = ref<HTMLElement | null>(null)
const close = () => {
  active.value = false
}
useModalFocus(active, panel, close)
useBodyScrollLock(active)
type Code = { id: string; code: string; rewardsText: string; expiresAt: string | null }
const codes = ref<Code[]>([]),
  filter = ref('全部'),
  loading = ref(false),
  message = ref(''),
  stale = ref(false),
  updated = ref(''),
  now = ref(Date.now())
const claimed = ref<string[]>([])
try {
  const value = JSON.parse(localStorage.getItem('nikki-claimed-codes') || '[]')
  if (Array.isArray(value)) claimed.value = value.filter((x) => typeof x === 'string')
} catch {}
const visible = computed(() =>
  codes.value.filter(
    (x) =>
      (!x.expiresAt || Date.parse(x.expiresAt) > now.value) &&
      (filter.value === '全部' || claimed.value.includes(x.id) === (filter.value === '已兑换'))
  )
)
const controller = new AbortController()
async function load() {
  if (loading.value) return
  loading.value = true
  message.value = ''
  try {
    const r = await fetch('/api/redeem-codes', { signal: controller.signal })
    if (!r.ok) throw Error()
    const data = await r.json()
    if (!Array.isArray(data.codes)) throw Error()
    codes.value = data.codes
    stale.value = data.stale
    updated.value = data.dataUpdatedAt
  } catch {
    if (!controller.signal.aborted) message.value = '暂时无法获取兑换码，请重试。'
  } finally {
    loading.value = false
  }
}
function mark(id: string, done: boolean) {
  claimed.value = done
    ? [...new Set([...claimed.value, id])]
    : claimed.value.filter((x) => x !== id)
  try {
    localStorage.setItem('nikki-claimed-codes', JSON.stringify(claimed.value))
  } catch {
    message.value = '标记仅在本次窗口有效，浏览器未能保存。'
  }
}
async function copy(item: Code) {
  if (await copyTextToClipboard(item.code)) {
    mark(item.id, true)
    emit('copied')
  } else message.value = '复制失败，请长按或选中兑换码手动复制。'
}
const date = (value: string) =>
  new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(new Date(value))
let timer: ReturnType<typeof setInterval>
onMounted(() => {
  void load()
  timer = setInterval(() => (now.value = Date.now()), 30000)
})
onBeforeUnmount(() => {
  controller.abort()
  clearInterval(timer)
})
</script>
<template>
  <Teleport to="body"
    ><Transition name="confirm-dialog" appear @after-leave="emit('close')"
      ><div
        v-if="active"
        class="dialog-overlay codes-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="codes-title"
        @click.self="close"
        ><section ref="panel" class="dialog-panel codes-panel" tabindex="-1">
          <header class="codes-header"
            ><h2 id="codes-title">兑换码</h2
            ><button aria-label="关闭" @click="close"><X :size="19" aria-hidden="true" /></button
          ></header>
          <div class="codes-body">
            <div class="codes-toolbar"
              ><div class="codes-filters"
                ><button
                  v-for="label in ['全部', '未兑换', '已兑换']"
                  :key="label"
                  :aria-pressed="filter === label"
                  :class="{ selected: filter === label }"
                  @click="filter = label"
                  >{{ label }}</button
                ></div
              ><span v-if="updated" class="codes-updated"
                >数据更新：{{ date(updated) }}（北京时间）</span
              ></div
            >
            <p v-if="message" role="status"
              >{{ message }} <button :disabled="loading" @click="load">重试</button></p
            ><p v-if="stale" role="status">更新暂不可用，正在展示上次保存的数据。</p>
            <div class="codes-list" :aria-busy="loading"
              ><p v-if="loading && !codes.length">正在获取兑换码…</p
              ><p v-else-if="!visible.length && !message">{{
                filter === '全部' ? '暂无未过期的兑换码。' : '暂无符合条件的兑换码。'
              }}</p>
              <article
                v-for="item in visible"
                :key="item.id"
                class="code-ticket"
                :class="{ claimed: claimed.includes(item.id) }"
                ><div class="ticket-content"
                  ><h3>{{ item.code }}</h3
                  ><p>{{ item.rewardsText.replaceAll('*', ' ×').replaceAll('+', ' · ') }}</p
                  ><p class="expiry"
                    >{{ item.expiresAt ? date(item.expiresAt) + ' 到期' : '有效期未知'
                    }}<span
                      v-if="item.expiresAt && Date.parse(item.expiresAt) - now < 86400000"
                      class="expiring"
                      >即将到期</span
                    ></p
                  ></div
                ><div class="ticket-actions"
                  ><template v-if="claimed.includes(item.id)"
                    ><CheckCircle2 :size="25" /><strong>已兑换</strong
                    ><button @click="copy(item)">再复制</button
                    ><button @click="mark(item.id, false)">撤销</button></template
                  ><button
                    v-else
                    class="copy-code"
                    :aria-label="'复制 ' + item.code"
                    @click="copy(item)"
                    ><Copy :size="25" /><span>复制</span></button
                  ></div
                ></article
              >
            </div>
          </div>
        </section></div
      ></Transition
    ></Teleport
  >
</template>
<style scoped>
.codes-overlay {
  z-index: 160;
  overflow: hidden;
}
.codes-panel {
  width: min(1120px, 100%);
  height: min(820px, calc(100dvh - 48px));
  max-height: calc(100dvh - 48px);
  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
}
.codes-header {
  flex: 0 0 auto;
}
.codes-body {
  display: flex;
  min-height: 0;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 15px;
  padding: 15px 32px 30px;
  overflow-y: auto;
  color: var(--text);
  line-height: 1.7;
}
.codes-body button {
  font: inherit;
  cursor: pointer;
  border: 0;
  background: transparent;
  color: inherit;
}
.codes-panel button:focus-visible {
  outline: 2px solid #b87878;
  outline-offset: 3px;
}
.codes-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: #887d76;
}
.codes-updated {
  font-size: 12px;
}
.codes-filters {
  display: flex;
  gap: 12px;
}
.codes-filters button {
  background: var(--surface-strong);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 6px 18px;
  font-size: 14px;
  line-height: 22px;
  font-weight: 500;
  color: var(--text);
  transition:
    background 0.18s ease,
    border-color 0.18s ease;
}
.codes-filters button:hover {
  background: var(--interactive-hover-bg);
  border-color: var(--interactive-hover-border);
}
.codes-filters .selected {
  background: var(--soft-accent);
  border-color: var(--capsule-style-text);
  color: var(--capsule-style-text);
  font-weight: 600;
}
@media (prefers-reduced-motion: reduce) {
  .codes-filters button {
    transition: none;
  }
}
.codes-list {
  min-height: 100px;
  flex-shrink: 0;
  align-items: start;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  padding: 2px;
}
.code-ticket {
  display: flex;
  border: 1px solid #d9c8bb;
  border-radius: 16px;
  background: var(--surface-strong, #fffcfa);
  min-width: 0;
}
.code-ticket.claimed {
  background: #f1f7ed;
}
.ticket-content {
  padding: 20px;
  flex: 1;
  min-width: 0;
}
.ticket-content h3 {
  font-size: 18px;
  margin: 0 0 12px;
  overflow-wrap: anywhere;
  user-select: text;
}
.ticket-content p {
  margin: 6px 0;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.expiry {
  font-size: 13px;
  color: #807970;
}
.expiring {
  display: inline-block;
  margin-left: 8px;
  color: #9a651d;
  font-weight: 600;
}
.ticket-actions {
  position: relative;
  border-left: 2px dashed #ddcfc4;
  width: 94px;
  min-height: 144px;
  box-sizing: border-box;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 4px;
  color: var(--capsule-style-text);
  padding: 16px 4px;
}
.ticket-actions:before,
.ticket-actions:after {
  content: '';
  position: absolute;
  left: -10px;
  width: 16px;
  height: 9px;
  background: var(--surface-strong, #fffaf7);
  border: 1px solid #d9c8bb;
}
.ticket-actions:before {
  top: -1px;
  border-top: 0;
  border-radius: 0 0 12px 12px;
}
.ticket-actions:after {
  bottom: -1px;
  border-bottom: 0;
  border-radius: 12px 12px 0 0;
}
.claimed .ticket-actions {
  color: #48783c;
}
.ticket-actions button {
  font-size: 13px;
  line-height: 20px;
  padding: 0 6px;
}
.ticket-actions strong {
  font-size: 14px;
  line-height: 22px;
  white-space: nowrap;
  margin-bottom: 0;
}
.copy-code {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  font-weight: 600;
}
@media (max-width: 640px) {
  .codes-panel {
    width: 100%;
    height: calc(100dvh - 24px);
    max-height: calc(100dvh - 24px);
    border-radius: 20px;
  }
  .codes-header {
    padding: 17px 18px 12px;
  }
  .codes-header h2 {
    font-size: 20px;
  }
  .codes-body {
    gap: 8px;
    padding: 8px 16px 24px;
  }
  .codes-toolbar {
    flex-wrap: wrap;
    font-size: 13px;
  }
  .codes-filters {
    width: 100%;
    gap: 8px;
  }
  .codes-filters button {
    flex: 1;
    padding: 6px 10px;
  }
  .codes-list {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .ticket-content {
    padding: 15px;
  }
  .ticket-content h3 {
    font-size: 16px;
  }
  .ticket-content p {
    font-size: 14px;
  }
  .ticket-actions {
    width: 76px;
  }
}
</style>
