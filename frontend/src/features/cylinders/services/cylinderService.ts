import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import type { ViewerIdentity } from '../../auth/types'
import { mockCylinderService } from './mockCylinderService'
import type {
  CreateShellStatusInput, DebtCustomerQuery, DebtCustomerSummary, DepositListQuery, DepositPage, PageResult,
  RefundDepositInput, ShellDebt, ShellDeposit, ShellStatus, UpdateShellStatusInput,
} from '../types'

/**
 * Ranh giới dữ liệu cho Vỏ bình. Backend CHƯA có API vỏ/cọc (chỉ có /api/auth/*) nên chưa có endpoint để nối.
 * `viewer` chỉ phục vụ mock mô phỏng phạm vi; với API thật backend tự suy ra từ token.
 * Mọi thao tác ghi (thu hồi, hoàn cọc, đổi danh mục) do backend thực hiện trọn vẹn: giảm nợ vỏ + tăng vỏ rỗng
 * trong kho, ghi nhật ký (BR-24); frontend không tự tính tồn kho.
 */
export interface CylinderService {
  listDebtCustomers(query: DebtCustomerQuery, viewer: ViewerIdentity): Promise<PageResult<DebtCustomerSummary>>
  /** Các khoản nợ vỏ còn nợ trong phạm vi của người xem, dùng cho form thu hồi. */
  listOpenDebts(viewer: ViewerIdentity): Promise<readonly ShellDebt[]>

  listDeposits(query: DepositListQuery, viewer: ViewerIdentity): Promise<DepositPage>
  listHoldingDeposits(viewer: ViewerIdentity): Promise<readonly ShellDeposit[]>
  getRefundMethods(viewer: ViewerIdentity): Promise<readonly string[]>
  refundDeposit(input: RefundDepositInput, viewer: ViewerIdentity): Promise<ShellDeposit>

  listStatuses(viewer: ViewerIdentity): Promise<readonly ShellStatus[]>
  createStatus(input: CreateShellStatusInput, viewer: ViewerIdentity): Promise<ShellStatus>
  updateStatus(code: string, input: UpdateShellStatusInput, viewer: ViewerIdentity): Promise<ShellStatus>
}

export const cylinderService: CylinderService = selectAdapter<CylinderService>({
  mock: mockCylinderService,
  live: createUnavailableAdapter<CylinderService>('cylinderService', 'Backend chưa có API vỏ bình và cọc vỏ.'),
})