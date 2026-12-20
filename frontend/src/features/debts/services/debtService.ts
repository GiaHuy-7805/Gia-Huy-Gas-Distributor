import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import type { Page } from '../../../shared/api/types'
import { mockDebtService } from '../mocks/mockDebtService'
import type {
  DebtReminders,
  DebtSummary,
  DebtSummaryQuery,
  PaymentInput,
  PaymentMethod,
  ReceivableDetail,
  ReceivableQuery,
  ReceivableSummary,
} from '../types'

/**
 * Ranh giới dữ liệu của module Công nợ. Backend hiện CHƯA có API công nợ/thanh toán (chỉ có /api/auth/*),
 * nên adapter thật báo `NOT_IMPLEMENTED` (không dùng dữ liệu mock ở chế độ Live). Không có thao tác sửa/xóa thanh toán vì docs chưa quy định.
 * Ở chế độ Mock, khoản nợ được dẫn xuất từ đơn hàng (kho chuẩn của Đơn hàng), không có kho công nợ riêng.
 * `actorId` của `recordPayment` chỉ phục vụ mock: backend thật lấy người thu từ token.
 */
export interface DebtService {
  summary(query: DebtSummaryQuery): Promise<DebtSummary>
  list(query: ReceivableQuery): Promise<Page<ReceivableSummary>>
  get(receivableId: string): Promise<ReceivableDetail>
  /** Ghi nhận thanh toán gắn với kỳ/đơn; hỗ trợ thanh toán một phần (BR-13). Trả khoản nợ đã cập nhật. */
  recordPayment(receivableId: string, input: PaymentInput, actorId?: string): Promise<ReceivableDetail>
  /** Danh mục hình thức thu nợ. Hiện chỉ có tiền mặt; chuyển khoản để giai đoạn sau. */
  listPaymentMethods(): Promise<PaymentMethod[]>
  /** UC-18 · BR-14: khoản nợ đến hạn/quá hạn để nhắc trong ứng dụng (không gửi email/SMS). */
  reminders(): Promise<DebtReminders>
}

export const debtService: DebtService = selectAdapter<DebtService>({
  mock: mockDebtService,
  live: createUnavailableAdapter<DebtService>(
    'debtService',
    'Backend chưa có API công nợ và thanh toán (hiện chỉ có /api/auth/*). Đặt VITE_USE_MOCK=true để xem giao diện với dữ liệu demo.',
  ),
})
