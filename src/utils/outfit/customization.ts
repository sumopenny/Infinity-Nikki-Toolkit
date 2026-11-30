/** Presentation-only contract returned by the outfit WASM. */
export interface OutfitCustomParameter {
  key: 'size' | 'upDown' | 'leftRight' | 'frontBack' | 'tilt'
  display: string | null
  ratio: number | null
}

export interface OutfitCustomGroup {
  key: 'scale' | 'position' | 'rotation'
  parameters: OutfitCustomParameter[]
}

export interface OutfitCustomRegion {
  pattern: number
  region: number
  hidden: boolean
  clothMatch: boolean | null
  groups: OutfitCustomGroup[]
}

export interface OutfitCustomization {
  itemId: number
  regions: OutfitCustomRegion[]
}

export function isCustomizationList(value: unknown): value is OutfitCustomization[] {
  if (!Array.isArray(value)) return false
  return value.every(
    (item) =>
      item &&
      Number.isSafeInteger(item.itemId) &&
      item.itemId > 0 &&
      Array.isArray(item.regions) &&
      item.regions.every(
        (region: OutfitCustomRegion) =>
          region &&
          Number.isSafeInteger(region.pattern) &&
          region.pattern >= 0 &&
          Number.isSafeInteger(region.region) &&
          region.region > 0 &&
          typeof region.hidden === 'boolean' &&
          (region.clothMatch === null || typeof region.clothMatch === 'boolean') &&
          Array.isArray(region.groups) &&
          region.groups.every(
            (group) =>
              group &&
              ['scale', 'position', 'rotation'].includes(group.key) &&
              Array.isArray(group.parameters) &&
              group.parameters.every(
                (parameter) =>
                  parameter &&
                  ['size', 'upDown', 'leftRight', 'frontBack', 'tilt'].includes(parameter.key) &&
                  (parameter.display === null ||
                    (typeof parameter.display === 'string' && parameter.display.length <= 32)) &&
                  (parameter.ratio === null ||
                    (typeof parameter.ratio === 'number' &&
                      Number.isFinite(parameter.ratio) &&
                      parameter.ratio >= 0 &&
                      parameter.ratio <= 1))
              )
          )
      )
  )
}
