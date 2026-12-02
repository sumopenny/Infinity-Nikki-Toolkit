import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import {
  decodeHomeBuildShareCode,
  parseHomeBuildResponse
} from '../../src/utils/homeBuild/homeBuildWasmClient'

const wasmBytes = readFileSync(resolve(process.cwd(), 'src/assets/home-build-parser.wasm'))

beforeAll(async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(wasmBytes)))
  await decodeHomeBuildShareCode('1UDB66QH')
  vi.unstubAllGlobals()
})

describe('HomeBuild WASM', () => {
  it.each([
    ['1UDB66QH', 49, 'UDB66QH'],
    ['17TLJ1EW', 49, '7TLJ1EW']
  ])('routes %s to server %i and object key %s', async (code, serverId, resourceKey) => {
    const result = await decodeHomeBuildShareCode(code)
    expect(result).toEqual({
      ok: true,
      value: {
        code,
        serverMarker: '1',
        serverId,
        resourceKey,
        requestPath: `/default/${resourceKey}`
      }
    })
  })

  it('rejects malformed share codes', async () => {
    await expect(decodeHomeBuildShareCode('UDB66QH')).resolves.toEqual({
      ok: false,
      errorCode: 'share_code_invalid'
    })
  })

  it('rejects a response without the recovered binary envelope header', async () => {
    await expect(parseHomeBuildResponse(new Uint8Array([1, 2, 3]))).resolves.toEqual({
      ok: false,
      errorCode: 'wire_header_invalid'
    })
  })
})
