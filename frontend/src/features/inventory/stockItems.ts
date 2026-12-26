import type { Product } from '../orders/types'
import type { InventoryItem, StockCategory } from './types'

/**
 * Mức tồn tối thiểu mặc định theo loại hàng (BR-22), áp dụng cho bình đầy / số lượng hàng.
 *
 * OPEN QUESTION / CROSS-SCOPE: nguồn chuẩn là `minStockByCategory` ở Cài đặt (Task 03 sở hữu `settings/**`). Giá trị dưới đây
 * chép đúng mặc định của Cài đặt (Gas lớn 20, Gas nhỏ 15, Gạo 10, Nước 10) để Kho, Dashboard và Báo cáo dùng CÙNG một ngưỡng.
 * Khi Cài đặt có service đọc mức tối thiểu ổn định, nối vào đây và xóa bảng này.
 */
export const DEFAULT_MIN_STOCK: Readonly<Record<StockCategory, number>> = {
  GAS_LON: 20,
  GAS_NHO: 15,
  GAO: 10,
  NUOC: 10,
  BEP_GAS: 3,
  LINH_KIEN_BEP: 10,
}

/**
 * Một dòng tồn kho dẫn xuất từ sản phẩm của kho đơn chuẩn. Tồn bình đầy / số lượng là `stockFull`; vỏ rỗng là `stockEmpty`
 * (chỉ có với sản phẩm có vỏ). Không có bản sao tồn nào khác: Kho, Tạo đơn, Dashboard và Báo cáo đều đọc cùng giá trị.
 */
export function inventoryItemOf(product: Product): InventoryItem {
  return {
    productId: product.id,
    name: product.name,
    brand: product.brand,
    category: product.category,
    unit: product.unit,
    hasShell: product.hasContainer,
    minStock: DEFAULT_MIN_STOCK[product.category],
    fullQuantity: product.stockFull,
    emptyShells: product.hasContainer ? (product.stockEmpty ?? 0) : null,
  }
}
