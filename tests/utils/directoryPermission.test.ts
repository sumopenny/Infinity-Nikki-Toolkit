import { afterEach, expect, it, vi } from 'vitest'
import { ensureReadWritePermission } from '../../src/utils/file-system/directoryPermission'

afterEach(() => vi.useRealTimers())
function directory(queryPermission: () => Promise<PermissionState>) {
  return {
    queryPermission: vi.fn(queryPermission),
    requestPermission: vi.fn(async () => 'granted' as PermissionState)
  } as unknown as FileSystemDirectoryHandle
}

it.each([false, true])('ends a stalled permission query (request=%s)', async (request) => {
  vi.useFakeTimers()
  const handle = directory(() => new Promise(() => {}))
  const result = expect(ensureReadWritePermission(handle, request)).rejects.toMatchObject({
    name: 'DirectoryPermissionQueryTimeout',
    stage: 'permission-query'
  })
  await vi.advanceTimersByTimeAsync(3000)
  await result
  expect(handle.queryPermission).toHaveBeenCalledOnce()
  expect(handle.requestPermission).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
})

it('keeps granted permissions and clears the timer', async () => {
  vi.useFakeTimers()
  expect(
    await ensureReadWritePermission(
      directory(async () => 'granted'),
      false
    )
  ).toBe(true)
  expect(vi.getTimerCount()).toBe(0)
})

it('does not request access when a timed-out query resolves late', async () => {
  vi.useFakeTimers()
  let finish!: (state: PermissionState) => void
  const handle = directory(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const result = expect(ensureReadWritePermission(handle, true)).rejects.toMatchObject({
    name: 'DirectoryPermissionQueryTimeout'
  })
  await vi.advanceTimersByTimeAsync(3000)
  await result
  finish('prompt')
  await vi.advanceTimersByTimeAsync(0)
  expect(handle.requestPermission).not.toHaveBeenCalled()
})

it('does not time out a user responding to the permission prompt', async () => {
  vi.useFakeTimers()
  let finish!: (state: PermissionState) => void
  const handle = directory(async () => 'prompt')
  vi.mocked(handle.requestPermission!).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const result = ensureReadWritePermission(handle, true)
  await vi.advanceTimersByTimeAsync(30000)
  finish('granted')
  expect(await result).toBe(true)
})

it.each(['prompt', 'denied'] as const)(
  'keeps normal %s state distinct from timeout',
  async (state) => {
    expect(
      await ensureReadWritePermission(
        directory(async () => state),
        false
      )
    ).toBe(false)
  }
)
