import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import type { ViewerIdentity } from '../../auth/types'
import type { StaffRef } from '../../orders/types'
import { mockInvoiceService } from './mockInvoiceService'
import type { InvoiceDetail, InvoiceListQuery, InvoiceSummary, PageResult, ProvisionalInvoice } from '../types'

/**
 * Ranh giới dữ liệu cho Hóa đơn. Backend CHƯA có API hóa đơn và chưa có API xuất PDF, nên chưa có endpoint để nối.
 * Hóa đơn chỉ đọc: không có thao tác sửa (BR-20). `viewer` chỉ phục vụ mock mô phỏng phạm vi;
 * với API thật backend tự suy ra từ token (SHIPPER chỉ thấy hóa đơn của đơn mình giao).
 */
export interface InvoiceService {
  list(query: InvoiceListQuery, viewer: ViewerIdentity): Promise<PageResult<InvoiceSummary>>
  get(invoiceId: string, viewer: ViewerIdentity): Promise<InvoiceDetail>
  /** Hóa đơn TẠM TÍNH của một đơn nháp (chưa có số/ngày phát hành). Đơn đã hoàn thành dùng `get` với hóa đơn chính thức. */
  getProvisionalForOrder(orderId: string, viewer: ViewerIdentity): Promise<ProvisionalInvoice>
  /** Danh sách người bán để lọc (gồm cả nhân viên đã nghỉ vì còn lịch sử). */
  listSellers(viewer: ViewerIdentity): Promise<readonly StaffRef[]>
}

export const invoiceService: InvoiceService = selectAdapter<InvoiceService>({
  mock: mockInvoiceService,
  live: createUnavailableAdapter<InvoiceService>('invoiceService', 'Backend chưa có API hóa đơn.'),
})
