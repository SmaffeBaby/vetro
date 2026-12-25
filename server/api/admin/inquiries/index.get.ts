import { z } from 'zod'
import type { InquiryRow } from '../../../../shared/utils/inquiry-templates'

export default defineEventHandler(async event => {
  const { client } = await requireSiteAdmin(event)
  const parsed = z.coerce.number().int().min(1).max(1000000).safeParse(getQuery(event).page ?? 1)
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid page' })
  const size = 15
  const start = (parsed.data - 1) * size
  const { data, count, error } = await client.from('site_inquiries')
    .select('id,created_at,read_at,details,office_status,visitor_status', { count: 'exact' })
    .order('created_at', { ascending: false }).order('id', { ascending: false }).range(start, start + size - 1)
  if (error) throw createError({ statusCode: 503, statusMessage: 'Unable to load inquiries' })
  return { items: data as InquiryRow[], total: count ?? 0, pageSize: size }
})
