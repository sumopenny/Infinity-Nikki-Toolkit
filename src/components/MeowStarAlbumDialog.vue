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
                ><a
                  class="meow-button"
                  href="https://meow.qianqianlulu.cn/#/download"
                  target="_blank"
                  rel="noopener noreferrer"
                  ><Download :size="17" aria-hidden="true" />下载喵星图</a
                ></div
              ></li
            >
            <li
              ><span class="meow-step-number" aria-hidden="true">2</span
              ><div
                ><h4>安装相册插件</h4><p>在喵星图的「设置 → 插件管理」中安装暖立方相册插件。</p
                ><a
                  class="meow-button"
                  href="https://plugin.qianqianlulu.cn/api/plugins/nikkicube.album-reader/versions/1.0.0/download"
                  target="_blank"
                  rel="noopener noreferrer"
                  ><Puzzle :size="17" aria-hidden="true" />获取插件</a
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
          <template v-if="connected">
            <div class="meow-workspace-heading">
              <h3>选择要打开的相册</h3>
              <p class="meow-status" role="status"><Check :size="17" aria-hidden="true" />已连接</p>
            </div>
            <div class="meow-source-cards" role="group" aria-label="相册来源">
              <button
                type="button"
                class="meow-source-card"
                aria-label="游戏高画质相册"
                :aria-pressed="mode === 'game'"
                :disabled="busy || discovering"
                @click="mode = 'game'"
              >
                <span class="meow-source-top">
                  <FolderHeart :size="32" aria-hidden="true" />
                  <span class="meow-source-check" aria-hidden="true"
                    ><Check v-if="mode === 'game'" :size="16"
                  /></span>
                </span>
                <span class="meow-source-title">游戏高画质相册</span>
                <span class="meow-source-description"
                  >通过喵星图自动读取<code>NikkiPhotos_HighQuality</code>游戏文件夹中的照片。</span
                >
                <span class="meow-count"
                  ><Images :size="18" aria-hidden="true" />{{
                    accountPhotos.filter((p) => !p.deleted).length
                  }}
                  张照片</span
                >
              </button>
              <button
                type="button"
                class="meow-source-card"
                aria-label="独立相册"
                :aria-pressed="mode === 'directory'"
                :disabled="busy || discovering"
                @click="mode = 'directory'"
              >
                <span class="meow-source-top">
                  <Folder :size="32" aria-hidden="true" />
                  <span class="meow-source-check" aria-hidden="true"
                    ><Check v-if="mode === 'directory'" :size="16"
                  /></span>
                </span>
                <span class="meow-source-title">独立相册</span>
                <span class="meow-source-description"
                  >照片放在桌面或其他游戏目录外的文件夹？<br />请手动选择独立相册。</span
                >
              </button>
            </div>
            <div v-if="mode === 'game'" class="meow-account">
              <span>账号</span>
              <DialogChoiceMenu
                v-model="account"
                label="切换账号"
                :trigger-label="accountOptions.length ? undefined : '暂无账号'"
                :options="accountOptions"
                :disabled="busy || !accountOptions.length"
              />
            </div>

            <div v-else class="meow-directory-field">
              <span id="meow-folder-label">文件夹</span>
              <div class="meow-directory-value" aria-labelledby="meow-folder-label">
                <FolderOpen :size="18" aria-hidden="true" />
                <strong>{{ directory?.name || '尚未选择文件夹' }}</strong>
              </div>
            </div>
            <p
              v-if="mode === 'directory' && (busy || directoryNotice || directory)"
              class="meow-directory-hint"
              role="status"
              >{{
                busy
                  ? '正在处理，请在喵星图窗口完成操作…'
                  : directoryNotice || (directory ? '扫描中的新照片会随刷新显示。' : '')
              }}</p
            >

            <div class="meow-footer">
              <div class="meow-selection">
                <p class="meow-current"
                  >当前选择：{{ mode === 'game' ? '游戏高画质相册' : '独立相册' }}</p
                >
              </div>
              <div class="meow-actions">
                <button v-if="mode === 'game'" class="meow-button" :disabled="busy" @click="load"
                  ><RefreshCw :size="18" aria-hidden="true" />{{
                    busy ? '读取中…' : '刷新相册'
                  }}</button
                >
                <button
                  v-else
                  class="meow-button"
                  :class="{ 'meow-primary': !directory }"
                  :disabled="busy"
                  @click="chooseDirectory"
                  ><Folder :size="18" aria-hidden="true" />{{
                    directory ? '更换文件夹' : '选择文件夹'
                  }}</button
                >
                <button class="meow-button" @click="disconnect"
                  ><Unplug :size="18" aria-hidden="true" />断开连接</button
                >
              </div>
              <button
                class="meow-button meow-open"
                :class="{ 'meow-primary': mode === 'game' || !!directory }"
                :disabled="busy || (mode === 'game' ? !accountPhotos.length : !directory)"
                @click="mode === 'game' ? openAlbum() : openDirectory()"
                ><FolderOpen :size="21" aria-hidden="true" />打开相册</button
              >
            </div>
            <p v-if="mode === 'game' && !busy && !error && !accountPhotos.length" class="meow-empty"
              >当前账号和相册下没有照片。</p
            >
          </template>
          <template v-else>
            <h3>连接喵星图</h3>
            <div class="meow-waiting">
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
          </template>
          <p v-if="error" class="meow-error" role="alert">{{ error }}</p>
        </section>
      </div>
    </section>
  </div>
