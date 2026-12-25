import { templateUpdateSchema } from '../../../shared/utils/inquiry-templates'

export default defineEventHandler(async event => {
  const { client } = await requireSiteAdmin(event)
  const parsed = templateUpdateSchema.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 422, data: { message: parsed.error.issues[0]?.message } })
  const { templates, revision } = parsed.data
  const { data, error } = await client.from('site_inquiry_templates')
    .update({ templates, revision: revision + 1, updated_at: new Date().toISOString() })
    .eq('id', 'main').eq('revision', revision).select('revision,updated_at').maybeSingle()
  if (error) throw createError({ statusCode: 503, statusMessage: 'Unable to save templates' })
  if (!data) throw createError({ statusCode: 409, data: { message: 'Шаблоны уже изменены. Загрузите актуальную версию.' } })
  return { templates, revision: data.revision, updatedAt: data.updated_at }
})
