import { afterEach, expect, it, vi } from 'vitest'
import { readDirectoryStep, readDirectoryEntries } from '../../src/utils/file-system/directoryRead'
afterEach(() => vi.useRealTimers())

it('stops the continuation and ignores a late native read', async () => {
  vi.useFakeTimers()
  let finish!: (value: string) => void
  const save = vi.fn()
  const task = async () => {
    const value = await readDirectoryStep(
      new Promise<string>((resolve) => {
        finish = resolve
      }),
      'directory-compare'
    )
    save(value)
  }
  const failure = expect(task()).rejects.toMatchObject({ stage: 'directory-compare' })
  await vi.advanceTimersByTimeAsync(10000)
  await failure
  finish('late')
  await vi.advanceTimersByTimeAsync(0)
  expect(save).not.toHaveBeenCalled()
})

it('times out a stalled next without waiting for iterator cleanup', async () => {
  vi.useFakeTimers()
  const close = vi.fn(() => new Promise<IteratorResult<[string, FileSystemHandle]>>(() => {}))
  const directory = {
    entries: () => ({ next: () => new Promise(() => {}), return: close })
  } as unknown as FileSystemDirectoryHandle
  const task = async () => {
    for await (const entry of readDirectoryEntries(directory)) void entry
  }
  const failure = expect(task()).rejects.toMatchObject({ stage: 'directory-entries' })
  await vi.advanceTimersByTimeAsync(10000)
  await failure
  expect(close).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
})

it('allows a long scan while each next completes within its deadline', async () => {
  vi.useFakeTimers()
  const directory = {
    async *entries() {
      for (let i = 0; i < 4; i++) {
        await new Promise((resolve) => setTimeout(resolve, 6000))
        yield [String(i), { kind: 'file' }]
      }
    }
  } as unknown as FileSystemDirectoryHandle
  const names: string[] = []
  const task = async () => {
    for await (const [name] of readDirectoryEntries(directory)) names.push(name)
  }
  const result = task()
  await vi.advanceTimersByTimeAsync(24000)
  await result
  expect(names).toEqual(['0', '1', '2', '3'])
  expect(vi.getTimerCount()).toBe(0)
})
