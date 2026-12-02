import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('ships only the parser entrypoints used by production callers', () => {
  const exports = (name: string) =>
    WebAssembly.Module.exports(new WebAssembly.Module(readFileSync(`src/assets/${name}.wasm`)))
      .map((entry) => entry.name)
      .filter((name) => !name.startsWith('__') && name !== 'memory')
  expect(exports('home-build-parser').sort()).toEqual([
    'Uint8Array_ID',
    'decodeHomeBuildShareCode',
    'parseHomeBuildResponse'
  ])
  expect(exports('lookbook-parser')).toEqual(['decodeOutfitPayload'])
  expect(exports('customization-parser')).toEqual(['decodeCustomizationDetails'])
  for (const name of ['lookbook-parser', 'photo-params']) {
    expect(readFileSync(`src/assets/${name}.wasm`).length).toBeLessThan(200_000)
  }
})
