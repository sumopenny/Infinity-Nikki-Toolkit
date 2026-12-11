// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { loadCustomization } from '../../src/utils/outfit/customizationWasmClient'

it('finishes a slow first download without a retry', async () => {
  const bytes = readFileSync('src/assets/customization-parser.wasm')
  vi.useFakeTimers()
  const fetcher = vi.fn(async () => ({
    ok: true,
    arrayBuffer: async () => {
      await new Promise(resolve => setTimeout(resolve, 20_000))
      return bytes
    }
  }))
  vi.stubGlobal('fetch', fetcher)
  try {
    const input = JSON.stringify({ wearingClothes: [42], attachmentData: {} })
    const firstLoad = expect(loadCustomization(input, 42)).resolves.toBeUndefined()
    await vi.advanceTimersByTimeAsync(20_000)
    await firstLoad
    expect(fetcher).toHaveBeenCalledTimes(1)
  } finally {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})
