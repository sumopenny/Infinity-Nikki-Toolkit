import { computed, onBeforeUnmount, ref, watch, type Ref } from 'vue'
import type { Language } from '../i18n'
import type { MeowSession } from '../utils/meowStarSession'
import { scanMeowSession } from '../utils/meowStarScan'
import { formatFileSize } from '../utils/file-system/photoUrl'
import type { ConfirmableStatus, ActiveOperation } from './useOperationNotice'
import type { useConfirmDialog } from './useConfirmDialog'

export function useMeowCleanup(options: {
  session: Ref<MeowSession | null>
  language: Ref<Language>
  activeOperation: Ref<ActiveOperation | null>
  blocked: () => boolean
  confirm: ReturnType<typeof useConfirmDialog>['openConfirmDialog']
  notice: (notice: ConfirmableStatus) => void
  refresh: () => Promise<void>
}) {
  const visible = ref(false),
    selected = ref('')
  const phase = ref<'idle' | 'loading' | 'cleaning'>('idle')
  const busy = computed(() => phase.value !== 'idle')
  const targets = ref<{ id: string; root: string; uid: string }[]>([])
  let controller: AbortController | undefined
  const text = computed(() =>
    options.language.value === 'zh'
      ? {
          hint: '仅清理喵星图相册模式下已入库的低画质图片和截图，其他清理项目暂不支持。',
          select: '选择游戏目录',
          empty: '没有找到可清理的文件。',
          title: '清理低画质图片和截图',
          confirm: '确认清理',
          cancel: '取消',
          unknown: '（部分大小未知）'
        }
      : {
          hint: 'Only indexed low-quality photos and screenshots are cleaned, permanently deleting files without using the system Recycle Bin. Screenshots are shared across accounts in the selected game folder. Other cleanup items are unavailable.',
          select: 'Select game folder',
          empty: 'No files to clean.',
          title: 'Clean low-quality photos and screenshots',
          confirm: 'Clean',
          cancel: 'Cancel',
          unknown: ' (some sizes unknown)'
        }
  )
  function cancel() {
    controller?.abort()
    controller = undefined
    visible.value = false
    targets.value = []
    selected.value = ''
    if (busy.value && options.activeOperation.value === 'cleanup')
      options.activeOperation.value = null
    phase.value = 'idle'
  }
  async function run(task: (session: MeowSession, signal: AbortSignal) => Promise<void>) {
    const session = options.session.value
    if (!session || session.scope.directory || busy.value || options.blocked()) return
    const current = new AbortController()
    controller = current
    const signal = AbortSignal.any([current.signal, AbortSignal.timeout(300000)])
    phase.value = 'loading'
    options.activeOperation.value = 'cleanup'
    try {
      await task(session, signal)
    } catch (error) {
      if (!current.signal.aborted)
        options.notice({
          message: error instanceof Error ? error.message : String(error),
          tone: 'error'
        })
    } finally {
      if (controller === current) {
        controller = undefined
        phase.value = 'idle'
        if (options.activeOperation.value === 'cleanup') options.activeOperation.value = null
      }
    }
  }
  async function open() {
    if (options.blocked() || busy.value || options.session.value?.scope.directory) return
    visible.value = true
    targets.value = []
    selected.value = ''
    await run(async (session, signal) => {
      await scanMeowSession(session, signal)
      const result = await session.operation(
        'cleanup-targets',
        [],
        session.scope.accountUid,
        undefined,
        signal
      )
      signal.throwIfAborted()
      if (
        !Array.isArray(result) ||
        result.some((x) => typeof x.id !== 'string' || typeof x.root !== 'string')
      )
        throw new Error('Invalid cleanup targets')
      targets.value = result
      if (result.length === 1) selected.value = result[0].id
      if (!result.length) options.notice({ message: text.value.empty, tone: 'info' })
    })
  }
  async function clean() {
    const target = targets.value.find((x) => x.id === selected.value)
    if (!target) return
    await run(async (session, signal) => {
      const plan = await session.operation('cleanup-preview', [], target.id, undefined, signal)
      signal.throwIfAborted()
      if (!Number.isSafeInteger(plan.count) || plan.count < 0 || typeof plan.id !== 'string')
        throw new Error('Invalid cleanup preview')
      if (!plan.count) {
        options.notice({ message: text.value.empty, tone: 'info' })
        return
      }
      const size = formatFileSize(plan.bytes) + (plan.sizeKnown ? '' : text.value.unknown)
      const confirmed = await options.confirm({
        title: text.value.title,
        message:
          options.language.value === 'zh'
            ? `游戏目录：...\\X6Game\\ScreenShot 与 NikkiPhotos_LowQuality\n账号：${target.uid}\n共 ${plan.count} 张已入库图片，约 ${size}。\n文件将直接删除，不进入系统回收站，无法通过回收站恢复。`
            : `Game folders: ...\\X6Game\\ScreenShot and NikkiPhotos_LowQuality\nAccount: ${target.uid}\n${plan.count} indexed images, approximately ${size}.\nFiles will be permanently deleted without using the system Recycle Bin and cannot be restored from it.`,
        tone: 'warning',
        confirmLabel: text.value.confirm,
        cancelLabel: text.value.cancel
      })
      signal.throwIfAborted()
      if (!confirmed) return
      phase.value = 'cleaning'
      const result = await session.operation(
        'cleanup-execute-direct',
        [],
        plan.id,
        undefined,
        signal
      )
      signal.throwIfAborted()
      if (
        ['removed', 'missing', 'failed', 'unprocessed'].some(
          (key) => !Number.isSafeInteger(result?.[key]) || result[key] < 0
        )
      )
        throw new Error(
          options.language.value === 'zh'
            ? '清理结果不确定，请在喵星图确认，不要重复提交。'
            : 'Cleanup result is uncertain. Check the client before retrying.'
        )
      const warning = result.error || result.failed || result.unprocessed
      options.notice({
        message:
          (options.language.value === 'zh'
            ? `清理完成：已直接删除 ${result.removed} 张，文件已缺失 ${result.missing} 张，失败 ${result.failed} 张，未确认或未处理 ${result.unprocessed} 张。`
            : `Cleanup: ${result.removed} permanently deleted, ${result.missing} already missing, ${result.failed} failed, ${result.unprocessed} unconfirmed or unprocessed.`) +
          (result.error || ''),
        tone: warning ? 'warning' : 'success'
      })
      // 清理锁释放后再刷新；宿主删除接口已同步更新图库。
      options.activeOperation.value = null
      await options.refresh()
    })
  }
  watch(options.session, cancel, { flush: 'sync' })
  onBeforeUnmount(cancel)
  return {
    visible,
    busy,
    loading: computed(() => phase.value === 'loading'),
    selected,
    targets,
    text,
    open,
    clean,
    close: () => {
      if (!busy.value) cancel()
    }
  }
}
