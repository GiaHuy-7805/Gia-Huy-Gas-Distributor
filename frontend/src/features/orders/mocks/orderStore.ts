import { SEED_SAMPLE_DATA } from '../../../shared/config/seedData'
import type { Customer, DeliveryPerson, OrderConfig, OrderDetail, Product } from '../types'
import { buildMockOrders } from './mockOrders'
import { buildSeedConfig, buildSeedCustomers, buildSeedDeliveryPeople, buildSeedProducts } from './orderMockData'

/**
 * KHO MOCK DUY NHẤT của đơn hàng. Trước đây có hai kho tách rời: một cho màn Tạo đơn (khách, sản phẩm, tồn riêng)
 * và một cho Danh sách/Chi tiết đơn (khách, sản phẩm, người giao riêng, mã khác nhau). Nay cả hai cùng đọc và ghi
 * vào đây, nên đơn vừa tạo hiện ngay trong Danh sách đơn, và khách/sản phẩm/người giao là cùng một danh sách.
 *
 * Dữ liệu nằm trong bộ nhớ: tải lại trang là mất dữ liệu đã nhập. Danh mục hàng và người giao được giữ để lên đơn được.
 */
export interface OrderStore {
  config: OrderConfig
  products: Product[]
  customers: Customer[]
  /** NGUỒN DUY NHẤT của danh sách người giao (DeliveryPerson). Đơn lưu ảnh chụp {id, fullName} từ đây. */
  deliveryPeople: DeliveryPerson[]
  orders: OrderDetail[]
  /** Bộ đếm id demo cho bản ghi tạo trong phiên (ví dụ người giao mới). */
  sequence: number
}

let store: OrderStore | null = null

function build(): OrderStore {
  const config = buildSeedConfig()
  const products = SEED_SAMPLE_DATA
    ? buildSeedProducts()
    : buildSeedProducts().map((product) => ({ ...product, stockFull: 0, stockEmpty: 0 }))
  const customers = SEED_SAMPLE_DATA ? buildSeedCustomers() : []
  const deliveryPeople = buildSeedDeliveryPeople()
  const orders = SEED_SAMPLE_DATA ? buildMockOrders({ customers, products, deliveryPeople, pricing: config.shellPricing }) : []
  return { config, products, customers, deliveryPeople, orders, sequence: 0 }
}

export function getOrderStore(): OrderStore {
  return (store ??= build())
}

/** Đưa kho về dữ liệu mẫu ban đầu (dùng cho test). */
export function resetOrderStore(): void {
  store = null
}
