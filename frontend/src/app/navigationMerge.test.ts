import { describe, expect, it } from 'vitest'
import { ROUTE_PATHS } from '../shared/config/paths'
import { MODULE_ROUTES } from './routes'

describe('menu sau khi gộp trang', () => {
  it('không còn mục riêng cho Tạo đơn mới, Hóa đơn, Công nợ, Vỏ bình', () => {
    const paths = MODULE_ROUTES.map((route) => route.path)
    for (const gone of [ROUTE_PATHS.orderCreate, ROUTE_PATHS.invoices, ROUTE_PATHS.debts, ROUTE_PATHS.containers]) expect(paths).not.toContain(gone)
    expect(paths).toContain(ROUTE_PATHS.orders)
    expect(paths).toContain(ROUTE_PATHS.customers)
  })

  it('mô tả trang Khách hàng không còn nhắc hạn mức nợ hay tiền cọc', () => {
    const customers = MODULE_ROUTES.find((route) => route.path === ROUTE_PATHS.customers)!
    expect(customers.description).not.toMatch(/hạn mức|cọc/i)
  })
})
