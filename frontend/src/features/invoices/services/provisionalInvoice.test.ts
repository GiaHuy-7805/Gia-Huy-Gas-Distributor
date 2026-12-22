import { beforeEach, describe, expect, it } from 'vitest'
import { createDraftOrder } from '../../orders/mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../../orders/mocks/orderStore'
import { mockOrderService } from '../../orders/services/mockOrderService'
import { mockInvoiceService } from './mockInvoiceService'

const manager = { id: 'u-manager', roles: ['MANAGER'] }
beforeEach(resetOrderStore)

describe('hóa đơn tạm tính', () => {
  it('đơn nháp có hóa đơn TẠM TÍNH: gas + tiền vỏ, có số hóa đơn nhưng chưa có ngày phát hành; không nằm trong danh sách hóa đơn chính thức', async () => {
    const order = createDraftOrder(getOrderStore(), { customerId: 'c-le-hoa', lines: [{ productId: 'p-gas12-hp', quantity: 2 }] })
    const provisional = await mockInvoiceService.getProvisionalForOrder(order.id, manager)
    expect(provisional.kind).toBe('TAM_TINH')
    // Số hóa đơn sinh ngay khi tạo đơn và giữ nguyên khi thành chính thức.
    expect(provisional.number).toBe(order.invoiceNumber)
    expect(provisional).not.toHaveProperty('issuedAt')
    expect(provisional.goodsAmount).toBe(870_000)
    expect(provisional.shellChargeAmount).toBe(500_000)
    expect(provisional.totalAmount).toBe(1_370_000)
    expect(provisional.paymentConfirmed).toBe(false)
    const list = await mockInvoiceService.list({ q: order.code, dateFrom: '', dateTo: '', sellerId: '', sortBy: 'issuedAt', sortDir: 'desc', page: 1, pageSize: 20 }, manager)
    expect(list.total).toBe(0)
  })

  it('hoàn thành đơn thì có hóa đơn chính thức và không còn hóa đơn tạm tính', async () => {
    const order = createDraftOrder(getOrderStore(), { customerId: 'c-le-hoa', lines: [{ productId: 'p-gao-st25', quantity: 1 }] })
    await mockOrderService.confirmPayment(order.id, { amount: 120_000 }, manager)
    const done = await mockOrderService.complete(order.id, manager)
    await expect(mockInvoiceService.getProvisionalForOrder(order.id, manager)).rejects.toMatchObject({ code: 'INVOICE_ALREADY_ISSUED' })
    const official = await mockInvoiceService.get(done.invoice!.id, manager)
    expect(official.kind).toBe('CHINH_THUC')
    expect(official.number).toBe(done.invoice?.number)
    expect(official.number).toBe(order.invoiceNumber)
  })

  it('chỉ ADMIN/MANAGER xem hóa đơn', async () => {
    await expect(mockInvoiceService.list({ q: '', dateFrom: '', dateTo: '', sellerId: '', sortBy: 'issuedAt', sortDir: 'desc', page: 1, pageSize: 20 }, { id: 'u-ship-tai', roles: ['SHIPPER'] })).rejects.toMatchObject({ status: 403 })
  })
})
