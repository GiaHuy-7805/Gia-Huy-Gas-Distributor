import type { PaperSize, SettingsTabId } from './types'

export const SETTINGS_TABS: readonly { id: SettingsTabId; label: string }[] = [
  { id: 'store', label: 'Cửa hàng' },
  { id: 'prices', label: 'Bảng giá' },
  { id: 'delivery', label: 'Người giao hàng' },
  { id: 'parameters', label: 'Thông số hệ thống' },
  { id: 'catalogs', label: 'Danh mục' },
]

export function parseTabId(value: string | null): SettingsTabId {
  const id = value === 'staff' ? 'delivery' : value
  return SETTINGS_TABS.find((tab) => tab.id === id)?.id ?? 'store'
}

export const PAPER_SIZE_OPTIONS: readonly { value: PaperSize; label: string; widthMm: number }[] = [
  { value: 'K80', label: 'K80 · cuộn nhiệt 80 mm', widthMm: 80 },
  { value: 'K58', label: 'K58 · cuộn nhiệt 58 mm', widthMm: 58 },
  { value: 'A5', label: 'A5 · giấy rời', widthMm: 148 },
  { value: 'A4', label: 'A4 · giấy rời', widthMm: 210 },
]

export const MAX_DEBT_CYCLE_DAYS = 30
