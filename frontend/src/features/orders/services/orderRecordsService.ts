import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import { mockOrderService } from './mockOrderService'

/** Tra cứu, hoàn thành, hủy đơn. Luồng TẠO đơn nằm ở `orderService.ts`. */
export type OrderRecordsService = typeof mockOrderService

export const orderRecordsService = selectAdapter<OrderRecordsService>({
  mock: mockOrderService,
  live: createUnavailableAdapter<OrderRecordsService>('orderRecordsService', 'Backend chưa có API đơn hàng.'),
})
