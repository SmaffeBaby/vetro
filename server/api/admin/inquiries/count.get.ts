export default defineEventHandler(async event => {
  const { client } = await requireSiteAdmin(event)
  const { count, error } = await client.from('site_inquiries')
    .select('id', { count: 'exact', head: true }).is('read_at', null)
  if (error) throw createError({ statusCode: 503, statusMessage: 'Unable to count inquiries' })
  return { unread: count ?? 0 }
})
