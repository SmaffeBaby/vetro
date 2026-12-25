import nodemailer from 'nodemailer'
import { inquiryCaptcha } from '../lib/inquiry-captcha'
import { deliverInquiry, prepareInquiry, inquiryLetters, inquirySchema } from '../lib/inquiry'
import type { ContactsSettings } from '../../shared/types/contacts'
import type { CostsSettings } from '../../shared/types/costs'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const canSend = Boolean(config.smtpPassword && config.smtpUser)
  if (!canSend && !import.meta.dev) {
    throw createError({ statusCode: 503, statusMessage: 'Mail unavailable' })
  }
  if (getHeader(event, 'content-type')?.split(';')[0]?.trim() !== 'application/json') {
    throw createError({ statusCode: 415, statusMessage: 'JSON required' })
  }
  const body = await readBody(event)
  const captchaRequired = () => createError({ statusCode: 403, statusMessage: 'Captcha required' })
  if (typeof body?.captcha !== 'string' || !body.captcha || body.captcha.length > 4096) throw captchaRequired()
  const { captcha, ...input } = body
  const parsed = inquirySchema.safeParse(input)
  if (!parsed.success) throw createError({ statusCode: 422, statusMessage: 'Invalid inquiry' })
  const check = await inquiryCaptcha.verifyHandler(event)
  if (check.error || !check.verification?.verified) throw captchaRequired()

  const contacts = await event.$fetch<ContactsSettings>('/api/contacts-page')
  const costs = parsed.data.costs ? await event.$fetch<CostsSettings>('/api/costs') : null
  const details = prepareInquiry(parsed.data, contacts.page.form, costs?.fields ?? [])
  if (!details) throw createError({ statusCode: 422, statusMessage: 'Invalid inquiry' })

  const client = serverSupabase(event)
  const { templates } = await getInquirySettings(client)
  const letters = inquiryLetters(details, templates)
  const { data: row, error: insertError } = await client.from('site_inquiries').insert({
    details,
    office_status: canSend ? 'pending' : 'disabled',
    visitor_status: letters.visitor ? (canSend ? 'pending' : 'disabled') : 'skipped'
  }).select('id').single()
  if (insertError || !row) throw createError({ statusCode: 503, statusMessage: 'Inquiry storage unavailable' })
  if (!canSend) return { ok: true }

  const transport = nodemailer.createTransport({
    host: config.smtpHost,
    port: Number(config.smtpPort),
    secure: Number(config.smtpPort) === 465,
    requireTLS: true,
    auth: { user: config.smtpUser, pass: config.smtpPassword },
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 15000,
    disableFileAccess: true, disableUrlAccess: true
  })
  let officeStatus = 'failed'
  let visitorStatus = 'skipped'
  try {
    visitorStatus = await deliverInquiry(letters, async letter => {
      const info = await transport.sendMail({ from: { name: 'Ветро', address: config.smtpUser }, ...letter })
      if (!info.accepted.length) throw new Error('No recipient accepted')
    })
    officeStatus = 'sent'
  } catch (error) {
    const { code, responseCode } = error as { code?: string; responseCode?: number }
    console.error('Inquiry delivery failed', { code, responseCode })
  }

  // The saved inquiry is already available in the inbox, even if SMTP is temporarily down.
  const { error: updateError } = await client.from('site_inquiries')
    .update({ office_status: officeStatus, visitor_status: visitorStatus }).eq('id', row.id)
  if (updateError) console.error('Unable to record delivery status', { code: updateError.code })
  return { ok: true }
})
