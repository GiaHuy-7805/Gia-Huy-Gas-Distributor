/**
 * Kiểu dữ liệu module Sản phẩm (UC-04). Nguồn: BR-01, BR-02, BR-04, BR-22, BR-25 và ma trận phân quyền.
 *
 * LƯU Ý: backend CHƯA có API sản phẩm. Các interface này là HỢP ĐỒNG ĐỀ XUẤT phía frontend và cần
 * đối chiếu với Swagger khi API xuất hiện. Tên trạng thái `DANG_KINH_DOANH`/`NGUNG_KINH_DOANH` là
 * giả định đặt theo quy ước của các trạng thái khác (DANG_LAM/DA_NGHI) — cần xác nhận.
 */

export type ProductStatus = 'DANG_KINH_DOANH' | 'NGUNG_KINH_DOANH'

/** BR-01: loại hàng do ADMIN tạo bằng CRUD (WF-05), nên là dữ liệu chứ không phải enum cố định. */
export interface CatalogCategory {
  id: string
  code: string
  name: string
}

/** BR-01: thương hiệu do ADMIN tạo bằng CRUD (WF-05). */
export interface CatalogBrand {
  id: string
  name: string
}

export interface CatalogData {
  categories: readonly CatalogCategory[]
  brands: readonly CatalogBrand[]
  /** BR-27: mức tồn tối thiểu mặc định theo loại hàng (khóa = id loại). */
  defaultMinStockByCategory: Readonly<Record<string, number>>
}

/** Một mức giá trong lịch sử giá (BR-25). Không bao giờ bị ghi đè hay xóa. */
export interface PriceEntry {
  id: string
  /** VND số nguyên. */
  price: number
  /** Ngày bắt đầu áp dụng `yyyy-MM-dd` theo giờ Việt Nam. */
  validFrom: string
  createdAt: string
  createdBy: string
  note: string
}

export type PriceEntryState = 'CURRENT' | 'SCHEDULED' | 'EXPIRED'

/** Tồn kho chỉ ĐỌC ở trang sản phẩm: nhập/điều chỉnh làm ở Kho (BR-03). */
export interface StockSummary {
  /** Bình đầy (hoặc số lượng hàng thường). */
  full: number
  /** Vỏ rỗng; `null` với sản phẩm không có vỏ. */
  empty: number | null
}

export interface ProductSummary {
  id: string
  code: string
  name: string
  categoryId: string
  categoryName: string
  brandId: string
  brandName: string
  unit: string
  /** `co_vo` (BR-02). */
  hasContainer: boolean
  status: ProductStatus
  /** Giá mặc định đang áp dụng hôm nay; `null` nếu chưa có giá nào có hiệu lực. */
  currentPrice: number | null
  /** Mức giá sắp áp dụng gần nhất (đã lên lịch). */
  nextPrice: { price: number; validFrom: string } | null
  /** Mức tồn tối thiểu riêng của sản phẩm; `null` = dùng mặc định theo loại hàng. */
  minStock: number | null
  /** Mức tồn tối thiểu đang hiệu lực sau khi áp mặc định theo loại; `null` nếu không có. */
  effectiveMinStock: number | null
  /** Đường dẫn ảnh sản phẩm (URL, `/images/products/...` hoặc ảnh tải lên). */
  imageUrl?: string | null
}

export interface ProductDetail extends ProductSummary {
  description: string
  priceHistory: readonly PriceEntry[]
  stock: StockSummary
  /** Đã có giao dịch (đơn, nhập kho, vỏ…): không được xóa, khóa mã và cờ `co_vo` để giữ lịch sử. */
  hasTransactions: boolean
  createdAt: string
  updatedAt: string
}

/* ---------------------------- Truy vấn danh sách ---------------------------- */

export const PRODUCT_SORT_KEYS = ['code', 'name', 'category', 'brand', 'unit', 'hasContainer', 'price', 'minStock', 'status'] as const
export type ProductSortKey = (typeof PRODUCT_SORT_KEYS)[number]
export type SortDirection = 'asc' | 'desc'

export const PRODUCT_PAGE_SIZES = [10, 20, 50] as const

export interface ProductListQuery {
  /** Tìm theo mã hoặc tên (không phân biệt hoa thường và dấu). */
  q: string
  categoryId: string
  brandId: string
  container: 'ALL' | 'YES' | 'NO'
  status: 'ALL' | ProductStatus
  sort: ProductSortKey
  dir: SortDirection
  page: number
  pageSize: number
}

export interface ProductListResult {
  items: readonly ProductSummary[]
  total: number
  /** Trang thực tế sau khi giới hạn trong phạm vi hợp lệ. */
  page: number
  pageSize: number
}

/* ------------------------------- Biểu mẫu ---------------------------------- */

export interface ProductFormValues {
  code: string
  name: string
  categoryId: string
  brandId: string
  description: string
  imageUrl: string
  unit: string
  hasContainer: boolean
  /** Chuỗi để gõ được ô trống; rỗng = dùng mặc định theo loại. */
  minStock: string
  status: ProductStatus
  /** Chỉ dùng khi tạo mới và người dùng có quyền đặt giá. */
  initialPrice: string
  priceStartDate: string
}

export type ProductFieldErrors = Partial<Record<keyof ProductFormValues, string>>

export interface CreateProductInput {
  code: string
  name: string
  categoryId: string
  brandId: string
  description: string
  imageUrl?: string | null
  unit: string
  hasContainer: boolean
  /** `undefined` = người dùng không có quyền đặt mức này, backend giữ giá trị mặc định. */
  minStock?: number | null
  status: ProductStatus
  /** Chỉ gửi khi người dùng có quyền đặt giá (ADMIN). */
  initialPrice?: { price: number; validFrom: string }
}

/** Cập nhật thông tin sản phẩm. KHÔNG chứa giá: đổi giá đi qua `schedulePrice` để giữ lịch sử (BR-25). */
export type UpdateProductInput = Omit<CreateProductInput, 'initialPrice'>

export interface SchedulePriceInput {
  price: number
  validFrom: string
  note: string
}
