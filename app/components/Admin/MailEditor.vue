<script setup lang="ts">
import {
  defaultTemplates, availableVariables, inquiryVariables, renderInquiryLetter, templatesSchema,
  type InquiryDetails, type InquiryTemplates, type LetterKind, type TemplateSettings, type InquiryVariable
} from '#shared/utils/inquiry-templates'

const { adminFetch } = useAdminAuth()
const endpoint = '/api/admin/inquiry-templates'
const saved = ref<TemplateSettings>()
const form = ref<InquiryTemplates>(structuredClone(defaultTemplates))
const active = ref<LetterKind>('office')
const field = ref<'text' | 'subject'>('text')
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const dirty = computed(() => !!saved.value && JSON.stringify(form.value) !== JSON.stringify(saved.value.templates))
const tabOptions = [
  { id: 'office', label: 'Письмо команде', icon: 'i-lucide-inbox' },
  { id: 'visitor', label: 'Ответ отправителю', icon: 'i-lucide-send' }
] as const
const sample: InquiryDetails = {
  name: 'Иван', phone: '+7 (999) 000-00-00', email: 'ivan@example.org',
  subject: 'Обслуживание', message: 'Подскажите, когда можно согласовать выезд специалиста?',
  selection: [{ id: 'system', label: 'Тип системы', value: 'ИТП' }, { id: 'object', label: 'Тип объекта', value: 'Жилое здание' }],
  consent: true
}
const preview = computed(() => renderInquiryLetter(active.value, form.value, sample))
const variables = computed(() => availableVariables(active.value, field.value))
const letter = computed(() => form.value[active.value])
function restore() {
  if (!saved.value) return
  form.value = structuredClone(toRaw(saved.value.templates))
  error.value = ''
  notice.value = ''
}
async function load() {
  loading.value = true
  error.value = ''
  try {
    saved.value = await adminFetch<TemplateSettings>(endpoint)
    restore()
  } catch { error.value = 'Не удалось загрузить шаблоны писем.' }
  finally { loading.value = false }
}
function insert(key: InquiryVariable) {
  const input = document.getElementById('letter-' + field.value) as HTMLTextAreaElement | HTMLInputElement
  const token = '{{' + key + '}}'
  const start = input.selectionStart ?? input.value.length
  const end = input.selectionEnd ?? start
  letter.value[field.value] = input.value.slice(0, start) + token + input.value.slice(end)
  nextTick(() => {
    input.focus()
    input.setSelectionRange(start + token.length, start + token.length)
  })
}
async function save() {
  if (!saved.value || !dirty.value || saving.value) return
  error.value = notice.value = ''
  const parsed = templatesSchema.safeParse(form.value)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!
    active.value = issue.path[0] === 'visitor' ? 'visitor' : 'office'
    error.value = issue.message
    return
  }
  saving.value = true
  try {
    saved.value = await adminFetch<TemplateSettings>(endpoint, {
      method: 'PUT', body: { templates: parsed.data, revision: saved.value.revision }
    })
    restore()
    notice.value = 'Шаблоны сохранены. Следующая заявка получит новые тексты.'
  } catch (e) {
    error.value = (e as { statusCode?: number }).statusCode === 409
      ? 'Другой администратор уже изменил шаблоны. Загрузите актуальную версию.'
      : 'Не удалось сохранить письма. Попробуйте ещё раз.'
  } finally { saving.value = false }
}
const confirmLeave = () => !dirty.value || window.confirm('Выйти из редактора и потерять несохранённые изменения?')
function warn(event: BeforeUnloadEvent) {
  if (dirty.value) event.preventDefault()
}
onMounted(() => { void load(); window.addEventListener('beforeunload', warn) })
onBeforeUnmount(() => window.removeEventListener('beforeunload', warn))
onBeforeRouteLeave(confirmLeave)
onBeforeRouteUpdate((to, from) => to.query.section === from.query.section || confirmLeave())
</script>

