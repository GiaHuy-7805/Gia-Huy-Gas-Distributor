import { beforeEach, describe, expect, it } from 'vitest'
import { vietnamToday } from '../../../shared/utils/date'
import { createDraftOrder } from '../../orders/mocks/draftOrder'
import { getOrderStore, resetOrderStore } from '../../orders/mocks/orderStore'
import { createRequestKeyHolder } from '../utils/requestKey'
import { adjustInLedger, createLedger, currentItems, getStockItems, queryMovements, receiveInLedger } from './inventoryMock'

const today = vietnamToday()
const receipt = (productId: string, quantity: number, requestId?: string) => ({
  documentDate: today, reference: 'PN-TEST', note: '', lines: [{ productId, quantity }], ...(requestId ? { requestId } : {}),
})
const product = (id: string) => getOrderStore().products.find((item) => item.id === id)!
const sumDelta = (productId: string, key: 'fullDelta' | 'emptyDelta') =>
  queryMovements(ledgerOf(), { productId, page: 1, pageSize: 1000 }).items.reduce((sum, movement) => sum + movement[key], 0)

let ledger = createLedger(getOrderStore())
const ledgerOf = () => ledger

beforeEach(() => {
  resetOrderStore()
  ledger = createLedger(getOrderStore())
})

describe('tồn kho đọc từ kho đơn chuẩn', () => {
  it('mọi sản phẩm của kho đơn đều có mặt, tồn bằng đúng stockFull / stockEmpty của sản phẩm', () => {
    const items = getStockItems()
    const products = getOrderStore().products
    expect(items.map((item) => item.productId)).toEqual(products.map((item) => item.id))
    for (const item of items) {
      const source = product(item.productId)
      expect(item.fullQuantity).toBe(source.stockFull)
      expect(item.emptyShells).toBe(source.hasContainer ? source.stockEmpty : null)
      expect(item.hasShell).toBe(source.hasContainer)
    }
  })

  it('tồn Kho đổi ngay khi kho đơn đổi (không có bản sao tồn nào khác)', () => {
    product('p-gas12-hp').stockFull = 7
    expect(currentItems(ledger).find((item) => item.productId === 'p-gas12-hp')?.fullQuantity).toBe(7)
  })

  it('tạo đơn nháp không đổi tồn bình đầy lẫn vỏ rỗng', () => {
    const before = getStockItems()
    createDraftOrder(getOrderStore(), { customerId: 'c-le-hoa', lines: [{ productId: 'p-gas12-hp', quantity: 2 }, { productId: 'p-gao-st25', quantity: 1 }] })
    expect(getStockItems()).toEqual(before)
  })
})

describe('nhập kho và điều chỉnh ghi xuyên vào kho đơn chuẩn', () => {
  it('nhập kho tăng tồn của chính sản phẩm đó trong kho đơn', () => {
    const before = product('p-gas12-sp').stockFull
    receiveInLedger(ledger, receipt('p-gas12-sp', 5))
    expect(product('p-gas12-sp').stockFull).toBe(before + 5)
    expect(product('p-gas12-hp').stockFull).toBe(24)
  })

  it('điều chỉnh vỏ rỗng đổi stockEmpty; hàng không có vỏ không điều chỉnh vỏ được', () => {
    adjustInLedger(ledger, { productId: 'p-gas12-hp', bucket: 'EMPTY', delta: 3, reason: 'Kiểm kê thấy dư vỏ rỗng' })
    expect(product('p-gas12-hp').stockEmpty).toBe(12)
    expect(() => adjustInLedger(ledger, { productId: 'p-gao-st25', bucket: 'EMPTY', delta: 1, reason: 'Hàng này không có vỏ' })).toThrow()
  })

  it('tồn không được âm: bị từ chối, tồn và sổ phát sinh giữ nguyên', () => {
    const movementsBefore = ledger.movements.length
    const stockBefore = product('p-gas45-hp').stockFull
    expect(() => adjustInLedger(ledger, { productId: 'p-gas45-hp', bucket: 'FULL', delta: -(stockBefore + 1), reason: 'Giảm quá số đang có' })).toThrow(/không được âm/)
    expect(product('p-gas45-hp').stockFull).toBe(stockBefore)
    expect(ledger.movements).toHaveLength(movementsBefore)
  })

  it('tổng các phát sinh của từng sản phẩm luôn bằng tồn hiện tại', () => {
    receiveInLedger(ledger, receipt('p-gas12-hp', 6))
    adjustInLedger(ledger, { productId: 'p-gas12-hp', bucket: 'FULL', delta: -2, reason: 'Kiểm kê phát hiện thiếu 2 bình' })
    adjustInLedger(ledger, { productId: 'p-gas12-hp', bucket: 'EMPTY', delta: 1, reason: 'Kiểm kê thấy dư 1 vỏ rỗng' })
    receiveInLedger(ledger, receipt('p-nuoc-20l', 10))
    for (const item of getOrderStore().products) {
      expect(sumDelta(item.id, 'fullDelta')).toBe(item.stockFull)
      expect(sumDelta(item.id, 'emptyDelta')).toBe(item.hasContainer ? (item.stockEmpty ?? 0) : 0)
    }
  })
})

