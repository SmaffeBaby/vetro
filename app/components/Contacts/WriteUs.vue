<script setup lang="ts">
import type { ContactFormSettings } from '#shared/types/contacts'
defineProps<{ content: ContactFormSettings }>()
</script>

<template>
  <section v-if="content.enabled" id="write-us" aria-labelledby="contacts-write-us-title" class="bg-site-surface py-16 tablet:py-24">
    <div class="mx-auto grid max-w-480 gap-10 px-5 tablet:px-8 desktop:grid-cols-[0.9fr_1fr] desktop:gap-16 desktop:px-[4.95%]">
      <div class="min-w-0">
        <h2 id="contacts-write-us-title" class="whitespace-pre-line text-[36px] font-bold leading-tight [overflow-wrap:anywhere] tablet:text-5xl desktop:text-[60px]">{{ content.title }}</h2>
        <p v-if="content.text" class="mt-6 max-w-xl whitespace-pre-line text-xl leading-snug [overflow-wrap:anywhere] tablet:text-2xl">{{ content.text }}</p>
        <div v-if="content.phoneText" class="mt-10 tablet:mt-12"><h3 v-if="content.phoneTitle" class="text-lg font-bold text-site-charcoal tablet:text-xl">{{ content.phoneTitle }}</h3><a :href="content.phoneHref" class="mt-3 inline-block text-lg font-bold text-site-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-site-brand">{{ content.phoneText }}</a></div>
      </div>
      <ContactsInquiryForm :content="content" />
    </div>
  </section>
</template>
