<script setup lang="ts">
import { computed } from 'vue'
import type { Language } from '../i18n'
import type { OutfitCustomization } from '../utils/outfit/customization'

const props = defineProps<{ customization: OutfitCustomization; language: Language }>()
const multiplePatterns = computed(
  () => new Set(props.customization.regions.map((entry) => entry.pattern)).size > 1
)

const labels = {
  zh: {
    title: '自定义参数（以游戏内为准）',
    region: '区域',
    pattern: '版型',
    hidden: '隐藏此区域',
    clothMatch: '自动贴合帽子',
    on: '开启',
    off: '关闭',
    scale: '缩放',
    position: '位移',
    rotation: '旋转',
    size: '大小',
    upDown: '上下',
    leftRight: '左右',
    frontBack: '前后',
    tilt: '倾斜',
    unavailable: '暂无可用数值'
  },
  en: {
    title: 'Custom parameters (refer to in-game values)',
    region: 'Region',
    pattern: 'Pattern',
    hidden: 'Hide region',
    clothMatch: 'Auto-fit hat',
    on: 'On',
    off: 'Off',
    scale: 'Scale',
    position: 'Position',
    rotation: 'Rotation',
    size: 'Size',
    upDown: 'Up / down',
    leftRight: 'Left / right',
    frontBack: 'Front / back',
    tilt: 'Tilt',
    unavailable: 'Value unavailable'
  }
}
</script>

<template>
  <section class="outfit-custom-parameters">
    <h3>{{ labels[language].title }}</h3>
    <section
      v-for="region in customization.regions"
      :key="`${region.pattern}:${region.region}`"
      class="custom-region"
    >
      <h4>
        <span v-if="multiplePatterns">{{ labels[language].pattern }} {{ region.pattern }} · </span>
        {{ labels[language].region }} {{ region.region }}
      </h4>
      <dl class="custom-states">
        <div
          ><dt>{{ labels[language].hidden }}</dt
          ><dd>{{ labels[language][region.hidden ? 'on' : 'off'] }}</dd></div
        >
        <div v-if="region.clothMatch !== null"
          ><dt>{{ labels[language].clothMatch }}</dt
          ><dd>{{ labels[language][region.clothMatch ? 'on' : 'off'] }}</dd></div
        >
      </dl>
      <section v-for="group in region.groups" :key="group.key" class="custom-group">
        <h5>{{ labels[language][group.key] }}</h5>
        <div v-for="parameter in group.parameters" :key="parameter.key" class="custom-parameter">
          <span>{{ labels[language][parameter.key] }}</span>
          <span
            v-if="parameter.ratio !== null"
            class="photo-params-slider"
            :style="{ '--photo-params-slider-ratio': parameter.ratio }"
            aria-hidden="true"
            ><i></i
          ></span>
          <span v-else class="custom-unavailable">{{ labels[language].unavailable }}</span>
          <strong :title="parameter.display === null ? labels[language].unavailable : undefined">{{
            parameter.display ?? '—'
          }}</strong>
        </div>
      </section>
    </section>
  </section>
</template>

<style scoped>
.outfit-custom-parameters {
  min-width: 0;
}
.custom-region {
  margin-top: 16px;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: var(--surface);
}
.custom-region h4 {
  margin: 0 0 12px;
  color: var(--heading);
  font-size: 14px;
}
.custom-states {
  margin: 0;
  font-size: 12px;
}
.custom-states > div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 0;
}
.custom-states dd {
  margin: 0;
  color: var(--muted);
}
.custom-group {
  margin-top: 16px;
}
.custom-group h5 {
  margin: 0 0 10px;
  color: var(--heading);
  font-size: 13px;
}
.custom-parameter {
  display: grid;
  grid-template-columns: minmax(0, 10%) minmax(0, 1fr) minmax(0, 8%);
  align-items: center;
  gap: 12px;
  margin-top: 12px;
  padding-inline-start: 12px;
  font-size: 13px;
  overflow-wrap: anywhere;
}
.custom-parameter strong {
  text-align: end;
  font-variant-numeric: tabular-nums;
  color: var(--heading);
}
.custom-unavailable {
  color: var(--muted);
  font-size: 12px;
}
</style>
