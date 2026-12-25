import test from 'node:test'
import assert from 'node:assert/strict'
import { deliverInquiry, inquiryMail, inquirySchema } from '../server/lib/inquiry.ts'
import { defaultContactForm } from '../shared/config/default-contact-form.ts'
import { defaultCosts } from '../shared/config/default-costs.ts'

const request = {
  name: 'Иван', phone: '+7 (999) 111-22-33', email: 'visitor@example.org',
  subject: defaultContactForm.topics[0], message: 'Уточните стоимость', consent: true
}
const send = (body, form = defaultContactForm) =>
  inquiryMail(inquirySchema.parse(body), form, defaultCosts.fields)

test('a separate receipt goes to the visitor only after the team accepts the inquiry', async () => {
  const sent = []
  await deliverInquiry(send(request), async letter => { sent.push(letter) })
  assert.deepEqual(sent.map(letter => letter.to), ['site@vetroservice.ru', request.email])
  assert.equal(sent[1].replyTo, sent[0].to)
  assert.match(sent[1].text, /получили вашу заявку/)
  assert.match(sent[1].text, /свяжется с вами/)
  assert.ok(!sent[1].text.includes(request.message))
  assert.equal(sent[1].headers['Auto-Submitted'], 'auto-replied')
  sent.length = 0
  await deliverInquiry(send({ ...request, email: '' }), async letter => { sent.push(letter) })
  assert.equal(sent.length, 1)
  await assert.rejects(deliverInquiry(send(request), async () => { throw new Error('Office rejected') }), /Office rejected/)
  await assert.doesNotReject(deliverInquiry(send(request), async letter => {
    if (letter.to === request.email) throw new Error('Receipt rejected')
  }))
})

test('contact inquiry has a fixed destination and uses visitor email only for replies', () => {
  const mail = send(request)
  assert.equal(mail.to, 'site@vetroservice.ru')
  assert.equal(mail.replyTo, request.email)
  assert.ok(mail.text.includes(request.phone))
  assert.ok(mail.text.includes(request.message))
  assert.ok(mail.text.includes(request.subject))
  assert.equal(send({ ...request, email: '' }).replyTo, undefined)
  for (const extra of [{ to: 'someone@example.org' }, { email: 'a@b.ru\r\nBcc: other@b.ru' }, { phone: '123' }, { message: 'x'.repeat(4001) }]) {
    assert.equal(inquirySchema.safeParse({ ...request, ...extra }).success, false)
  }
})

test('rejects missing consent, disabled form and values outside current contact settings', () => {
  assert.equal(send({ ...request, consent: false }), null)
  assert.equal(send({ ...request, subject: 'Unknown topic' }), null)
  assert.equal(send({ ...request, name: '   ' }), null)
  assert.equal(send(request, { ...defaultContactForm, enabled: false }), null)
  assert.ok(send({ ...request, consent: false }, { ...defaultContactForm, consentRequired: false }))
})

test('calculator validates all selections and requires the preferred contact method', () => {
  const costs = Object.fromEntries(defaultCosts.fields.map(field => [field.id, field.options[0]]))
  const body = { ...request, costs }
  assert.equal(send({ ...body, phone: '' }), null)
  assert.equal(send({ ...body, costs: {} }), null)
  assert.equal(send({ ...body, costs: { ...costs, injected: 'X' } }), null)
  assert.equal(send({ ...body, costs: { ...costs, [defaultCosts.fields[0].id]: 'unknown' } }), null)
  costs.contact = 'По электронной почте'
  assert.equal(send({ ...body, email: '' }), null)
  const mail = send({ ...body, phone: '' })
  for (const field of defaultCosts.fields) assert.ok(mail.text.includes(`${field.label}: ${costs[field.id]}`))
})
