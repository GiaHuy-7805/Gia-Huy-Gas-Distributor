import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import type { CreateDraftOrderRequest, Customer, OrderConfig, OrderDetail, OrderViewer, Product } from '../types'
import { createMockOrderService } from './orderMockAdapter'

/**
 * Ranh giới dữ liệu cho Tạo đơn. Backend CHƯA có API đơn hàng, nên đây là hợp đồng đề xuất:
 * khi API xuất hiện, hiện thực `live` bên dưới và đối chiếu từng chữ ký với Swagger.
 */
export interface OrderService {
  /** Cấu hình giá vỏ (8 ô) lấy từ Cài đặt. */
  getOrderConfig(): Promise<OrderConfig>
  /** Tìm theo mã, tên, số điện thoại. Query rỗng trả danh sách gần đây. */
  searchCustomers(query: string): Promise<Customer[]>
  /** Tìm theo tên, mã, loại, thương hiệu. Trả cả hàng hết tồn để giao diện biết đã ẩn bao nhiêu. */
  searchProducts(query: string): Promise<Product[]>
  /**
   * Tạo ĐƠN NHÁP. Trả về đúng đơn đã lưu (status NHAP, chưa thanh toán, chưa có hóa đơn chính thức), không phải
   * kết quả "hoàn thành". Không kiểm tra hạn mức nợ, không ghi thanh toán, không phát sinh công nợ.
   * Chỉ ADMIN/MANAGER được tạo. Người giao được gán sau ở Danh sách đơn, không gán ở đây.
   */
  createDraftOrder(request: CreateDraftOrderRequest, viewer: OrderViewer): Promise<OrderDetail>
}

export const orderService: OrderService = selectAdapter<OrderService>({
  mock: createMockOrderService(),
  live: createUnavailableAdapter<OrderService>('orderService', 'API đơn hàng chưa có trong backend nên chưa thể lập đơn thật.'),
})
