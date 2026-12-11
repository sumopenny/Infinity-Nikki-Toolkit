import { createWasmLoader } from '../wasmLoader'
import wasmUrl from '../../assets/customization-parser.wasm?url'
import { isCustomizationList, type OutfitCustomization } from './customization'

interface Exports extends WebAssembly.Exports {
  __newString(value: string): number
  __getString(pointer: number): string
  __pin(pointer: number): number
  __unpin(pointer: number): void
  decodeCustomizationDetails(input: number, itemId: number): number
}
// Allow a cold download of the 16 MB customization module on slower connections.
const load = createWasmLoader<Exports>(wasmUrl, undefined, 120_000)
export async function loadCustomization(input: string, itemId: number): Promise<OutfitCustomization | undefined> {
  const wasm = await load()
  const pointer = wasm.__pin(wasm.__newString(input))
  try {
    const result = JSON.parse(wasm.__getString(wasm.decodeCustomizationDetails(pointer, itemId)))
    if (!result.ok || !isCustomizationList(result.value?.customizations)) throw new Error('Invalid customization result')
    return result.value.customizations.find((item: OutfitCustomization) => item.itemId === itemId)
  } finally {
    wasm.__unpin(pointer)
  }
}
