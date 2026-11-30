import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import OutfitCustomParameters from '../../src/components/OutfitCustomParameters.vue'
import type { OutfitCustomization } from '../../src/utils/outfit/customization'

const customization: OutfitCustomization = {
  itemId: 123,
  regions: [1, 2].map((region) => ({
    pattern: 0,
    region,
    hidden: false,
    clothMatch: null,
    groups: [
      { key: 'scale', parameters: [{ key: 'size', display: '0.8', ratio: 0.27 }] },
      {
        key: 'position',
        parameters: [
          { key: 'upDown', display: '11', ratio: 0.6 },
          {
            key: 'leftRight',
            display: region === 1 ? '9' : '-9',
            ratio: region === 1 ? 0.82 : 0.18
          },
          { key: 'frontBack', display: '1', ratio: 0.4 }
        ]
      },
      {
        key: 'rotation',
        parameters: [
          { key: 'upDown', display: '-14', ratio: 0.46 },
          { key: 'leftRight', display: '0', ratio: 0.5 },
          { key: 'tilt', display: null, ratio: null }
        ]
      }
    ]
  }))
}

describe('OutfitCustomParameters', () => {
  it('renders WASM region and parameter order using the shared read-only sliders', () => {
    const wrapper = mount(OutfitCustomParameters, { props: { customization, language: 'zh' } })
    expect(wrapper.findAll('h4').map((node) => node.text())).toEqual(['区域 1', '区域 2'])
    expect(
      wrapper
        .find('.custom-region')
        .findAll('h5')
        .map((node) => node.text())
    ).toEqual(['缩放', '位移', '旋转'])
    expect(wrapper.findAll('.custom-region')[1]!.text()).toContain('-9')
    expect(wrapper.find('.photo-params-slider').attributes('style')).toContain('0.27')
    expect(wrapper.findAll('input')).toHaveLength(0)
    expect(wrapper.text()).not.toContain('版型')
    expect(wrapper.findAll('.custom-unavailable')).toHaveLength(2)
  })

  it('supports multiple patterns and English without converting returned values', () => {
    const wrapper = mount(OutfitCustomParameters, {
      props: {
        language: 'en',
        customization: {
          ...customization,
          regions: [
            customization.regions[0]!,
            { ...customization.regions[1]!, pattern: 2, clothMatch: true }
          ]
        }
      }
    })
    expect(wrapper.text()).toContain('Pattern 2')
    expect(wrapper.text()).toContain('Auto-fit hat')
    expect(wrapper.text()).toContain('Value unavailable')
    expect(wrapper.findAll('strong').map((node) => node.text())).toContain('-14')
  })
})
