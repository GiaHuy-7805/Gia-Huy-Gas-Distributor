/** Loại hàng theo BR-01. Chỉ Gas có vỏ thu hồi (BR-02). */
export type StockCategory = 'GAS_LON' | 'GAS_NHO' | 'GAO' | 'NUOC' | 'BEP_GAS' | 'LINH_KIEN_BEP'

export const CATEGORY_LABELS: Record<StockCategory, string> = {
  GAS_LON: 'Gas lớn',
  GAS_NHO: 'Gas nhỏ',
  GAO: 'Gạo',
  NUOC: 'Nước',
  BEP_GAS: 'Bếp gas',
  LINH_KIEN_BEP: 'Linh kiện bếp',
}

export const CATEGORY_ORDER: readonly StockCategory[] = ['GAS_LON', 'GAS_NHO', 'GAO', 'NUOC', 'BEP_GAS', 'LINH_KIEN_BEP']

/** Sản phẩm và tồn hiện tại. Tồn là kết quả cộng dồn từ lịch sử phát sinh (BR-03), không phải số sửa tay. */
export interface InventoryItem {
  productId: string
  name: string
  brand: string
  category: StockCategory
  unit: string
  /** Cờ `co_vo` (BR-02). Có vỏ: tồn tách bình đầy / vỏ rỗng. */
  hasShell: boolean
  /** Mức tồn tối thiểu (BR-22, ADMIN cấu hình). Áp dụng cho bình đầy (hoặc số lượng với hàng không vỏ). */
  minStock: number
  /** Bình đầy, hoặc số lượng tồn với hàng không có vỏ. */
  fullQuantity: number
  /** Vỏ rỗng trong kho; `null` với hàng không có vỏ. */
  emptyShells: number | null
}

export interface InventoryOverview {
  items: readonly InventoryItem[]
}

/** Nhóm tồn bị tác động: bình đầy (hoặc số lượng) hay vỏ rỗng. */
export type StockBucket = 'FULL' | 'EMPTY'

/** Loại phát sinh. Mã là quy ước tạm của frontend/mock, chờ backend xác nhận. */
export type MovementType = 'NHAP' | 'BAN' | 'THU_HOI_VO' | 'DIEU_CHINH' | 'HUY_DON_HOAN_TON'

export const MOVEMENT_TYPES: readonly MovementType[] = ['NHAP', 'BAN', 'THU_HOI_VO', 'DIEU_CHINH', 'HUY_DON_HOAN_TON']

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  NHAP: 'Nhập kho',
  BAN: 'Bán (hoàn thành đơn)',
  THU_HOI_VO: 'Thu hồi vỏ',
  DIEU_CHINH: 'Điều chỉnh',
  HUY_DON_HOAN_TON: 'Hủy đơn hoàn tồn',
}

/** Một dòng lịch sử phát sinh. Chỉ thêm, không sửa, không xóa (BR-03). */
export interface StockMovement {
  id: string
  /** ISO-8601; hiển thị theo giờ Việt Nam. */
  occurredAt: string
  type: MovementType
  productId: string
  productName: string
  unit: string
  hasShell: boolean
  /** Thay đổi bình đầy (hoặc số lượng với hàng không vỏ); có dấu. */
  fullDelta: number
  /** Thay đổi vỏ rỗng; có dấu; 0 nếu không đổi hoặc không có vỏ. */
  emptyDelta: number
  /** Tồn sau phát sinh, nếu backend trả. */
  fullAfter?: number
  emptyAfter?: number | null
  actorName: string
  /** Đơn liên quan (bán, hủy đơn hoàn tồn). */
  orderCode: string | null
  /** Số chứng từ nhập hoặc tham chiếu khác. */
  reference: string | null
  /** Ngày ghi trên chứng từ nhập (`YYYY-MM-DD`), có thể khác ngày hệ thống ghi nhận. */
  documentDate: string | null
  /** Ghi chú hoặc lý do (bắt buộc với điều chỉnh). */
  note: string | null
}

export interface MovementQuery {
  productId?: string
  type?: MovementType
  /** `YYYY-MM-DD` giờ Việt Nam, gồm cả ngày này. */
  fromDate?: string
  toDate?: string
  page: number
  pageSize: number
}

export interface MovementPage {
  items: readonly StockMovement[]
  total: number
  page: number
  pageSize: number
}

export interface ReceiveLineInput {
  productId: string
  /** Số bình đầy (hàng có vỏ) hoặc số lượng hàng. Không có ô nhập vỏ rỗng. */
  quantity: number
}

/**
 * Phiếu nhập kho. Nguồn tài liệu chưa có trường giá nhập nên không đưa vào; người thực hiện do backend lấy từ token.
 */
export interface ReceiveStockInput {
  documentDate: string
  reference: string
  note: string
  lines: readonly ReceiveLineInput[]
  /**
   * Khóa chống ghi trùng: gửi lại CÙNG khóa (bấm đúp, thử lại sau lỗi mạng) không tạo thêm phát sinh, trả lại kết quả lần đầu.
   * Cùng khóa mà nội dung khác bị từ chối. Backend thật nhận khóa này qua header `Idempotency-Key`.
   */
  requestId?: string
}

export interface AdjustStockInput {
  productId: string
  bucket: StockBucket
  /** Lượng thay đổi có dấu, khác 0. */
  delta: number
  reason: string
  /** Khóa chống ghi trùng, cùng ý nghĩa với `ReceiveStockInput.requestId`. */
  requestId?: string
}
