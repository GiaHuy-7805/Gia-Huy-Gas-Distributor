import { beforeEach, describe, expect, it } from 'vitest'
import { toVietnamDateKey } from '../../shared/utils/format'
import { getStockItems } from '../inventory/mocks/inventoryMock'
import { getOrderStore, resetOrderStore } from '../orders/mocks/orderStore'
import type { CompletedOrder } from '../reports/readModel/orderReadModel'
import { buildBuckets, buildManagementDashboard, buildRevenueSeries, makeTrend, revenueOfRange } from './buildDashboard'

beforeEach(() => resetOrderStore())

/** Một đơn hoàn thành giả định chỉ để thử phép tính kỳ: mượn khung đơn thật, đặt ngày hoàn thành và doanh thu cụ thể. */
function entry(day: string, time: string, revenue: number): CompletedOrder {
  const order = getOrderStore().orders.find((item) => item.status === 'HOAN_THANH')!
  const completedAt = `${day}T${time}+07:00`
  return { order, completedAt: new Date(completedAt).toISOString(), day, revenue }
}

describe('doanh thu theo kỳ', () => {
  const now = new Date('2026-12-19T10:00:00+07:00')

  it('cộng doanh thu theo ngày hoàn thành (giờ Việt Nam), hai đầu khoảng đều tính', () => {
    const completed = [entry('2026-12-18', '23:30:00', 100), entry('2026-12-19', '00:10:00', 200), entry('2026-12-20', '09:00:00', 400)]
    expect(revenueOfRange(completed, '2026-12-18', '2026-12-19')).toBe(300)
    expect(revenueOfRange(completed, '2026-12-19', '2026-12-19')).toBe(200)
  })

  it('so sánh hôm qua CÙNG GIỜ: bỏ phần doanh thu sau giờ hiện tại của ngày hôm qua', () => {
    const completed = [entry('2026-12-18', '08:00:00', 100), entry('2026-12-18', '15:00:00', 900)]
    expect(revenueOfRange(completed, '2026-12-18', '2026-12-18', 10 * 60)).toBe(100)
    expect(revenueOfRange(completed, '2026-12-18', '2026-12-18')).toBe(1000)
  })

  it('kỳ ngày: 7 mốc, mốc cuối là hôm nay, so với cùng thứ tuần trước cùng giờ', () => {
    const buckets = buildBuckets('day', '2026-12-19')
    expect(buckets).toHaveLength(7)
    expect(buckets.at(-1)).toMatchObject({ label: 'Hôm nay', start: '2026-12-19', previousStart: '2026-12-12', capPrevious: true })
    const completed = [entry('2026-12-19', '09:00:00', 500), entry('2026-12-12', '08:00:00', 250), entry('2026-12-12', '16:00:00', 999)]
    const series = buildRevenueSeries(completed, 'day', now)
    expect(series.latest).toEqual({ amount: 500, previousAmount: 250, changePercent: 100 })
  })

  it('kỳ tuần bắt đầu từ thứ hai; kỳ tháng so cùng số ngày của tháng trước', () => {
    const weeks = buildBuckets('week', '2026-12-19')
    expect(weeks).toHaveLength(6)
    expect(weeks.at(-1)).toMatchObject({ label: 'Tuần này', start: '2026-12-14', end: '2026-12-19' })
    const months = buildBuckets('month', '2026-12-19')
    expect(months.at(-1)).toMatchObject({ label: 'Tháng này', start: '2026-12-01', end: '2026-12-19', previousStart: '2026-11-01', previousEnd: '2026-11-19' })
  })

  it('phần trăm chênh lệch là null khi kỳ trước bằng 0', () => {
    expect(makeTrend(500, 0)).toEqual({ amount: 500, previousAmount: 0, changePercent: null })
    expect(makeTrend(50, 200).changePercent).toBe(-75)
  })
})

describe('Dashboard từ kho đơn chuẩn', () => {
  const now = new Date()
  const build = () => buildManagementDashboard({ now, orders: getOrderStore().orders, stock: getStockItems() })

  it('doanh thu hôm nay bằng tiền hàng của các đơn hoàn thành hôm nay; nháp và hủy không vào', () => {
    const today = toVietnamDateKey(now)
    const orders = getOrderStore().orders
    const doneToday = orders.filter((order) => order.status === 'HOAN_THANH' && order.events.some((event) => event.type === 'HOAN_THANH' && toVietnamDateKey(event.at) === today))
    const expected = doneToday.reduce((sum, order) => sum + order.goodsAmount, 0)
    expect(doneToday.length).toBeGreaterThan(0)
    // Có đơn nháp tạo hôm nay và đơn hủy: chúng không được cộng vào.
    expect(orders.some((order) => order.status === 'NHAP' && toVietnamDateKey(order.createdAt) === today)).toBe(true)
    expect(build().todayRevenue.amount).toBe(expected)
  })

  it('số đơn hôm nay = hoàn thành + nháp (không có đơn hủy); giao tận nơi + tại quầy = tổng', () => {
    const { todayOrders } = build()
    expect(todayOrders.total).toBe(todayOrders.completed + todayOrders.draft)
    expect(todayOrders.delivery + todayOrders.counter).toBe(todayOrders.total)
    expect(todayOrders.draft).toBeGreaterThan(0)
  })

  it('tồn và cảnh báo tồn thấp khớp tồn của kho đơn', () => {
    const data = build()
    const gas = getOrderStore().products.filter((product) => product.hasContainer)
    expect(data.stock.fullCylinders).toBe(gas.reduce((sum, product) => sum + product.stockFull, 0))
    expect(data.stock.emptyShells).toBe(gas.reduce((sum, product) => sum + (product.stockEmpty ?? 0), 0))
    expect(data.stock.belowMinimumCount).toBe(data.lowStock.length)
    expect(data.lowStock.every((item) => item.stock < item.minimum)).toBe(true)
  })

  it('đơn gần đây là 5 đơn mới nhất, kể cả nháp và hủy, mang đúng trạng thái và tổng tiền của đơn', () => {
    const data = build()
    expect(data.recentOrders).toHaveLength(5)
    for (const item of data.recentOrders) {
      const order = getOrderStore().orders.find((candidate) => candidate.id === item.orderId)!
      expect(item.status).toBe(order.status)
      expect(item.totalAmount).toBe(order.totalAmount)
    }
  })

  it('không có dữ liệu thì không có biểu đồ doanh thu', () => {
    expect(buildManagementDashboard({ now, orders: [], stock: [] }).revenue).toEqual({})
  })
})
