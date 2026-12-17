import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import type {
  CatalogData, CreateProductInput, ProductDetail, ProductListQuery, ProductListResult, ProductStatus, SchedulePriceInput,
  UpdateProductInput,
} from '../types'
import { createMockProductService } from './productMockAdapter'

/**
 * Ranh giới dữ liệu cho Sản phẩm. Backend CHƯA có API sản phẩm: đây là hợp đồng đề xuất, cần đối chiếu
 * với Swagger khi có. Mọi lỗi nghiệp vụ trả về ApiError; lỗi từng trường nằm trong `fieldErrors`.
 */
export interface ProductService {
  /** Loại hàng, thương hiệu, mức tồn tối thiểu mặc định. CRUD loại/thương hiệu thuộc module WF-05, không làm ở đây. */
  getCatalog(): Promise<CatalogData>
  listProducts(query: ProductListQuery): Promise<ProductListResult>
  getProduct(productId: string): Promise<ProductDetail>
  createProduct(input: CreateProductInput): Promise<ProductDetail>
  updateProduct(productId: string, input: UpdateProductInput): Promise<ProductDetail>
  setProductStatus(productId: string, status: ProductStatus): Promise<ProductDetail>
  /** Thêm một mức giá mới có ngày hiệu lực; không ghi đè mức cũ (BR-25). Chỉ ADMIN. */
  schedulePrice(productId: string, input: SchedulePriceInput): Promise<ProductDetail>
  /** Chỉ cho sản phẩm chưa có giao dịch; ngược lại backend từ chối (ưu tiên ngừng kinh doanh). Chỉ ADMIN. */
  deleteProduct(productId: string): Promise<void>
}

export const productService: ProductService = selectAdapter<ProductService>({
  mock: createMockProductService(),
  live: createUnavailableAdapter<ProductService>('productService', 'API sản phẩm chưa có trong backend nên chưa thể quản lý sản phẩm thật.'),
})
