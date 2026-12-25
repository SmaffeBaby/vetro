export function useInquiryCount() {
  const { adminFetch, identity } = useAdminAuth()
  const unread = useState('inquiries-unread', () => 0)
  async function refreshCount() {
    const user = identity.value?.id
    if (!user) return
    try {
      const result = await adminFetch<{ unread: number }>('/api/admin/inquiries/count')
      if (user === identity.value?.id) unread.value = result.unread
    } catch { /* Keep the last known count while the network is unavailable. */ }
  }
  return { unread, refreshCount }
}
