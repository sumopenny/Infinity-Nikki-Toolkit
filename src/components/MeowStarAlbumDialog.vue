<script setup lang="ts">
import DialogChoiceMenu from './DialogChoiceMenu.vue'
import AlbumEntryHelp from './AlbumEntryHelp.vue'
import { createMeowSession, type MeowSession } from '../utils/meowStarSession'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Cat,
  X,
  Download,
  Puzzle,
  Folder,
  FolderHeart,
  Images,
  Radio,
  Check,
  RefreshCw,
  Unplug,
  FolderOpen
} from 'lucide-vue-next'
import { useBodyScrollLock } from '../utils/bodyScrollLock'
import { useModalFocus } from '../composables/useModalFocus'
import { discoverMeowService, meowEndpoint, type MeowPhoto } from '../utils/meowStarClient'
const props = defineProps<{
  session?: MeowSession | null
  initialMode?: 'game' | 'directory'
  accountLabel?: (uid: string) => string
  loadProfile?: (uid: string) => Promise<unknown>
}>()
const emit = defineEmits<{
  close: []
  openAlbum: [session: MeowSession, rows: MeowPhoto[]]
}>()
const panelRef = ref<HTMLElement | null>(null)
const mode = ref(props.initialMode ?? 'game')
const directory = ref(props.session?.scope.directory)
const directoryNotice = ref('')
const visible = ref(true)
useBodyScrollLock(visible)
useModalFocus(visible, panelRef, () => emit('close'))
const address = ref(props.session?.base ?? 'https://127.0.0.1:27124'),
  connected = ref(false),
  error = ref(''),
  busy = ref(false)
