// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { defineComponent, ref, shallowRef } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMeowCleanup } from '../../src/composables/useMeowCleanup'
import type { MeowSession } from '../../src/utils/meowStarSession'
import type { ActiveOperation } from '../../src/composables/useOperationNotice'

let wrapper: ReturnType<typeof mount>
beforeEach(() => {
  vi.stubGlobal(
    'AbortSignal',
    class extends AbortSignal {
      static any(signals: AbortSignal[]) {
        return signals[0]!
      }
    }
  )
})
afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
})
function setup(multiple = false) {
  let scanned = false
  const operation = vi.fn(async (action: string) => {
    if (action === 'scan-status') return { status: scanned ? 'done' : 'idle' }
    if (action === 'scan') {
      scanned = true
      return { started: true }
    }
    if (action === 'cleanup-targets')
      return [
        { id: 'first', root: 'C:/Game/X6Game', uid: '123' },
        ...(multiple ? [{ id: 'second', root: 'D:/Game/X6Game', uid: '123' }] : [])
      ]
    if (action === 'cleanup-preview') return { id: 'plan', count: 2, bytes: 20, sizeKnown: true }
    if (action === 'cleanup-execute-direct')
      return { removed: 2, missing: 0, failed: 0, unprocessed: 0 }
    throw new Error('unexpected action')
  })
  const session = shallowRef({
    scope: { accountUid: '123' },
    operation,
    scanStatus: () => operation('scan-status')
  } as unknown as MeowSession | null)
  const activeOperation = ref<ActiveOperation | null>(null)
  const confirm = vi.fn(async () => true),
    notice = vi.fn(),
    refresh = vi.fn(async () => {})
  let cleanup!: ReturnType<typeof useMeowCleanup>
  wrapper = mount(
    defineComponent({
      setup() {
        cleanup = useMeowCleanup({
          session,
          activeOperation,
          language: ref('zh'),
          blocked: () => !!activeOperation.value,
          confirm,
          notice,
          refresh
        })
        return () => null
      }
    })
  )
  return { cleanup, operation, session, confirm, notice, refresh, activeOperation }
}
it('scans first, previews the chosen scope and executes only the confirmed plan', async () => {
  const t = setup()
  await t.cleanup.open()
  expect(t.operation.mock.calls.map((x) => x[0])).toEqual([
    'scan-status',
    'scan',
    'scan-status',
    'cleanup-targets'
  ])
  expect(t.cleanup.selected.value).toBe('first')
  await t.cleanup.clean()
  expect(t.confirm).toHaveBeenCalledWith(
    expect.objectContaining({
      message: expect.stringContaining('文件将直接删除，不进入系统回收站')
    })
  )
  expect(t.operation).toHaveBeenLastCalledWith(
    'cleanup-execute-direct',
    [],
    'plan',
    undefined,
    expect.anything()
  )
  expect(t.notice).toHaveBeenCalledWith(
    expect.objectContaining({
      tone: 'success',
      message: expect.stringContaining('已直接删除 2 张')
    })
  )
  expect(t.refresh).toHaveBeenCalledTimes(1)
  expect(t.activeOperation.value).toBeNull()
})
it('requires an explicit game folder choice for multiple installations', async () => {
  const t = setup(true)
  await t.cleanup.open()
  expect(t.cleanup.selected.value).toBe('')
  await t.cleanup.clean()
  expect(t.confirm).not.toHaveBeenCalled()
  t.cleanup.selected.value = 'second'
  t.confirm.mockResolvedValue(false)
  await t.cleanup.clean()
  expect(t.operation).toHaveBeenLastCalledWith(
    'cleanup-preview',
    [],
    'second',
    undefined,
    expect.anything()
  )
  expect(t.operation.mock.calls.some((x) => x[0] === 'cleanup-execute-direct')).toBe(false)
})
it('does not duplicate a pending execution and reports partial failure without retry', async () => {
  const t = setup()
  await t.cleanup.open()
  let finish!: (result: any) => void
  const original = t.operation.getMockImplementation()!
  t.operation.mockImplementation((action) =>
    action === 'cleanup-execute-direct'
      ? new Promise((resolve) => {
          finish = resolve
        })
      : original(action)
  )
  const pending = t.cleanup.clean()
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'))
  await t.cleanup.clean()
  finish({ removed: 1, missing: 0, failed: 1, unprocessed: 0 })
  await pending
  expect(t.operation.mock.calls.filter((x) => x[0] === 'cleanup-execute-direct')).toHaveLength(1)
  expect(t.notice).toHaveBeenCalledWith(expect.objectContaining({ tone: 'warning' }))
})
it('does not publish stale targets after disconnecting', async () => {
  const t = setup()
  let finish!: (result: any) => void
  t.operation.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const pending = t.cleanup.open()
  await vi.waitFor(() => expect(finish).toBeTypeOf('function'))
  t.session.value = null
  finish({ status: 'done' })
  await pending
  expect(t.cleanup.visible.value).toBe(false)
  expect(t.cleanup.targets.value).toEqual([])
  expect(t.notice).not.toHaveBeenCalled()
})
