import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import type {
  CatalogsPayload,
  EditableCatalogs,
  PriceHistory,
  ProductPriceRow,
  SchedulePriceInput,
  StaffSummary,
  StoreProfile,
  SystemParameters,
} from '../types'
import { createMockSettingsService } from '../mocks/settingsMock'

/**
 * Ranh giới dữ liệu cho module Cài đặt. Mọi lệnh ghi (save*, schedulePrice) phải được backend lưu
 * VÀ ghi nhật ký (giá trị cũ, mới, người đổi) theo BR-27; thay đổi chỉ áp dụng cho giao dịch từ lúc đổi (BR-28).
 */
export interface SettingsService {
  getStoreProfile(): Promise<StoreProfile>
  saveStoreProfile(profile: StoreProfile): Promise<StoreProfile>

  listProductPrices(): Promise<ProductPriceRow[]>
  getPriceHistory(productId: string): Promise<PriceHistory>
  /** Đặt giá mới kèm ngày áp dụng; KHÔNG ghi đè giá cũ (BR-25). */
  schedulePrice(productId: string, input: SchedulePriceInput): Promise<ProductPriceRow>

  /** Chỉ đọc: quản lý đầy đủ ở trang Người dùng (WF-04a). */
  listStaff(): Promise<StaffSummary[]>

  getSystemParameters(): Promise<SystemParameters>
  saveSystemParameters(parameters: SystemParameters): Promise<SystemParameters>

  getCatalogs(): Promise<CatalogsPayload>
  saveCatalogs(editable: EditableCatalogs): Promise<CatalogsPayload>
}

/** Live: backend chưa có API cài đặt (chỉ có /api/auth/*), nên mọi lời gọi báo `NOT_IMPLEMENTED`, không trả dữ liệu giả. */
export const settingsService: SettingsService = selectAdapter<SettingsService>({
  mock: createMockSettingsService(),
  live: createUnavailableAdapter<SettingsService>('settingsService', 'Backend chưa có API cài đặt hệ thống. Bật VITE_USE_MOCK=true để xem bản demo.'),
})