const photos = ref<MeowPhoto[]>([]),
  account = ref(props.session?.scope.accountUid ?? '')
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
let controller = new AbortController()
const accounts = computed(() =>
  [...new Set(photos.value.map((x) => x.accountUid))].filter(Boolean).sort()
)
const accountOptions = computed(() =>
  accounts.value.map((uid) => ({
    value: uid,
    label: props.accountLabel?.(uid) || uid
  }))
)
const accountPhotos = computed(() =>
  photos.value.filter((x) => !!account.value && x.accountUid === account.value)
)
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
}
async function load() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  const signal = controller.signal
  try {
    const base = meowEndpoint(address.value)
    const rows = await createMeowSession(base).list('all', signal)
    if (!signal.aborted) {
      connected.value = true
      photos.value = rows
      accounts.value.forEach((uid) => {
        void props.loadProfile?.(uid)
      })
      if (!accounts.value.includes(account.value)) account.value = accounts.value[0] ?? ''
    }
  } catch (e) {
    if (!signal.aborted) error.value = e instanceof Error ? e.message : String(e)
  } finally {
    if (!signal.aborted) busy.value = false
  }
}
async function openAlbum() {
  if (busy.value || !account.value) return
  busy.value = true
  error.value = ''
  const signal = controller.signal
  try {
    const connection = createMeowSession(address.value, undefined, {
      accountUid: account.value,
      albumKey: ''
    })
    connection.catalogue = [
      ...new Map(
        photos.value.map((p) => [
          JSON.stringify([p.accountUid, p.albumKey]),
          { accountUid: p.accountUid, albumKey: p.albumKey }
        ])
      ).values()
    ]
    if (!signal.aborted) emit('openAlbum', connection, accountPhotos.value)
  } catch (e) {
    if (!signal.aborted) error.value = e instanceof Error ? e.message : String(e)
  } finally {
    if (!signal.aborted) busy.value = false
  }
}
async function chooseDirectory() {
  if (busy.value || !connected.value) return
  busy.value = true
  error.value = ''
  const signal = controller.signal
  try {
    const result = await createMeowSession(address.value).operation(
      'choose-directory',
      [],
      undefined,
      undefined,
      signal
    )
    if (signal.aborted || result.cancelled) return
    if (typeof result.directory?.id !== 'string' || typeof result.directory?.name !== 'string')
      throw new Error('插件返回的目录信息无效')
    directory.value = result.directory
    directoryNotice.value = result.scanStarted
      ? '扫描中的新照片会随刷新显示。'
      : '目录已选择。若照片未入库，请在喵星图客户端完成扫描。'
  } catch (e) {
    if (!signal.aborted) error.value = e instanceof Error ? e.message : String(e)
  } finally {
    if (!signal.aborted) busy.value = false
  }
}
async function openDirectory() {
  if (busy.value || !connected.value || !directory.value) return
  busy.value = true
  error.value = ''
  const signal = controller.signal
  try {
    const session = createMeowSession(address.value, undefined, {
      accountUid: '',
      albumKey: '',
      directory: directory.value
    })
    const rows = await session.list('all', signal)
    if (!signal.aborted) emit('openAlbum', session, rows)
  } catch (e) {
    if (!signal.aborted) error.value = e instanceof Error ? e.message : String(e)
  } finally {
    if (!signal.aborted) busy.value = false
  }
}
onBeforeUnmount(disconnect)
onMounted(() => {
  if (props.session) void load()
})
</script>
<template>
  <div
    class="dialog-overlay meow-overlay"
    role="dialog"
    aria-modal="true"
    aria-labelledby="meow-title"
    @click.self="emit('close')"
  >
    <section ref="panelRef" class="dialog-panel help-about-panel meow-dialog" tabindex="-1">
      <header class="help-about-header">
        <h2 id="meow-title"
          ><span class="help-about-mark"><Cat :size="20" aria-hidden="true" /></span>喵星图相册</h2
        >
        <button type="button" aria-label="关闭" title="关闭" @click="emit('close')"
          ><X :size="19" aria-hidden="true"
        /></button>
      </header>
      <div class="meow-layout">
        <aside class="meow-setup" aria-labelledby="meow-setup-title">
          <h3 id="meow-setup-title">{{ connected ? '安装与使用帮助' : '使用前准备' }}</h3>
          <ol class="meow-steps">
            <li
              ><span class="meow-step-number" aria-hidden="true">1</span
              ><div
                ><h4>安装喵星图</h4><p>在本机安装并打开喵星图，管理和浏览你的暖暖相册。</p
                ><button class="meow-button" disabled title="下载地址暂未配置"
                  ><Download :size="17" aria-hidden="true" />下载喵星图</button
                ></div
              ></li
            >
            <li
              ><span class="meow-step-number" aria-hidden="true">2</span
              ><div
                ><h4>安装暖立方相册插件</h4
                ><p>在喵星图的「设置 → 插件管理」中安装暖立方相册插件。</p
                ><button class="meow-button" disabled title="插件地址暂未配置"
                  ><Puzzle :size="17" aria-hidden="true" />获取插件</button
                ></div
              ></li
            >
            <li>
              <span class="meow-step-number" aria-hidden="true">3</span>
              <div>
                <h4>启动连接服务</h4>
                <p>在暖立方相册插件中启动连接服务，再点击当前窗口右侧的「查找并连接」。</p>
              </div>
            </li>
          </ol>
        </aside>
        <section
          class="meow-workspace"
          :aria-label="!connected ? '连接喵星图' : mode === 'game' ? '游戏高画质相册' : '独立相册'"
          :aria-busy="busy || discovering"
        >
          <div v-if="connected" class="meow-mode-picker" role="group" aria-label="相册来源">
            <button
              class="meow-button"
              :aria-pressed="mode === 'game'"
              :disabled="busy || discovering"
              @click="mode = 'game'"
              >游戏高画质相册</button
            >
            <button
              class="meow-button"
              :aria-pressed="mode === 'directory'"
              :disabled="busy || discovering"
              @click="mode = 'directory'"
              >独立相册</button
            >
          </div>
          <h3 v-if="!connected">连接喵星图</h3>
          <div v-if="connected && mode === 'directory'">
            <div class="meow-summary">
              <p class="meow-status" role="status"><Check :size="22" aria-hidden="true" />已连接</p>
              <p class="meow-count"><FolderOpen :size="25" aria-hidden="true" />独立相册</p>
            </div>
            <div class="meow-directory-field">
              <span id="meow-folder-label">文件夹</span>
              <div class="meow-directory-value" aria-labelledby="meow-folder-label">
                <FolderOpen :size="18" aria-hidden="true" />
                <strong>{{ directory?.name || '尚未选择文件夹' }}</strong>
              </div>
              <p
                v-if="busy || directoryNotice || directory"
                class="meow-directory-hint"
                role="status"
                >{{
                  busy
                    ? '正在处理，请在喵星图窗口完成操作…'
                    : directoryNotice || (directory ? '扫描中的新照片会随刷新显示。' : '')
                }}</p
              >
            </div>
            <div class="meow-actions">
              <button
                class="meow-button"
                :class="{ 'meow-primary': !!directory }"
                :disabled="busy || !directory"
                @click="openDirectory"
                ><FolderOpen :size="18" aria-hidden="true" />打开相册</button
              >
              <button
                class="meow-button"
                :class="{ 'meow-primary': !directory }"
                :disabled="busy"
                @click="chooseDirectory"
                ><RefreshCw :size="18" aria-hidden="true" />{{
                  directory ? '更换文件夹' : '选择文件夹'
                }}</button
              >
              <button class="meow-button" @click="disconnect"
                ><Unplug :size="18" aria-hidden="true" />断开连接</button
              >
            </div>
            <p v-if="error" class="meow-error" role="alert">{{ error }}</p>
          </div>
          <template v-else>
            <div v-if="!connected" class="meow-waiting">
              <Images class="meow-album-icon" :size="76" :stroke-width="1.25" aria-hidden="true" />
              <h4>{{ discovering ? '正在查找连接服务…' : busy ? '正在读取相册…' : '等待连接' }}</h4>
              <p>完成左侧准备后，查找并连接本机服务。</p>
              <button
                class="meow-button meow-primary meow-connect"
                :disabled="busy || discovering"
                @click="discover"
                ><Radio :size="19" aria-hidden="true" />{{
                  discovering ? '正在查找…' : '查找并连接'
                }}</button
              >
              <button v-if="busy || discovering" class="meow-button" @click="disconnect"
                >断开连接</button
              >
            </div>
            <template v-else>
              <div class="meow-summary">
                <p class="meow-status" role="status"
                  ><Check :size="22" aria-hidden="true" />已连接</p
                >
                <p class="meow-count"
                  ><Images :size="25" aria-hidden="true" />高画质相册 ·
                  {{ accountPhotos.filter((p) => !p.deleted).length }} 张</p
                >
              </div>
              <div class="meow-account">
                <span>账号</span>
                <DialogChoiceMenu
                  v-model="account"
                  label="切换账号"
                  :trigger-label="accountOptions.length ? undefined : '暂无账号'"
                  :options="accountOptions"
                  :disabled="busy || !accountOptions.length"
                />
              </div>
              <div class="meow-actions">
                <button
                  class="meow-button meow-primary"
                  :disabled="busy || !accountPhotos.length"
                  @click="openAlbum"
                  ><FolderOpen :size="18" aria-hidden="true" />打开相册</button
                >
                <button class="meow-button" :disabled="busy" @click="load"
                  ><RefreshCw :size="18" aria-hidden="true" />{{
                    busy ? '读取中…' : '刷新相册'
                  }}</button
                >
                <button class="meow-button" @click="disconnect"
                  ><Unplug :size="18" aria-hidden="true" />断开连接</button
                >
              </div>
            </template>
            <p v-if="error" class="meow-error" role="alert">{{ error }}</p>
            <AlbumEntryHelp v-if="!connected" class="meow-manual" title="手动输入连接地址">
              <form @submit.prevent="load"
                ><label for="meow-address">连接地址</label
                ><input
                  id="meow-address"
                  v-model="address"
                  :disabled="busy || discovering"
                  spellcheck="false"
                /><button class="meow-button" :disabled="busy || discovering">{{
                  busy ? '读取中…' : '连接并读取'
                }}</button></form
              >
            </AlbumEntryHelp>
            <p v-if="connected && !busy && !error && !accountPhotos.length" class="meow-empty"
              >当前账号和相册下没有照片。</p
            >
          </template>
          <section
            v-if="connected"
            class="meow-source-guide"
            aria-labelledby="meow-source-guide-title"
          >
            <h3 id="meow-source-guide-title">照片放在哪里，就选哪种相册</h3>
            <div class="meow-source-cards">
              <article class="meow-source-card">
                <h4><FolderHeart :size="28" aria-hidden="true" />游戏高画质相册</h4>
                <p>通过喵星图自动读取<code>NikkiPhotos_HighQuality</code>游戏文件夹中的照片。</p>
              </article>
              <article class="meow-source-card">
                <h4><Folder :size="28" aria-hidden="true" />独立相册</h4>
                <p>照片放在桌面或其他游戏目录外的文件夹？<br />请手动选择独立相册。</p>
              </article>
            </div>
          </section>
        </section>
      </div>
    </section>
  </div>
