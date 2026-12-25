import nodemailer from 'nodemailer'
import { deliverInquiry, inquiryMail, inquirySchema } from '../lib/inquiry'
import type { ContactsSettings } from '../../shared/types/contacts'
import type { CostsSettings } from '../../shared/types/costs'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  if (!config.smtpPassword || !config.smtpUser) {
    throw createError({ statusCode: 503, statusMessage: 'Mail unavailable' })
  }
  if (getHeader(event, 'content-type')?.split(';')[0]?.trim() !== 'application/json') {
    throw createError({ statusCode: 415, statusMessage: 'JSON required' })
  }
  const parsed = inquirySchema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 422, statusMessage: 'Invalid inquiry' })

  const contacts = await event.$fetch<ContactsSettings>('/api/contacts-page')
  const costs = parsed.data.costs ? await event.$fetch<CostsSettings>('/api/costs') : null
  const mail = inquiryMail(parsed.data, contacts.page.form, costs?.fields ?? [])
  if (!mail) throw createError({ statusCode: 422, statusMessage: 'Invalid inquiry' })

  const transport = nodemailer.createTransport({
    host: config.smtpHost,
    port: Number(config.smtpPort),
    secure: Number(config.smtpPort) === 465,
    requireTLS: true,
    auth: { user: config.smtpUser, pass: config.smtpPassword },
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 15000,
    disableFileAccess: true, disableUrlAccess: true
  })
  try {
    await deliverInquiry(mail, async letter => {
      const info = await transport.sendMail({ from: { name: 'Ветро', address: config.smtpUser }, ...letter })
      if (!info.accepted.length) throw new Error('No recipient accepted')
    })
    return { ok: true }
  } catch (error) {
    const { code, responseCode } = error as { code?: string; responseCode?: number }
    console.error('Inquiry delivery failed', { code, responseCode })
    throw createError({ statusCode: 502, statusMessage: 'Mail delivery failed' })
  }
})
