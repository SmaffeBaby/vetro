import { defaultTemplates, renderInquiryLetter } from '../../shared/utils/inquiry-templates.ts'
import type { InquiryDetails, InquiryTemplates } from '../../shared/utils/inquiry-templates.ts'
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

export function inquiryLetters(details: InquiryDetails, templates: InquiryTemplates = defaultTemplates) {
  const office: InquiryLetter = {
    to: 'site@vetroservice.ru', replyTo: details.email || undefined,
    ...renderInquiryLetter('office', templates, details)
  }
  const visitor: InquiryLetter | null = details.email ? {
    to: details.email, replyTo: office.to,
    ...renderInquiryLetter('visitor', templates, details),
    headers: { 'Auto-Submitted': 'auto-replied' }
  } : null
  return { office, visitor }
}

export async function deliverInquiry(letters: ReturnType<typeof inquiryLetters>, send: (letter: InquiryLetter) => Promise<void>) {
  await send(letters.office)
  if (!letters.visitor) return 'skipped'
  try {
    await send(letters.visitor)
    return 'sent'
  } catch (error) {
    const { code, responseCode } = error as { code?: string; responseCode?: number }
    console.error('Inquiry confirmation failed', { code, responseCode })
    return 'failed'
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

export function prepareInquiry(input: z.infer<typeof inquirySchema>, form: ContactFormSettings, fields: CostField[]) {
  if (!form.enabled || (form.consentRequired && !input.consent)) return null
  if (!input.phone && !input.email) return null
  if (input.subject && !form.topics.includes(input.subject)) return null

  const selection = input.costs && selectedCostValues(fields, input.costs)
  if (input.costs && (!selection || Object.keys(input.costs).length !== fields.length)) return null
  for (const key of ['name', 'phone', 'email', 'subject', 'message'] as const) {
    if (inquiryFieldRequired(form, key, selection ?? undefined) && !input[key]) return null
  }

  const { costs, ...details } = input
  return { ...details, selection: selection ?? [] } satisfies InquiryDetails
}
