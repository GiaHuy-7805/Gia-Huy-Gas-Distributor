import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import type { ViewerIdentity } from '../../auth/types'
import { mockCylinderService } from './mockCylinderService'
import type {
  DebtCustomerQuery, DebtCustomerSummary, DepositListQuery, DepositPage, PageResult, RefundDepositInput, ShellDeposit,
} from '../types'

/**
 * Ranh giới dữ liệu cho Vỏ bình. Backend CHƯA có API vỏ/cọc (chỉ có /api/auth/*) nên chưa có endpoint để nối.
 * Số vỏ đang mượn chỉ để THEO DÕI (suy từ đơn); việc thu lại vỏ mượn làm ở Danh sách đơn qua `orderRecordsService.returnShell`,
 * trang này không có thao tác ghi riêng cho nợ vỏ. Hoàn cọc chỉ cho dữ liệu cũ. `viewer` chỉ phục vụ mock kiểm tra quyền;
 * với API thật backend tự suy ra từ token.
 */
export interface CylinderService {
  listDebtCustomers(query: DebtCustomerQuery, viewer: ViewerIdentity): Promise<PageResult<DebtCustomerSummary>>
  listDeposits(query: DepositListQuery, viewer: ViewerIdentity): Promise<DepositPage>
  listHoldingDeposits(viewer: ViewerIdentity): Promise<readonly ShellDeposit[]>
  getRefundMethods(viewer: ViewerIdentity): Promise<readonly string[]>
  refundDeposit(input: RefundDepositInput, viewer: ViewerIdentity): Promise<ShellDeposit>
}

export const cylinderService: CylinderService = selectAdapter<CylinderService>({
  mock: mockCylinderService,
  live: createUnavailableAdapter<CylinderService>('cylinderService', 'Backend chưa có API vỏ bình và cọc vỏ.'),
})