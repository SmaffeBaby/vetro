<script setup lang="ts">
import type { ContactFormFieldId, ContactFormSettings } from '#shared/types/contacts'
import type { CostSelection } from '#shared/types/costs'
import { inquiryFieldRequired } from '#shared/utils/inquiry'

const props = defineProps<{ content: ContactFormSettings; selection?: CostSelection[] }>()
const sent = ref(false)
const sending = ref(false)
const error = ref('')
const captcha = ref('')
const challengeKey = ref(0)
const inputClass = 'min-h-12 w-full rounded-lg border border-site-line bg-white px-4 py-3 text-base text-site-ink placeholder:text-site-muted focus:border-site-brand focus:outline-2 focus:outline-offset-2 focus:outline-site-brand'

function required(field: ContactFormFieldId) {
  return inquiryFieldRequired(props.content, field, props.selection)
}

async function send(event: SubmitEvent) {
  if (sending.value || sent.value || !captcha.value) return
  const form = event.currentTarget as HTMLFormElement
  const data = new FormData(form)
  const costs = props.selection && Object.fromEntries(props.selection.map(item => [item.id, item.value]))
  sending.value = true
  error.value = ''
  try {
    await $fetch('/api/inquiries', {
      method: 'POST',
      retry: 0,
      body: {
        name: data.get('name'), phone: data.get('phone'), email: data.get('email'),
        subject: data.get('subject') || '', message: data.get('message'),
        consent: data.has('consent'), costs, captcha: captcha.value
      }
    })
    form.reset()
    sent.value = true
  } catch (e) {
    captcha.value = ''
    challengeKey.value++
    const status = (e as { statusCode?: number }).statusCode
    if (status === 403) error.value = 'Проверка устарела. Подтвердите ещё раз, что вы не робот.'
    else if (status === 422) error.value = 'Проверьте поля формы и контактные данные.'
    else if (status === 429) error.value = 'Слишком много попыток. Повторите через пять минут.'
    else error.value = 'Не удалось отправить заявку. Попробуйте ещё раз или свяжитесь с нами по телефону.'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <form class="min-w-0" @submit.prevent="send" :aria-busy="sending">
    <div class="grid gap-x-5 gap-y-7 tablet:grid-cols-2">
      <div v-for="field in (['name', 'phone', 'email'] as const)" :key="field" class="min-w-0">
        <label :for="`contact-form-${field}`" class="mb-2 block text-sm font-semibold text-site-charcoal">{{ content.fields[field].label }}<span v-if="required(field)" aria-hidden="true">*</span></label>
        <input :id="`contact-form-${field}`" :name="field" :maxlength="field === 'phone' ? 50 : field === 'email' ? 254 : 120" :type="field === 'phone' ? 'tel' : field === 'email' ? 'email' : 'text'" :autocomplete="field === 'phone' ? 'tel' : field" :placeholder="content.fields[field].placeholder" :required="required(field)" :class="inputClass" />
      </div>
      <div class="min-w-0">
        <label for="contact-form-subject" class="mb-2 block text-sm font-semibold text-site-charcoal">{{ content.fields.subject.label }}<span v-if="content.fields.subject.required" aria-hidden="true">*</span></label>
        <select id="contact-form-subject" name="subject" :required="content.fields.subject.required" :class="inputClass" class="site-select">
          <option value="" disabled selected>{{ content.fields.subject.placeholder }}</option>
          <option v-for="topic in content.topics" :key="topic" :value="topic">{{ topic }}</option>
        </select>
      </div>
      <div class="tablet:col-span-2">
        <label for="contact-form-message" class="mb-2 block text-sm font-semibold text-site-charcoal">{{ content.fields.message.label }}<span v-if="content.fields.message.required" aria-hidden="true">*</span></label>
        <textarea id="contact-form-message" name="message" maxlength="4000" :placeholder="content.fields.message.placeholder" :required="content.fields.message.required" :class="inputClass" class="min-h-32 resize-y" rows="4" />
      </div>
    </div>
    <label class="mt-7 flex items-start gap-3 text-sm leading-relaxed text-site-muted"><input type="checkbox" name="consent" :required="content.consentRequired" class="mt-0.5 size-5 shrink-0 accent-site-brand focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-site-brand" /><span class="whitespace-pre-line [overflow-wrap:anywhere]">{{ content.consentText }}</span></label>
    <div v-if="!sent" class="mt-6 min-h-16">
      <ContactsInquiryCaptcha :key="challengeKey" v-model="captcha" />
    </div>
    <p v-if="error" role="alert" class="mt-5 text-sm text-red-700">{{ error }}</p>
    <p v-if="sent" role="status" class="mt-5 font-semibold text-site-brand">Спасибо! Заявка отправлена.</p>
    <button v-else type="submit" :disabled="sending || !captcha" class="mt-7 disabled:cursor-not-allowed disabled:opacity-60 min-h-12 w-full rounded-lg bg-site-brand px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-site-brand-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-site-brand">{{ sending ? 'Отправляем…' : content.buttonLabel }}</button>
  </form>
</template>
