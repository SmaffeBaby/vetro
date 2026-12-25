import type { ContactFormFieldId, ContactFormSettings } from '../types/contacts'
import type { CostSelection } from '../types/costs'

export function inquiryFieldRequired(form: ContactFormSettings, field: ContactFormFieldId, selection?: CostSelection[]) {
  const method = selection?.find(item => item.id === 'contact')?.value
  if (method === 'По электронной почте' && (field === 'email' || field === 'phone')) return field === 'email'
  if (method === 'По телефону' && field === 'phone') return true
  return form.fields[field].required
}
