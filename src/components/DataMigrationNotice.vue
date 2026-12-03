<script setup lang="ts">
import type { Language } from '../i18n'
const props = defineProps<{ language: Language }>()
const mobileText = (zh: string, en: string) => (props.language === 'zh' ? zh : en)
</script>

<template>
  <section class="mobile-import-start">
    <div class="mobile-import-start-heading">
      <svg
        class="mobile-import-start-devices"
        viewBox="0 0 76 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="4" width="22" height="15" rx="1.5" />
        <path d="M1 22h26M3 19l-2 3m24-3 2 3" />
        <rect x="34" y="2" width="17" height="21" rx="2" />
        <path d="M41 20h3" />
        <rect x="60" y="5" width="12" height="18" rx="2" />
        <path d="M65 20h2" />
      </svg>
      <strong>{{
        mobileText('跨设备、跨浏览器迁移数据', 'Move data between devices and browsers')
      }}</strong>
    </div>
    <p>{{
      mobileText(
        '不同设备、浏览器之间，都可以通过「更多」中的「导出全部数据」导出备份文件，进行数据迁移。',
        'To move data between devices and browsers, open “More” and select “Export all data” to create a backup file.'
      )
    }}</p>
    <p class="mobile-import-start-hint">{{
      mobileText(
        '在新浏览器中点击「更多」→「导入全部数据」完成数据迁移。',
        'In the new browser, select “More” → “Import all data” to complete the data transfer.'
      )
    }}</p>
  </section>
</template>

<style scoped>
.mobile-import-start {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
}
.mobile-import-start-heading {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--heading);
  font-size: 14px;
  line-height: 1.5;
}
.mobile-import-start-devices {
  width: 64px;
  height: 24px;
  flex-shrink: 0;
}
.mobile-import-start p {
  margin: 0;
  min-width: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text);
}
.mobile-import-start .mobile-import-start-hint {
  font-size: 11px;
  color: var(--muted);
}
</style>
