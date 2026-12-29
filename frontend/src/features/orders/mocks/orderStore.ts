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
  storeProfile: SharedStoreProfile
  products: Product[]
  customers: Customer[]
  deliveryPeople: DeliveryPerson[]
  orders: OrderDetail[]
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

export function resetOrderStore(): void {
  store = null
}
