<script setup lang="ts">
import 'altcha/external'
import 'altcha/i18n/ru'
import 'altcha/altcha.css'
import workerUrl from 'altcha/workers/pbkdf2?worker&url'

// The original immutable worker URL was cached without the required COEP header.
const worker = new URL(workerUrl, window.location.origin)
worker.searchParams.set('coep', '1')
globalThis.$altcha.algorithms.set('PBKDF2/SHA-256', () => new Worker(worker))
const secure = window.isSecureContext
const proof = defineModel<string>({ required: true })

function stateChanged(event: Event) {
  const { state, payload } = (event as CustomEvent<{ state: string; payload?: string }>).detail
  proof.value = state === 'verified' && payload ? payload : ''
}
</script>

<template>
  <p v-if="!secure" role="alert" class="text-sm text-red-700">
    Для проверки «Я не робот» откройте сайт по HTTPS.
  </p>
  <altcha-widget
    v-else
    auto="off" name="captcha" challenge="/api/inquiry-captcha" language="ru" theme="light"
    class="block max-w-full text-base text-site-ink" @statechange="stateChanged"
  />
</template>

<style scoped>
altcha-widget {
  --altcha-border-radius: 0.5rem;
  --altcha-border-color: var(--color-site-line);
  --altcha-color-primary: var(--color-site-brand);
  --altcha-max-width: 100%;
}
</style>
