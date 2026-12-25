import { describe, expect, it } from 'vitest'
import { DEFAULT_SHELL_PRICING } from '../../features/orders/lib/shellPricing'
import {
  DEMO_BRANDS,
  DEMO_CATEGORIES,
  buildRealisticCustomers,
  buildRealisticDeliveryPeople,
  buildRealisticOrders,
  buildRealisticProducts,
} from './realisticDemoData'

describe('realisticDemoData — dữ liệu vận hành thực tế', () => {
  it('có đủ 100 khách hàng Nha Trang (60 LE, 30 QUAN, 10 VANG_LAI) hợp lệ', () => {
    const customers = buildRealisticCustomers()
    expect(customers).toHaveLength(100)
    expect(new Set(customers.map((c) => c.code)).size).toBe(100)
    expect(customers.filter((c) => c.group === 'LE')).toHaveLength(60)
    expect(customers.filter((c) => c.group === 'QUAN')).toHaveLength(30)
    expect(customers.filter((c) => c.group === 'VANG_LAI')).toHaveLength(10)
    // Khách vãng lai không được mua nợ
    expect(customers.filter((c) => c.group === 'VANG_LAI').every((c) => !c.allowCredit && c.debtMode === 'TUNG_DON')).toBe(true)
    // Khách quán có giá thỏa thuận
    expect(customers.filter((c) => c.group === 'QUAN').every((c) => c.negotiatedPrices.length >= 4)).toBe(true)
  })

  it('có đủ 4 loại hàng, 15 thương hiệu và 24 sản phẩm thật (Gas, Gạo, Nước)', () => {
    const products = buildRealisticProducts()
    expect(DEMO_CATEGORIES).toHaveLength(4)
    expect(DEMO_BRANDS).toHaveLength(15)
    expect(products).toHaveLength(24)
    expect(new Set(products.map((p) => p.code)).size).toBe(24)
    expect(products.some((p) => p.stockFull < 10)).toBe(true)
  })

  it('sinh đầy đủ đơn hàng thực tế: nháp hôm nay, hoàn thành, hủy, nợ quá hạn/hôm nay/sắp đến hạn, mượn vỏ và trả khách', () => {
    const customers = buildRealisticCustomers()
    const products = buildRealisticProducts()
    const deliveryPeople = buildRealisticDeliveryPeople()
    const orders = buildRealisticOrders({ customers, products, deliveryPeople, pricing: DEFAULT_SHELL_PRICING })

    expect(orders.length).toBeGreaterThanOrEqual(80)
    expect(orders.some((o) => o.status === 'NHAP')).toBe(true)
    expect(orders.some((o) => o.status === 'HOAN_THANH')).toBe(true)
    expect(orders.some((o) => o.status === 'HUY')).toBe(true)
    expect(orders.some((o) => o.debtAmount > 0)).toBe(true)
    expect(orders.some((o) => (o.shell?.borrowedQuantity ?? 0) > 0)).toBe(true)
    expect(orders.some((o) => o.storePayoutAmount > 0 && o.storePayoutConfirmedAt !== null)).toBe(true)
    for (const order of orders) {
      expect(Number.isFinite(order.totalAmount) && order.totalAmount >= 0).toBe(true)
      expect(Number.isFinite(order.debtAmount) && order.debtAmount >= 0).toBe(true)
    }
  })
})