</template>
<style scoped>
.meow-mode-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 24px;
}
.meow-mode-picker [aria-pressed='true'] {
  border-color: var(--pink-deep);
  background: var(--surface-accent-subtle);
}
.meow-overlay {
  z-index: 10000;
}
.meow-dialog {
  width: min(1000px, 100%);
  height: auto;
  max-height: calc(100dvh - 40px);
  color: var(--text);
  background: var(--surface-strong);
  border-radius: var(--radius-lg);
}
.meow-layout {
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  display: grid;
  grid-template-columns: minmax(260px, 0.85fr) minmax(0, 1.5fr);
}
.meow-setup {
  padding: 28px 26px;
  background: var(--surface-accent-subtle);
  border-right: 1px solid var(--line-soft);
}
.meow-layout h3 {
  font-size: 21px;
  color: var(--heading);
}
.meow-steps {
  list-style: none;
  padding: 0;
  margin: 26px 0;
  display: grid;
  gap: 28px;
}
.meow-steps li {
  display: flex;
  gap: 14px;
  position: relative;
}
.meow-step-number {
  box-sizing: border-box;
  flex: 0 0 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: var(--surface-strong);
  color: var(--heading);
  font-weight: 700;
}
.meow-steps li:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 14px;
  top: 38px;
  bottom: -20px;
  width: 1px;
  background: var(--line);
}
.meow-steps h4 {
  margin: 2px 0 8px;
  font-size: 16px;
  color: var(--heading);
}
.meow-steps p {
  font-size: 14px;
  line-height: 1.75;
  margin-bottom: 14px;
}
.meow-button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 9px 15px;
  border: 1px solid var(--surface-accent-border);
  border-radius: var(--radius-md);
  background: var(--surface-strong);
  color: var(--text);
  font: inherit;
  font-size: 14px;
  cursor: pointer;
  transition:
    background var(--motion-fast),
    border-color var(--motion-fast);
}
.meow-button:hover:not(:disabled) {
  background: var(--interactive-hover-bg);
  border-color: var(--interactive-hover-border);
}
.meow-primary {
  background: var(--primary-button-bg);
  border-color: var(--primary-button-bg);
  color: var(--primary-text);
  font-weight: 600;
}
.meow-primary:hover:not(:disabled) {
  background: var(--primary-button-bg-hover);
  border-color: var(--primary-button-bg-hover);
}
.meow-button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.meow-connection-note svg,
.meow-button svg {
  flex-shrink: 0;
}
.meow-workspace {
  padding: 28px 30px;
  min-width: 0;
}
.meow-source-guide {
  margin-top: 26px;
  padding-top: 20px;
  border-top: 1px solid var(--line-soft);
}
.meow-source-guide h3 {
  margin: 0 0 16px;
  font-size: 18px;
  line-height: 1.5;
}
.meow-source-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.meow-source-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--surface-accent-border);
  border-radius: var(--radius-md);
  background: var(--surface-accent-subtle);
}
.meow-source-card h4 {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  color: var(--heading);
  font-size: 15px;
  line-height: 1.5;
}
.meow-source-card h4 svg {
  flex-shrink: 0;
  color: var(--pink-deep);
}
.meow-source-card p {
  margin: 0;
  font-size: 13px;
  line-height: 1.75;
}
.meow-source-card p code {
  white-space: normal;
  word-break: break-all;
}
.meow-waiting {
  display: flex;
  align-items: center;
  text-align: center;
  flex-direction: column;
  padding: 30px 0 24px;
  gap: 16px;
}
.meow-album-icon {
  color: var(--pink-deep);
  margin-bottom: 4px;
}
.meow-waiting h4 {
  margin: 0;
  color: var(--heading);
  font-size: 21px;
}
.meow-waiting p {
  font-size: 14px;
  line-height: 1.7;
}
.meow-connect {
  min-width: 220px;
  min-height: 44px;
  margin-top: 6px;
}
.meow-manual {
  margin-top: 16px;
  font-size: 14px;
}
.meow-manual form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  margin: 0 16px 16px;
}
.meow-manual form label {
  grid-column: 1 / -1;
}
.meow-manual form .meow-button {
  white-space: nowrap;
}
input {
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  font: inherit;
  font-size: 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--surface-strong);
  color: var(--text);
}
.meow-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  margin: 28px 0;
}
.meow-status {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 22px;
  font-weight: 600;
  margin: 0 !important;
}
.meow-status svg {
  color: var(--notice-success);
}
.meow-account {
  display: flex;
  align-items: center;
  gap: 18px;
  font-size: 14px;
}
.meow-directory-field {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 8px 18px;
  font-size: 14px;
}
.meow-directory-value {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 36px;
  padding: 8px 12px;
  box-sizing: border-box;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface-strong);
}
.meow-directory-value svg {
  flex-shrink: 0;
}
.meow-directory-value strong {
  overflow-wrap: anywhere;
}
.meow-directory-hint {
  grid-column: 2;
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
}
.meow-account :deep(.cleanup-account-select-wrap) {
  flex: 1;
  min-width: 0;
}
.meow-account :deep(.cleanup-account-select) {
  min-height: 34px;
  padding: 6px 10px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 700;
}
.meow-count {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 !important;
}
.meow-count svg {
  color: var(--pink-deep);
}
.meow-actions {
  margin-top: 24px;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.meow-connection-note {
  display: flex;
  gap: 9px;
  border-top: 1px solid var(--line-soft);
  margin-top: 26px !important;
  padding: 18px 0;
  font-size: 13px;
  line-height: 1.7;
}
.meow-error {
  color: var(--notice-error);
  background: var(--surface-accent-subtle);
  border: 1px solid var(--notice-error);
  padding: 12px;
  border-radius: var(--radius-sm);
  margin: 16px 0 !important;
  overflow-wrap: anywhere;
  font-size: 14px;
  line-height: 1.7;
}
.meow-empty {
  padding: 14px 0;
  font-size: 14px;
}
.meow-dialog :is(button, input, summary, a):focus-visible {
  outline: 2px solid var(--pink-deep);
  outline-offset: 3px;
}
@media (max-width: 700px) {
  .meow-source-cards {
    grid-template-columns: 1fr;
  }
  .meow-overlay {
    padding: 12px;
  }
  .meow-dialog {
    max-height: calc(100dvh - 24px);
  }
  .meow-layout {
    grid-template-columns: 1fr;
  }
  .meow-setup {
    border-right: 0;
    border-bottom: 1px solid var(--line-soft);
    padding: 22px;
  }
  .meow-workspace {
    padding: 22px;
  }
  .meow-steps {
    gap: 20px;
    margin: 20px 0;
  }
  .meow-waiting {
    padding-top: 24px;
  }
  .meow-layout h3 {
    font-size: 19px;
  }
}
</style>
