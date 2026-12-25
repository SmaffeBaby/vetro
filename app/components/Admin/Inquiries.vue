<script setup lang="ts">
import type { InquiryRow } from '#shared/utils/inquiry-templates'

const { adminFetch } = useAdminAuth()
const { unread, refreshCount } = useInquiryCount()
const items = ref<InquiryRow[]>([])
const total = ref(0)
const page = ref(1)
const pages = ref(1)
const loading = ref(false)
const loaded = ref(false)
const deleting = ref(false)
const current = ref<InquiryRow>()
const confirming = ref(false)
const error = ref('')
const modalOpen = computed({
  get: () => Boolean(current.value),
  set(value) { if (!value && !deleting.value) current.value = undefined }
})
const statusLabels = { pending: 'В очереди', sent: 'Отправлено', failed: 'Ошибка отправки', disabled: 'Отправка отключена', skipped: 'Пропущено' }
const format = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
function source(row: InquiryRow) { return row.details.selection.length ? 'Расчёт стоимости' : 'Контакты' }

async function load(target = page.value) {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    type Result = { items: InquiryRow[]; total: number; pageSize: number }
    const result = await adminFetch<Result>('/api/admin/inquiries?page=' + target)
    pages.value = Math.max(1, Math.ceil(result.total / result.pageSize))
    if (target > pages.value) {
      loading.value = false
      return await load(pages.value)
    }
    page.value = target
    total.value = result.total
    items.value = result.items
    loaded.value = true
    await refreshCount()
  } catch { error.value = 'Не удалось загрузить заявки. Попробуйте обновить список.' }
  finally { loading.value = false }
}
async function inspect(row: InquiryRow) {
  current.value = row
  confirming.value = false
  error.value = ''
  if (row.read_at) return
  try {
    await adminFetch('/api/admin/inquiries/' + row.id + '/read', { method: 'POST' })
    row.read_at = new Date().toISOString()
    await refreshCount()
  } catch { error.value = 'Не удалось отметить заявку прочитанной.' }
}
async function remove() {
  if (!current.value || deleting.value || !confirming.value) return
  deleting.value = true
  error.value = ''
  try {
    await adminFetch('/api/admin/inquiries/' + current.value.id, { method: 'DELETE' })
    current.value = undefined
    confirming.value = false
    await load()
  } catch { error.value = 'Не удалось удалить заявку. Попробуйте ещё раз.' }
  finally { deleting.value = false }
}
onMounted(() => { void load() })
watch(unread, (count, previous) => {
  if (count > previous && loaded.value && !current.value && page.value === 1) void load()
})
</script>

