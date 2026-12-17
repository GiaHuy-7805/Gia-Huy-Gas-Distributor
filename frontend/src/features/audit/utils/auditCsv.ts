import { formatDateTime, formatVnd } from '../../../shared/utils/format'
import { ROLE_LABELS } from '../../auth/types'
import { AUDIT_ACTION_LABELS, AUDIT_MODULE_LABELS, type AuditChange, type AuditLogEntry } from '../types'

export function formatAuditValue(value: AuditChange['newValue'], type: AuditChange['valueType']): string {
  if (value === null || value === undefined) return '—'
  if (type === 'money' && typeof value === 'number') return formatVnd(value)
  if (type === 'number' && typeof value === 'number') return new Intl.NumberFormat('vi-VN').format(value)
  return String(value)
}

/**
 * Ô bắt đầu bằng = + - @ hoặc ký tự điều khiển bị Excel hiểu là công thức; thêm dấu nháy đơn để vô hiệu hóa
 * (dữ liệu như mô tả/lý do do người dùng nhập nên không thể tin cậy).
 */
function neutralizeFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

function escapeCell(value: string): string {
  const safe = neutralizeFormula(value)
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const HEADER = ['Thời gian', 'Người thao tác', 'Vai trò', 'Module', 'Hành động', 'Đối tượng', 'Mã đối tượng', 'Mô tả', 'Lý do', 'Chi tiết thay đổi']

export function buildAuditCsv(entries: readonly AuditLogEntry[]): string {
  const rows = entries.map((entry) => [
    formatDateTime(entry.occurredAt),
    entry.actorName,
    ROLE_LABELS[entry.actorRole],
    AUDIT_MODULE_LABELS[entry.module],
    AUDIT_ACTION_LABELS[entry.action],
    entry.targetType,
    entry.targetCode,
    entry.description,
    entry.reason ?? '',
    entry.changes
      .map((change) => `${change.label}: ${formatAuditValue(change.oldValue, change.valueType)} → ${formatAuditValue(change.newValue, change.valueType)}`)
      .join('; '),
  ])
  return [HEADER, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n')
}

/** Tải CSV về máy. BOM UTF-8 để Excel đọc đúng tiếng Việt. */
export function downloadCsv(filename: string, content: string): void {
  const blob = new Blob(['\uFEFF', content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
