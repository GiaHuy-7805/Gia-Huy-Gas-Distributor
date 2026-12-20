import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import type { CustomerGroup, DebtReport, InventoryReport, ReportFilter, RevenueReport } from '../types'

/**
 * Ranh giới dữ liệu của module Báo cáo. Backend hiện CHƯA có API báo cáo (chỉ có /api/auth/*),
 * nên adapter thật báo `NOT_IMPLEMENTED`. Giao diện không tự tính doanh thu/tồn/nợ.
 */
export interface ReportService {
  /** UC-21 · BR-23: doanh thu theo ngày/tuần/tháng kèm so sánh kỳ trước. */
  revenue(filter: ReportFilter): Promise<RevenueReport>
  /** UC-20 · BR-22: tồn hiện tại và mặt hàng dưới mức tối thiểu. Không phụ thuộc khoảng ngày. */
  inventory(): Promise<InventoryReport>
  /** Công nợ tại thời điểm hiện tại, theo nhóm khách. Không phụ thuộc khoảng ngày. */
  debt(group: CustomerGroup | 'ALL'): Promise<DebtReport>
}

/** Mock được nạp động nên dữ liệu mô phỏng không nằm trong bản chạy thật. */
const loadMock = () => import('../mocks/mockReportService').then((module) => module.mockReportService)

const lazyMockReportService: ReportService = {
  revenue: async (filter) => (await loadMock()).revenue(filter),
  inventory: async () => (await loadMock()).inventory(),
  debt: async (group) => (await loadMock()).debt(group),
}

export const reportService: ReportService = selectAdapter<ReportService>({
  mock: lazyMockReportService,
  live: createUnavailableAdapter<ReportService>(
    'reportService',
    'Backend chưa có API báo cáo (hiện chỉ có /api/auth/*). Đặt VITE_USE_MOCK=true để xem giao diện với dữ liệu demo.',
  ),
})