describe('thử lại không ghi trùng (khóa chống ghi trùng)', () => {
  it('gửi lại phiếu nhập cùng khóa: tồn chỉ tăng một lần, không thêm phát sinh, trả đúng kết quả lần đầu', () => {
    const before = product('p-gas12-hp').stockFull
    const first = receiveInLedger(ledger, receipt('p-gas12-hp', 4, 'req-1'))
    const movements = ledger.movements.length
    const retry = receiveInLedger(ledger, receipt('p-gas12-hp', 4, 'req-1'))
    expect(retry).toEqual(first)
    expect(product('p-gas12-hp').stockFull).toBe(before + 4)
    expect(ledger.movements).toHaveLength(movements)
  })

  it('gửi lại điều chỉnh cùng khóa: chỉ trừ một lần', () => {
    const before = product('p-gas12-hp').stockFull
    const input = { productId: 'p-gas12-hp', bucket: 'FULL' as const, delta: -3, reason: 'Kiểm kê phát hiện thiếu 3 bình', requestId: 'req-adj' }
    const first = adjustInLedger(ledger, input)
    expect(adjustInLedger(ledger, input)).toEqual(first)
    expect(product('p-gas12-hp').stockFull).toBe(before - 3)
  })

  it('cùng khóa nhưng nội dung khác bị từ chối và không đổi tồn', () => {
    receiveInLedger(ledger, receipt('p-gas12-hp', 4, 'req-2'))
    const after = product('p-gas12-hp').stockFull
    expect(() => receiveInLedger(ledger, receipt('p-gas12-hp', 9, 'req-2'))).toThrow(/Khóa chống ghi trùng/)
    expect(product('p-gas12-hp').stockFull).toBe(after)
  })

  it('khác khóa là thao tác mới nên vẫn cộng thêm (hai lần nhập thật cùng số lượng không bị nuốt)', () => {
    const before = product('p-gas12-hp').stockFull
    receiveInLedger(ledger, receipt('p-gas12-hp', 4, 'req-a'))
    receiveInLedger(ledger, receipt('p-gas12-hp', 4, 'req-b'))
    expect(product('p-gas12-hp').stockFull).toBe(before + 8)
  })

  it('bộ giữ khóa: cùng nội dung giữ khóa, đổi nội dung hoặc sau khi thành công thì sinh khóa mới', () => {
    const holder = createRequestKeyHolder()
    const first = holder.keyFor('a')
    expect(holder.keyFor('a')).toBe(first)
    expect(holder.keyFor('b')).not.toBe(first)
    const second = holder.keyFor('b')
    holder.release()
    expect(holder.keyFor('b')).not.toBe(second)
  })
})

describe('sổ phát sinh gắn với kho đơn đang dùng', () => {
  it('đưa kho đơn về dữ liệu mẫu thì tồn và sổ dựng lại từ dữ liệu mẫu, không giữ phát sinh cũ', () => {
    receiveInLedger(ledger, receipt('p-gas12-hp', 50))
    resetOrderStore()
    const fresh = createLedger(getOrderStore())
    expect(getOrderStore().products.find((item) => item.id === 'p-gas12-hp')?.stockFull).toBe(24)
    expect(fresh.movements).toHaveLength(getOrderStore().products.length)
    expect(fresh.movements.every((movement) => movement.type === 'DIEU_CHINH')).toBe(true)
  })
})
