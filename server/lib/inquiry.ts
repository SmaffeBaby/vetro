import { z } from 'zod'
import { selectedCostValues } from '../../shared/utils/costs.ts'
import { inquiryFieldRequired } from '../../shared/utils/inquiry.ts'
import type { ContactFormSettings } from '../../shared/types/contacts'
import type { CostField } from '../../shared/types/costs'

const line = (length: number) => z.string().trim().max(length).regex(/^[^\r\n\0]*$/)
export interface InquiryLetter {
  to: string
  subject: string
  text: string
  replyTo?: string
  headers?: Record<string, string>
}

export async function deliverInquiry(mail: InquiryLetter, send: (letter: InquiryLetter) => Promise<void>) {
  await send(mail)
  if (!mail.replyTo) return

  // The team has already received the request. A failed receipt must not trigger resubmission.
  try {
    await send({
      to: mail.replyTo,
      replyTo: mail.to,
      subject: 'Ветро · Мы получили вашу заявку',
      text: 'Здравствуйте!\n\nСпасибо за обращение в «Ветро». Мы получили вашу заявку. Наш специалист свяжется с вами в ближайшее время.\n\nС уважением,\nКоманда «Ветро»',
      headers: { 'Auto-Submitted': 'auto-replied' }
    })
  } catch (error) {
    const { code, responseCode } = error as { code?: string; responseCode?: number }
    console.error('Inquiry confirmation failed', { code, responseCode })
  }
}

export const inquirySchema = z.strictObject({
  name: line(120),
  phone: line(50).refine(value => !value || (/^\+?[\d ().-]+$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, '')))),
  email: z.string().trim().max(254).pipe(z.union([z.literal(''), z.email()])),
  subject: line(160),
  message: z.string().trim().max(4000),
  consent: z.boolean(),
  costs: z.record(z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/), line(160)).optional()
})

export function inquiryMail(input: z.infer<typeof inquirySchema>, form: ContactFormSettings, fields: CostField[]) {
  if (!form.enabled || (form.consentRequired && !input.consent)) return null
  if (!input.phone && !input.email) return null
  if (input.subject && !form.topics.includes(input.subject)) return null

  const selection = input.costs && selectedCostValues(fields, input.costs)
  if (input.costs && (!selection || Object.keys(input.costs).length !== fields.length)) return null
  for (const key of ['name', 'phone', 'email', 'subject', 'message'] as const) {
    if (inquiryFieldRequired(form, key, selection ?? undefined) && !input[key]) return null
  }

  const title = selection ? 'Запрос расчёта обслуживания' : 'Обращение со страницы контактов'
  const lines = [
    title, '',
    `Имя: ${input.name || '—'}`,
    `Телефон: ${input.phone || '—'}`,
    `Почта: ${input.email || '—'}`,
    `Тема: ${input.subject || '—'}`,
    `Согласие на обработку данных: ${input.consent ? 'да' : 'нет'}`
  ]
  if (selection) lines.push('', 'Параметры расчёта', ...selection.map(item => `${item.label}: ${item.value}`))
  if (input.message) lines.push('', 'Сообщение', input.message)
  return {
    to: 'site@vetroservice.ru',
    subject: `Ветро · ${title}`,
    replyTo: input.email || undefined,
    text: lines.join('\n')
  }
}
