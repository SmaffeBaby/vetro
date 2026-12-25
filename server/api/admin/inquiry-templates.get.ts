export default defineEventHandler(async event => {
  const { client } = await requireSiteAdmin(event)
  return getInquirySettings(client)
})
