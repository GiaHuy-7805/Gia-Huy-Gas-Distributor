import { debtService } from '../../../debts/services/debtService'
import type { ReceivableSummary } from '../../../debts/types'

const ALL_ROWS = 10_000

const listAll = async (q: string): Promise<readonly ReceivableSummary[]> =>
  (await debtService.list({ q, group: 'ALL', status: 'ALL', dueFrom: null, dueTo: null, page: 1, pageSize: ALL_ROWS })).items

const openByDueDate = (items: readonly ReceivableSummary[]) =>
  items.filter((item) => item.remaining > 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate))

export async function loadNearestDueDates(): Promise<ReadonlyMap<string, string>> {
  const result = new Map<string, string>()
  for (const item of openByDueDate(await listAll(''))) {
    if (!result.has(item.customerId)) result.set(item.customerId, item.dueDate)
  }
  return result
}

export async function loadOpenReceivables(customerId: string, customerCode: string): Promise<readonly ReceivableSummary[]> {
  return openByDueDate(await listAll(customerCode)).filter((item) => item.customerId === customerId)
}
