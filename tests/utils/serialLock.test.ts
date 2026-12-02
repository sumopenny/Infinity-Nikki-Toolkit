import { expect, it, vi } from 'vitest'
import { createSerialLock } from '../../src/utils/serialLock'

it('waits for failures to settle, recovers the queue and keeps lock domains independent', async () => {
  const first = createSerialLock('first')
  const second = createSerialLock('second')
  let fail!: (error: Error) => void
  const blocked = first(
    () =>
      new Promise((_, reject) => {
        fail = reject
      })
  ).catch(() => 'failed')
  const next = vi.fn(async () => 'next')
  const queued = first(next)
  expect(await second(async () => 'independent')).toBe('independent')
  expect(next).not.toHaveBeenCalled()
  fail(new Error('failure'))
  expect(await blocked).toBe('failed')
  expect(await queued).toBe('next')
})
