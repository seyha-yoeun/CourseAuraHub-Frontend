import type { AdminOrderPage, CouponPreview, Order, PaymentMethod } from '~/types'
import { downloadFile } from '~/utils/download'
import { useIdempotencyKey } from '~/composables/useIdempotencyKey'

/** Learner checkout and order history, plus the admin order list. */
export function useOrders() {
  const { withKey } = useIdempotencyKey()

  async function fetchMyOrders() {
    return await $fetch<Order[]>('/api/me/orders')
  }

  async function fetchMyOrder(orderNumber: string) {
    return await $fetch<Order>(`/api/me/orders/${encodeURIComponent(orderNumber)}`)
  }

  async function cancelOrder(orderNumber: string) {
    return await $fetch<Order>(`/api/me/orders/${encodeURIComponent(orderNumber)}/cancel`, { method: 'POST' })
  }

  // Buys one course on its own, leaving anything else in the cart alone
  async function checkoutCourse(courseSlug: string, couponCode?: string, paymentMethod?: PaymentMethod) {
    const body = { courseSlug, couponCode, paymentMethod }
    return await withKey('POST /api/me/orders', body, headers =>
      $fetch<Order>('/api/me/orders', { method: 'POST', body, headers }))
  }

  async function previewCourseCoupon(courseSlug: string, code: string) {
    return await $fetch<CouponPreview>('/api/me/coupons/preview', { method: 'POST', body: { courseSlug, code } })
  }

  async function fetchAdminOrders(status: string, page: number, size = 20) {
    return await $fetch<AdminOrderPage>('/api/admin/orders', { query: { status, page: String(page), size: String(size) } })
  }

  async function refundOrder(orderNumber: string) {
    const url = `/api/admin/orders/${encodeURIComponent(orderNumber)}/refund`
    return await withKey(`POST ${url}`, null, headers => $fetch<Order>(url, { method: 'POST', headers }))
  }

  /** PDF receipt for a paid or refunded order; admins can download anyone's. */
  async function downloadReceipt(orderNumber: string, asAdmin = false) {
    const base = asAdmin ? '/api/admin/orders' : '/api/me/orders'
    await downloadFile(`${base}/${encodeURIComponent(orderNumber)}/receipt`, `receipt-${orderNumber}.pdf`)
  }

  return {
    checkoutCourse, previewCourseCoupon, fetchMyOrders,
    fetchMyOrder,
    cancelOrder,
    fetchAdminOrders,
    refundOrder,
    downloadReceipt,
  }
}
