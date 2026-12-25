import { SEED_SAMPLE_DATA } from '../../../shared/config/seedData'
import {
  buildRealisticCustomers,
  buildRealisticDeliveryPeople,
  buildRealisticOrders,
  buildRealisticProducts,
} from '../../../shared/mocks/realisticDemoData'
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
export interface SharedStoreProfile {
  name: string
  address: string
  phone: string
  taxCode: string
  invoiceFooter: string
  paperSize: 'K58' | 'K80' | 'A5' | 'A4'
}

export interface OrderStore {
  config: OrderConfig
  /** Thông tin cửa hàng dùng chung giữa Cài đặt và Hóa đơn. */
  storeProfile: SharedStoreProfile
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
  const storeProfile: SharedStoreProfile = {
    name: 'Đại lý Gas Gia Huy',
    address: '18/1 Cầu Bè, phường Tây Nha Trang',
    phone: '0258 389 1018',
    taxCode: '',
    invoiceFooter: 'Cảm ơn quý khách. Hẹn gặp lại!',
    paperSize: 'A5',
  }
  if (SEED_SAMPLE_DATA) {
    const products = buildSeedProducts()
    const customers = buildSeedCustomers()
    const deliveryPeople = buildSeedDeliveryPeople()
    const orders = buildMockOrders({ customers, products, deliveryPeople, pricing: config.shellPricing })
    return { config, storeProfile, products, customers, deliveryPeople, orders, sequence: 0 }
  }
  const products: Product[] = buildRealisticProducts().map(({ brandId: _b, categoryId: _c, description: _d, oldPrice: _o, ...product }) => product)
  const customers = buildRealisticCustomers()
  const deliveryPeople = buildRealisticDeliveryPeople()
  const orders = buildRealisticOrders({ customers, products, deliveryPeople, pricing: config.shellPricing })
  return { config, storeProfile, products, customers, deliveryPeople, orders, sequence: 0 }
}

export function getOrderStore(): OrderStore {
  return (store ??= build())
}

/** Đưa kho về dữ liệu mẫu ban đầu (dùng cho test). */
export function resetOrderStore(): void {
  store = null
}
