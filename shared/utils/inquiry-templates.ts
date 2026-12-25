import { z } from 'zod'
import type { CostSelection } from '../types/costs'

export interface InquiryDetails {
  name: string
  phone: string
  email: string
  subject: string
  message: string
  consent: boolean
  selection: CostSelection[]
}

export interface InquiryRow {
  id: string
  created_at: string
  read_at: string | null
  details: InquiryDetails
  office_status: 'pending' | 'sent' | 'failed' | 'disabled'
  visitor_status: InquiryRow['office_status'] | 'skipped'
}

export const inquiryVariables = {
  form: 'Источник', name: 'Имя', phone: 'Телефон', email: 'Почта', subject: 'Тема',
  message: 'Сообщение', costs: 'Параметры расчёта', consent: 'Согласие'
}
export type InquiryVariable = keyof typeof inquiryVariables
export type LetterKind = 'office' | 'visitor'
export const defaultTemplates = {
  office: {
    subject: 'Ветро · {{form}}',
    text: '{{form}}\n\nИмя: {{name}}\nТелефон: {{phone}}\nПочта: {{email}}\nТема: {{subject}}\nСогласие на обработку данных: {{consent}}\n\n{{costs}}\n\n{{message}}'
  },
  visitor: {
    subject: 'Ветро · Мы получили вашу заявку',
    text: 'Здравствуйте!\n\nСпасибо за обращение в «Ветро». Мы получили вашу заявку. Наш специалист свяжется с вами в ближайшее время.\n\nС уважением,\nКоманда «Ветро»'
  }
}
export type InquiryTemplates = typeof defaultTemplates
export interface TemplateSettings { templates: InquiryTemplates; revision: number; updatedAt: string | null }

// Visitor receipts must not forward arbitrary messages or links supplied by a third party.
export function availableVariables(kind: LetterKind, field: 'subject' | 'text'): InquiryVariable[] {
  if (kind === 'visitor') return ['form', 'name']
  return field === 'subject' ? ['form', 'name', 'subject'] : Object.keys(inquiryVariables) as InquiryVariable[]
}

function letterSchema(kind: LetterKind) {
  const field = (key: 'subject' | 'text') => z.string().trim().min(1, 'Заполните тему и текст письма.')
    .max(key === 'subject' ? 180 : 10000, 'Превышена допустимая длина.')
    .refine(value => !value.includes('\0') && (key === 'text' || !/[\r\n]/.test(value)), 'Проверьте переносы строк в теме.')
    .refine(value => {
      const allowed = availableVariables(kind, key)
      const remaining = value.replace(/\{\{(\w+)\}\}/g, (token, name) => allowed.includes(name) ? '' : token)
      return !remaining.includes('{{') && !remaining.includes('}}')
    }, 'Используйте переменные из списка под полем.')
  return z.strictObject({ subject: field('subject'), text: field('text') })
}
export const templatesSchema = z.strictObject({ office: letterSchema('office'), visitor: letterSchema('visitor') })
export const templateUpdateSchema = z.strictObject({
  templates: templatesSchema, revision: z.number().int().positive().max(2147483646)
})

export function renderInquiryLetter(kind: LetterKind, templates: InquiryTemplates, data: InquiryDetails) {
  const vars = {
    form: data.selection.length ? 'Запрос расчёта обслуживания' : 'Обращение со страницы контактов',
    name: kind === 'visitor' && !/^[\p{L} '-]{1,60}$/u.test(data.name) ? 'клиент' : data.name || '—',
    phone: data.phone || '—', email: data.email || '—', subject: data.subject || '—',
    message: data.message, consent: data.consent ? 'да' : 'нет',
    costs: data.selection.length ? ['Параметры расчёта', ...data.selection.map(item => `${item.label}: ${item.value}`)].join('\n') : ''
  }
  const render = (value: string) => value.replace(/\{\{(\w+)\}\}/g, (_, key: InquiryVariable) => vars[key])
  return {
    subject: render(templates[kind].subject).replace(/[\r\n\0]/g, ' ').slice(0, 250),
    text: render(templates[kind].text).trim()
  }
}
