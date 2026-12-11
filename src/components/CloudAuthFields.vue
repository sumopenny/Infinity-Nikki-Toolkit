<script setup lang="ts">
import { ref, useId, watch } from 'vue'
import { Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-vue-next'
import type { cloudMessages } from '../i18n/messages/cloud'

const props = defineProps<{ t: typeof cloudMessages.zh; registering: boolean; busy: boolean }>()
const id = useId()
const revealed = ref('')
watch([() => props.registering, () => props.busy], () => {
  revealed.value = ''
})
</script>

<template>
  <div class="auth-intro">
    <h2>{{ registering ? t.auth.create : t.auth.welcome }}</h2>
    <p>{{ registering ? t.auth.registerDescription : t.auth.loginDescription }}</p>
  </div>
  <div class="auth-field">
    <label :for="id + '-username'">{{ t.username }}</label>
    <div class="auth-input">
      <UserRound :size="17" class="auth-input-icon" aria-hidden="true" />
      <input
        :id="id + '-username'"
        name="username"
        autocomplete="username"
        autocapitalize="none"
        :spellcheck="false"
        minlength="4"
        maxlength="32"
        pattern="[A-Za-z0-9_]{4,32}"
        :placeholder="t.auth.usernamePlaceholder"
        :aria-describedby="registering ? id + '-username-hint' : undefined"
        required
        :disabled="busy"
      />
    </div>
    <small v-if="registering" :id="id + '-username-hint'">{{ t.auth.usernameHint }}</small>
  </div>
  <div
    v-for="name in registering ? ['password', 'confirmation'] : ['password']"
    :key="name + registering"
    class="auth-field"
  >
    <label :for="id + '-' + name">{{ name === 'password' ? t.password : t.confirmPassword }}</label>
    <div class="auth-input auth-password">
      <LockKeyhole :size="17" class="auth-input-icon" aria-hidden="true" />
      <input
        :id="id + '-' + name"
        :name="name"
        :type="revealed === name ? 'text' : 'password'"
        :autocomplete="registering ? 'new-password' : 'current-password'"
        :placeholder="
          name === 'password' ? t.auth.passwordPlaceholder : t.auth.confirmationPlaceholder
        "
        :aria-describedby="registering && name === 'password' ? id + '-password-hint' : undefined"
        required
        :disabled="busy"
      />
      <button
        type="button"
        :disabled="busy"
        :aria-label="
          (revealed === name ? t.auth.hidePassword : t.auth.showPassword) +
          (name === 'confirmation' ? ' · ' + t.confirmPassword : '')
        "
        @click="revealed = revealed === name ? '' : name"
      >
        <component :is="revealed === name ? EyeOff : Eye" :size="18" aria-hidden="true" />
      </button>
    </div>
    <small v-if="registering && name === 'password'" :id="id + '-password-hint'">
      {{ t.auth.passwordHint }}
    </small>
  </div>
</template>

<style scoped>
.auth-intro h2 {
  color: var(--heading);
  font-size: 26px;
  line-height: 1.25;
}
.auth-intro p {
  margin-top: 6px;
}
.auth-field {
  display: grid;
  gap: 5px;
}
.auth-field label {
  color: var(--heading);
  font-weight: 600;
}
.auth-field small {
  font-size: 12px;
  line-height: 1.5;
}
.auth-input {
  position: relative;
}
.auth-input-icon {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 12px;
  margin-block: auto;
  pointer-events: none;
}
.auth-input input {
  display: block;
  padding-inline-start: 38px;
  border-radius: var(--auth-control-radius);
}
.auth-password input {
  padding-inline-end: 46px;
}
.auth-password button {
  position: absolute;
  inset-block: 0;
  inset-inline-end: 1px;
  display: grid;
  place-items: center;
  width: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--auth-control-radius);
  background: transparent;
  color: var(--text);
}
</style>
