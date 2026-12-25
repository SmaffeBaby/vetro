import type { SupabaseClient } from '@supabase/supabase-js'
import { defaultTemplates, templatesSchema, type TemplateSettings } from '../../shared/utils/inquiry-templates'

export async function getInquirySettings(client: SupabaseClient): Promise<TemplateSettings> {
  const { data, error } = await client.from('site_inquiry_templates')
    .select('templates,revision,updated_at').eq('id', 'main').single()
  if (error || !data) throw createError({ statusCode: 503, statusMessage: 'Mail settings unavailable' })
  return {
    templates: templatesSchema.parse(data.templates ?? defaultTemplates),
    revision: data.revision,
    updatedAt: data.templates ? data.updated_at : null
  }
}