</template>
<style scoped>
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
  grid-template-columns: minmax(260px, 0.55fr) minmax(0, 1.45fr);
}
.meow-setup {
  display: flex;
  flex-direction: column;
  padding: 26px 22px;
  background: var(--surface-accent-subtle);
  border-right: 1px solid var(--line-soft);
}
.meow-layout h3 {
  font-size: 19px;
  color: var(--heading);
}
.meow-steps {
  flex: 1;
  grid-template-rows: repeat(3, 1fr);
  list-style: none;
  padding: 0;
  margin: 26px 0 12px;
  display: grid;
  gap: 20px;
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
  text-decoration: none;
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
  padding: 26px 28px 28px;
  min-width: 0;
}
.meow-workspace-heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  margin-bottom: 26px;
}
.meow-workspace-heading h3 {
  margin: 0;
  font-size: 21px;
}
.meow-source-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin: 0;
}
.meow-source-card {
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  min-height: 190px;
  padding: 18px;
  border: 2px solid var(--line-soft);
  border-radius: var(--radius-md);
  background: var(--surface-strong);
  transition:
    border-color var(--motion-fast),
    background var(--motion-fast);
}
.meow-source-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  color: var(--pink-deep);
  margin-bottom: 6px;
}
.meow-source-check {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 2px solid var(--surface-accent-border);
  border-radius: 50%;
  box-sizing: border-box;
}
.meow-source-card[aria-pressed='true'] .meow-source-check {
  background: var(--pink-deep);
  border-color: var(--pink-deep);
  color: var(--surface-strong);
}
.meow-source-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  color: var(--heading);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.5;
}
.meow-source-title svg {
  flex-shrink: 0;
  color: var(--pink-deep);
}
.meow-source-description {
  margin: 0;
  font-size: 13px;
  line-height: 1.75;
}
.meow-source-description code {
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
  border-radius: var(--radius-md);
  background: var(--surface-strong);
  color: var(--text);
}
.meow-status {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 9px;
  border-radius: var(--radius-sm);
  background: color-mix(in srgb, var(--notice-success) 12%, var(--surface-strong));
  color: var(--notice-success);
  font-size: 13px;
  font-weight: 600;
  margin: 0 !important;
}
.meow-status svg {
  color: var(--notice-success);
}
.meow-account,
.meow-directory-field {
  margin-top: 24px;
  display: grid;
  grid-template-columns: 3em minmax(0, 1fr);
  align-items: center;
  gap: 14px;
  font-size: 14px;
}
.meow-directory-value {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 36px;
  padding: 7px 12px;
  font-size: 13px;
  line-height: 20px;
  box-sizing: border-box;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--surface-strong);
}
.meow-directory-value svg {
  flex-shrink: 0;
}
.meow-directory-value strong {
  overflow-wrap: anywhere;
}
.meow-directory-hint {
  margin: 12px 0 0;
  font-size: 13px;
  line-height: 1.7;
}
.meow-account :deep(.cleanup-account-select-wrap) {
  flex: 1;
  min-width: 0;
}
.meow-account :deep(.cleanup-account-select) {
  min-height: 36px;
  line-height: 20px;
  padding: 7px 12px;
  border-radius: var(--radius-md);
  font-size: 13px;
  font-weight: 700;
}
.meow-count {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}
.meow-count svg {
  color: var(--text);
}
.meow-source-card[aria-pressed='true'] {
  border-color: var(--pink-deep);
  background: var(--surface-accent-subtle);
}
.meow-source-card:hover:not(:disabled) {
  border-color: var(--pink-deep);
}
.meow-source-card:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.meow-footer {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: 'selection open' 'actions open';
  gap: 18px 16px;
  align-items: end;
  margin-top: 28px;
  padding-top: 18px;
  border-top: 1px solid var(--line-soft);
}
.meow-selection {
  grid-area: selection;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 16px;
}
.meow-current {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.meow-count {
  font-size: 13px;
}
.meow-open {
  grid-area: open;
  align-self: end;
  min-width: 190px;
  min-height: 44px;
  font-size: 16px;
  gap: 8px;
}
.meow-actions {
  grid-area: actions;
  align-items: center;
  display: flex;
  gap: 12px;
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
</style>
