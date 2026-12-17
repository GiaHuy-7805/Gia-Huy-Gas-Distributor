import type { Page } from '../../../shared/api/types'
import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import { mockCustomerService } from '../mocks/mockCustomerService'
import type {
  AgreedPrice,
  AgreedPriceInput,
  CustomerCreateInput,
  CustomerDetail,
  CustomerInput,
  CustomerListQuery,
  CustomerStatus,
  CustomerSummary,
  ProductRef,
} from '../types'

/**
 * Ranh giới dữ liệu của module Khách hàng. Giao diện chỉ gọi interface này.
 * Backend hiện CHƯA có API khách hàng (chỉ có /api/auth/*), nên adapter thật báo `NOT_IMPLEMENTED`.
 */
export interface CustomerService {
  list(query: CustomerListQuery): Promise<Page<CustomerSummary>>
  get(customerId: string): Promise<CustomerDetail>
  create(input: CustomerCreateInput): Promise<CustomerDetail>
  /** Sửa hồ sơ và điều khoản công nợ. Không đổi nhóm, không sửa vỏ ghi nhận ban đầu, không sửa snapshot đơn cũ. */
  update(customerId: string, input: CustomerInput): Promise<CustomerDetail>
  /** Ngừng/mở lại giao dịch. Không có thao tác xóa cứng khách (quy tắc xóa chưa được định nghĩa). */
  setStatus(customerId: string, status: CustomerStatus): Promise<CustomerDetail>
  /** Thêm giá thỏa thuận mới kèm ngày áp dụng; giá cũ được giữ trong lịch sử (BR-25). Trả danh sách đã cập nhật. */
  addAgreedPrice(customerId: string, input: AgreedPriceInput): Promise<AgreedPrice[]>
  /** Kết thúc hiệu lực bằng cách đặt ngày hết hiệu lực; không xóa dòng giá. */
  endAgreedPrice(customerId: string, priceId: string, endDate: string): Promise<AgreedPrice[]>
  /** Sản phẩm để chọn khi đặt giá thỏa thuận. Tạm thời; sẽ lấy từ service Sản phẩm. */
  listProducts(): Promise<ProductRef[]>
}

export const customerService: CustomerService = selectAdapter<CustomerService>({
  mock: mockCustomerService,
  live: createUnavailableAdapter<CustomerService>(
    'customerService',
    'Backend chưa có API khách hàng (hiện chỉ có /api/auth/*). Đặt VITE_USE_MOCK=true để xem giao diện với dữ liệu demo.',
  ),
})