<template>
  <div class="mx-auto w-full max-w-5xl px-5 py-8 tablet:px-8">
    <div class="mb-7 flex flex-wrap items-start justify-between gap-4">
      <div>
        <div class="mb-2 flex flex-wrap items-center gap-2">
          <h1 class="text-2xl font-semibold tracking-tight">Заявки</h1>
          <UBadge color="neutral" variant="subtle">{{ total }} всего</UBadge>
          <UBadge color="primary" variant="subtle">{{ unread }} непрочитанных</UBadge>
        </div>
        <p class="text-sm text-slate-500">Обращения из контактов и калькулятора стоимости.</p>
      </div>
      <UButton label="Обновить" color="neutral" variant="outline" icon="i-lucide-refresh-cw" :loading="loading" @click="load()" />
    </div>
    <UAlert v-if="error && !current" :description="error" color="error" variant="soft" class="mb-5" role="alert" />
    <div class="overflow-hidden rounded-xl border border-slate-200 bg-white" :aria-busy="loading">
      <div v-if="loading && !loaded" class="space-y-5 p-6"><USkeleton v-for="i in 3" :key="i" class="h-14 w-full" /></div>
      <div v-else-if="loaded && !items.length" class="px-6 py-20 text-center">
        <UIcon name="i-lucide-inbox" class="mx-auto mb-4 size-9 text-slate-400" />
        <h2 class="font-semibold">Заявок пока нет</h2>
        <p class="mt-2 text-sm text-slate-500">Новые обращения появятся здесь после отправки формы на сайте.</p>
      </div>
      <ul v-else class="divide-y divide-slate-200">
        <li v-for="row in items" :key="row.id">
          <button type="button" class="flex w-full items-center gap-3 px-4 py-5 text-left hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-500 tablet:px-6"
            :class="{ 'bg-sky-50/50': !row.read_at }" @click="inspect(row)">
            <span class="size-2 shrink-0 rounded-full" :class="row.read_at ? 'bg-transparent' : 'bg-sky-500'" />
            <span v-if="!row.read_at" class="sr-only">Новая заявка</span>
            <div class="grid min-w-0 flex-1 items-center gap-2 tablet:grid-cols-[1fr_1.2fr_auto]">
              <div class="min-w-0">
                <p class="truncate" :class="row.read_at ? 'font-medium' : 'font-semibold'">{{ row.details.name || 'Без имени' }}</p>
                <p class="mt-1 truncate text-sm text-slate-500">{{ row.details.phone || row.details.email }}</p>
              </div>
              <div class="min-w-0 text-sm">
                <p class="truncate">{{ source(row) }}<span v-if="row.details.subject"> · {{ row.details.subject }}</span></p>
                <p v-if="row.details.message" class="mt-1 truncate text-slate-500">{{ row.details.message }}</p>
              </div>
              <div class="flex flex-col items-start gap-1 tablet:items-end">
                <time :datetime="row.created_at" class="text-xs text-slate-500">{{ format.format(new Date(row.created_at)) }}</time>
                <UBadge v-if="row.office_status === 'failed' || row.visitor_status === 'failed'" color="error" variant="subtle">Ошибка отправки</UBadge>
              </div>
            </div>
            <UIcon name="i-lucide-chevron-right" class="size-5 shrink-0 text-slate-400" />
          </button>
        </li>
      </ul>
    </div>
    <div v-if="pages > 1" class="mt-5 flex items-center justify-between gap-2">
      <UButton label="Назад" icon="i-lucide-chevron-left" color="neutral" variant="outline" :disabled="page === 1 || loading" @click="load(page - 1)" />
      <span class="text-sm text-slate-500">{{ page }} из {{ pages }}</span>
      <UButton label="Вперёд" trailing-icon="i-lucide-chevron-right" color="neutral" variant="outline" :disabled="page === pages || loading" @click="load(page + 1)" />
    </div>
    <UModal v-model:open="modalOpen" :title="confirming ? 'Удалить заявку?' : current?.details.name || 'Заявка без имени'"
      :description="current ? source(current) + ' · ' + format.format(new Date(current.created_at)) : ''" :dismissible="!deleting">
      <template #body>
        <UAlert v-if="error" :description="error" color="error" variant="soft" role="alert" class="mb-4" />
        <p v-if="current && confirming" class="text-sm">Заявка от {{ current.details.name || current.details.email || current.details.phone }} и все её данные будут удалены из журнала без возможности восстановления.</p>
        <dl v-else-if="current" class="space-y-4 text-sm [overflow-wrap:anywhere]">
          <div v-if="current.details.phone"><dt class="text-slate-500">Телефон</dt><dd><a :href="'tel:' + current.details.phone" class="text-sky-700 hover:underline">{{ current.details.phone }}</a></dd></div>
          <div v-if="current.details.email"><dt class="text-slate-500">Электронная почта</dt><dd><a :href="'mailto:' + current.details.email" class="text-sky-700 hover:underline">{{ current.details.email }}</a></dd></div>
          <div v-if="current.details.subject"><dt class="text-slate-500">Тема</dt><dd>{{ current.details.subject }}</dd></div>
          <div v-for="item in current.details.selection" :key="item.id"><dt class="text-slate-500">{{ item.label }}</dt><dd>{{ item.value }}</dd></div>
          <div v-if="current.details.message"><dt class="mb-1 text-slate-500">Сообщение</dt><dd class="whitespace-pre-wrap">{{ current.details.message }}</dd></div>
          <div><dt class="text-slate-500">Согласие на обработку данных</dt><dd>{{ current.details.consent ? 'Получено' : 'Отсутствует' }}</dd></div>
          <div class="border-t border-slate-200 pt-4"><dt class="mb-1 text-slate-500">Письма</dt>
            <dd>Команде · {{ statusLabels[current.office_status] }}</dd>
            <dd>Отправителю · {{ statusLabels[current.visitor_status] }}</dd>
          </div>
        </dl>
      </template>
      <template #footer>
        <div class="flex w-full flex-wrap justify-between gap-2">
          <UButton v-if="!confirming" icon="i-lucide-trash-2" label="Удалить" color="error" variant="ghost" @click="confirming = true" />
          <UButton v-else label="Отменить" color="neutral" variant="outline" :disabled="deleting" @click="confirming = false" />
          <UButton v-if="confirming" color="error" label="Удалить навсегда" :loading="deleting" @click="remove" />
          <UButton v-else label="Закрыть" color="neutral" variant="outline" @click="modalOpen = false" />
        </div>
      </template>
    </UModal>
  </div>
</template>
