<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ProfileAvatar from './ProfileAvatar.vue'
import type { GameAlbumProfile } from '../composables/useGameAlbumProfiles'
import type { Language } from '../i18n'
import { gameAlbumMessages } from '../i18n/messages/gameAlbum'
import { formatProfileTime } from '../utils/profileTime'

const props = defineProps<{
  uid: string
  profile?: GameAlbumProfile
  language: Language
}>()

const emit = defineEmits<{ openAvatarSimulator: [] }>()

const copy = computed(() => gameAlbumMessages[props.language])
const avatarFailed = ref(false)
watch(
  () => props.profile,
  () => {
    avatarFailed.value = false
  }
)
const profileTimes = computed(() => [
  { label: copy.value.profileCreatedAt, value: props.profile?.createdAt },
  { label: copy.value.profileUpdatedAt, value: props.profile?.updatedAt }
])
</script>

<template>
  <section class="album-profile" :aria-label="copy.profile">
    <div class="album-profile-identity">
      <ProfileAvatar :key="uid" :uid="uid" :profile="profile" @unavailable="avatarFailed = true" />
      <div class="album-profile-name-group">
        <div class="album-profile-name">
          <span>{{ profile?.nickname || copy.account(uid) }}</span>
          <span v-if="profile?.level != null" class="album-profile-level">
            {{ copy.profileLevel(profile.level) }}
          </span>
          <button
            type="button"
            class="album-profile-frame-button"
            :disabled="!profile?.avatarUrl || avatarFailed"
            @click="emit('openAvatarSimulator')"
          >
            {{ copy.changeAvatarFrame }}
          </button>
        </div>
        <p class="album-profile-uid">{{ profile?.nickname ? copy.account(uid) : '' }}</p>
      </div>
    </div>
    <dl class="album-profile-times">
      <div v-for="{ label, value } in profileTimes" :key="label">
        <dt>{{ label }}</dt>
        <dd>
          <time v-if="value" :datetime="value">{{ formatProfileTime(value) }}</time>
          <span v-else>{{ copy.profileUnknown }}</span>
        </dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.album-profile {
  margin-bottom: 4px;
  padding: 16px 10px;
  border-bottom: 1px solid var(--line);
  text-align: center;
}

.album-profile-identity {
  display: flex;
  align-items: center;
  gap: 16px;
  text-align: left;
}

.album-profile-level {
  padding: 2px 9px;
  border: 1px solid var(--accent-border-subtle);
  border-radius: 999px;
  background: var(--surface);
  color: var(--menu-hover-text);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.album-profile-name-group {
  flex: 1;
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
}

.album-profile-name,
.album-profile-uid,
.album-profile-times {
  margin: 0;
}

.album-profile-name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  color: var(--heading);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.5;
}

.album-profile-uid,
.album-profile-times dt {
  color: var(--text);
  font-size: 12px;
}

.album-profile-uid {
  min-height: 30px;
  margin-top: 4px;
  line-height: 30px;
}

.album-profile .album-profile-frame-button {
  flex-shrink: 0;
  width: auto;
  min-height: 30px;
  margin-inline-start: auto;
  padding: 4px 8px;
  border: 1px solid var(--accent-border-subtle);
  border-radius: 10px;
  background: var(--surface);
  color: var(--menu-hover-text);
  font-size: 12px;
  line-height: 1.5;
}

.album-profile-times {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 16px;
  overflow-wrap: anywhere;
}

.album-profile-times > div {
  min-width: 0;
  padding: 10px 6px;
  border-radius: 12px;
  background: var(--surface-accent-subtle);
  line-height: 1.6;
}

.album-profile-times dd {
  margin: 3px 0 0;
  color: var(--heading);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
</style>
