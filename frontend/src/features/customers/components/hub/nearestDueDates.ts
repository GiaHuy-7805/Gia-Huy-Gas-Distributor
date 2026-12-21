import { debtService } from '../../../debts/services/debtService'
import type { ReceivableSummary } from '../../../debts/types'

/**
 * `CustomerService` chưa trả "hạn gần nhất" và `DebtService` chưa lọc theo khách, nên trang gộp lấy danh sách khoản nợ
 * qua service Công nợ rồi ghép theo `customerId`. Khi Backend có hợp đồng, thay hai hàm này bằng truy vấn đúng.
 */
const ALL_ROWS = 10_000

const listAll = async (q: string): Promise<readonly ReceivableSummary[]> =>
  (await debtService.list({ q, group: 'ALL', status: 'ALL', dueFrom: null, dueTo: null, page: 1, pageSize: ALL_ROWS })).items

const openByDueDate = (items: readonly ReceivableSummary[]) =>
  items.filter((item) => item.remaining > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate))

/** Hạn thanh toán sớm nhất còn nợ của từng khách. */
export async function loadNearestDueDates(): Promise<ReadonlyMap<string, string>> {
  const result = new Map<string, string>()
  for (const item of openByDueDate(await listAll(''))) {
    if (!result.has(item.customerId)) result.set(item.customerId, item.dueDate)
  }
  return result
}

/** Các khoản còn nợ của một khách, hạn sớm trước. */
export async function loadOpenReceivables(customerId: string, customerCode: string): Promise<readonly ReceivableSummary[]> {
  return openByDueDate(await listAll(customerCode)).filter((item) => item.customerId === customerId)
}
