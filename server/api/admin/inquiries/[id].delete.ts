import { z } from 'zod'

export default defineEventHandler(async event => {
  const { client } = await requireSiteAdmin(event)
  const id = z.uuid().safeParse(getRouterParam(event, 'id'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Invalid inquiry ID' })
  const { error } = await client.from('site_inquiries').delete().eq('id', id.data)
  if (error) throw createError({ statusCode: 503, statusMessage: 'Unable to delete inquiry' })
  return { ok: true }
})
