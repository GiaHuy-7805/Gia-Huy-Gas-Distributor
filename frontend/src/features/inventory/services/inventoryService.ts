import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import { mockInventoryService } from '../mocks/inventoryMock'
import type { AdjustStockInput, InventoryOverview, MovementPage, MovementQuery, ReceiveStockInput, StockMovement } from '../types'

/**
 * Ranh giới dữ liệu cho module Kho (UC-07, UC-08, UC-20). Backend CHƯA có API kho và tài liệu chưa định nghĩa endpoint,
 * nên adapter thật chưa tồn tại. Backend là nơi kiểm tra cuối: tồn không âm (BR-04), quyền nhập/điều chỉnh,
 * người thực hiện lấy từ token. Mọi thay đổi tồn đều tạo dòng phát sinh (BR-03); không có API "ghi đè tồn hiện tại".
 */
export interface InventoryService {
  /** Tồn hiện tại của mọi sản phẩm (bình đầy / vỏ rỗng tách riêng với hàng có vỏ). */
  getOverview(signal?: AbortSignal): Promise<InventoryOverview>
  /** Lịch sử phát sinh, mới nhất trước. */
  listMovements(query: MovementQuery, signal?: AbortSignal): Promise<MovementPage>
  /** Nhập kho: mỗi dòng sinh một phát sinh `NHAP` làm tăng bình đầy / số lượng. */
  receiveStock(input: ReceiveStockInput): Promise<readonly StockMovement[]>
  /** Điều chỉnh kho: sinh một phát sinh `DIEU_CHINH` có lý do. */
  adjustStock(input: AdjustStockInput): Promise<StockMovement>
}

export const inventoryService: InventoryService = selectAdapter<InventoryService>({
  mock: mockInventoryService,
  live: createUnavailableAdapter<InventoryService>(
    'inventoryService',
    'Backend chưa có API kho. Bật VITE_USE_MOCK=true để xem dữ liệu demo.',
  ),
})
