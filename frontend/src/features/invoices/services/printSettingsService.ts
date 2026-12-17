import { createUnavailableAdapter, selectAdapter } from '../../../shared/api/serviceAdapter'
import type { PrintSettings } from '../types'

/** Cấu hình in lấy từ Cài đặt (UC-29). Backend chưa có API Cài đặt; khi gọi lỗi, giao diện dùng khổ mặc định. */
export interface PrintSettingsService {
  get(): Promise<PrintSettings>
}

export const printSettingsService: PrintSettingsService = selectAdapter<PrintSettingsService>({
  // Giá trị demo; khác khổ mặc định để thấy rõ cấu hình có tác dụng.
  mock: { get: async () => ({ paperSize: 'A5' }) },
  live: createUnavailableAdapter<PrintSettingsService>('printSettingsService', 'Backend chưa có API Cài đặt.'),
})