<template>
  <div class="mx-auto w-full max-w-5xl px-5 py-8 tablet:px-8">
    <div class="mb-7 flex flex-wrap items-start justify-between gap-4">
      <div>
        <div class="mb-2 flex flex-wrap items-center gap-2">
          <h1 class="text-2xl font-semibold tracking-tight">Редактор писем</h1>
          <UBadge v-if="saved" :color="dirty ? 'warning' : 'success'" variant="subtle">{{ dirty ? 'Есть изменения' : 'Сохранено' }}</UBadge>
        </div>
        <p class="text-sm text-slate-500">Шаблоны для страницы контактов и расчёта стоимости.</p>
      </div>
      <div class="flex gap-2">
        <UButton label="Отменить" color="neutral" variant="outline" :disabled="saving || !dirty" @click="restore" />
        <UButton label="Сохранить" icon="i-lucide-check" :loading="saving" :disabled="!dirty" @click="save" />
      </div>
    </div>
    <UAlert v-if="error" color="error" variant="soft" :description="error" role="alert" class="mb-5">
      <template #actions><UButton color="neutral" label="Загрузить заново" variant="outline" @click="confirmLeave() && load()" /></template>
    </UAlert>
    <UAlert v-if="notice && !dirty" color="success" variant="soft" :description="notice" role="status" class="mb-5" />
    <USkeleton v-if="loading" class="h-96 w-full" />
    <template v-else-if="saved">
      <div class="mb-5 flex flex-wrap gap-2" role="group" aria-label="Получатель">
        <UButton v-for="tab in tabOptions" :key="tab.id" :label="tab.label" :icon="tab.icon"
          :aria-pressed="active === tab.id" :color="active === tab.id ? 'primary' : 'neutral'"
          :variant="active === tab.id ? 'soft' : 'outline'" @click="active = tab.id; field = 'text'" />
      </div>
      <div class="grid items-start gap-5 desktop:grid-cols-2">
        <UCard>
          <template #header>
            <div class="flex items-center justify-between gap-3">
              <h2 class="font-semibold">{{ active === 'office' ? 'Письмо команде' : 'Ответ отправителю' }}</h2>
              <UButton label="По умолчанию" icon="i-lucide-rotate-ccw" variant="ghost" color="neutral" size="sm"
                :disabled="saving" @click="form[active] = { ...defaultTemplates[active] }" />
            </div>
          </template>
          <fieldset :disabled="saving" class="min-w-0 space-y-5">
            <label class="block text-sm font-medium" for="letter-subject">Тема письма
              <input id="letter-subject" v-model="letter.subject" maxlength="180" class="mt-2 block w-full rounded-md border border-slate-300 px-3 py-2 font-normal focus:outline-sky-500" @focus="field = 'subject'">
            </label>
            <label class="block text-sm font-medium" for="letter-text">Текст письма
              <textarea id="letter-text" v-model="letter.text" rows="12" maxlength="10000" class="mt-2 block w-full resize-y rounded-md border border-slate-300 px-3 py-2 font-normal leading-relaxed focus:outline-sky-500" @focus="field = 'text'" />
            </label>
            <div>
              <p class="mb-2 text-sm text-slate-500">Вставить в {{ field === 'text' ? 'текст' : 'тему' }} письма</p>
              <div class="flex flex-wrap gap-2">
                <UButton v-for="key in variables" :key="key" :label="inquiryVariables[key]" size="xs" variant="soft" @mousedown.prevent @click="insert(key)" />
              </div>
            </div>
          </fieldset>
        </UCard>
        <UCard>
          <template #header><h2 class="flex items-center gap-2 font-semibold"><UIcon name="i-lucide-eye" class="size-5 text-slate-400" />Предпросмотр</h2></template>
          <p class="text-sm text-slate-500">Кому: {{ active === 'office' ? 'site@vetroservice.ru' : sample.email }}</p>
          <h3 class="mt-3 border-b border-slate-200 pb-4 font-semibold [overflow-wrap:anywhere]">{{ preview.subject }}</h3>
          <p class="mt-5 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{{ preview.text }}</p>
          <template #footer><p class="text-xs text-slate-500">Пример на вымышленных данных. Подтверждение получат только посетители, указавшие почту.</p></template>
        </UCard>
      </div>
    </template>
  </div>
</template>
