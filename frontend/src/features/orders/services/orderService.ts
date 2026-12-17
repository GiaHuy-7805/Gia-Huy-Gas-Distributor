import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import type { Customer, OrderConfig, Product, Shipper, SubmitOrderRequest, SubmittedOrder } from '../types'
import { createMockOrderService } from './orderMockAdapter'

/**
 * Ranh giới dữ liệu cho Tạo đơn. Backend CHƯA có API đơn hàng, nên đây là hợp đồng đề xuất:
 * khi API xuất hiện, hiện thực `live` bên dưới và đối chiếu từng chữ ký với Swagger.
 */
export interface OrderService {
  /** Danh mục hình thức thanh toán và mức cọc vỏ (BR-27). */
  getOrderConfig(): Promise<OrderConfig>
  /** Tìm theo mã, tên, số điện thoại. Query rỗng trả danh sách gần đây. */
  searchCustomers(query: string): Promise<Customer[]>
  /** Tìm theo tên, mã, loại, thương hiệu. Trả cả hàng hết tồn để giao diện biết đã ẩn bao nhiêu. */
  searchProducts(query: string): Promise<Product[]>
  /** Chỉ nhân viên giao hàng đang làm (BR-26). */
  listActiveShippers(): Promise<Shipper[]>
  /** Tạo và hoàn thành đơn (BR-17). Backend kiểm tra lại tồn, hạn mức và quyền, rồi tính tiền. */
  submitOrder(request: SubmitOrderRequest): Promise<SubmittedOrder>
}

export const orderService: OrderService = selectAdapter<OrderService>({
  mock: createMockOrderService(),
  live: createUnavailableAdapter<OrderService>('orderService', 'API đơn hàng chưa có trong backend nên chưa thể lập đơn thật.'),
})
