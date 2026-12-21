import { describe, expect, it } from 'vitest'
import { availableOrderActions, pendingLabelOf } from './orderActions'

const NOW = '2026-12-17T03:00:00.000Z'
const none = { assignShipper: false, confirmShell: false, returnShell: false, confirmPayment: false, confirmPayout: false, complete: false }
const base = { storePayoutAmount: 0, storePayoutConfirmedAt: null }

describe('việc khả dụng trên từng đơn trong Danh sách đơn', () => {
  it('đơn có vỏ chưa xác nhận gì: vỏ và tiền làm cái nào trước cũng được', () => {
    const order = { ...base, status: 'NHAP', shellStatus: 'CHUA_XAC_NHAN', paymentConfirmedAt: null } as const
    expect(availableOrderActions(order)).toEqual({ ...none, assignShipper: true, confirmShell: true, confirmPayment: true })
    expect(pendingLabelOf(order)).toBe('Chờ xác nhận vỏ và tiền')
  })
  it('đã xác nhận tiền: vẫn xác nhận/đổi vỏ được; chưa vỏ thì chưa hoàn thành', () => {
    const order = { ...base, status: 'NHAP', shellStatus: 'CHUA_XAC_NHAN', paymentConfirmedAt: NOW } as const
    expect(availableOrderActions(order)).toEqual({ ...none, assignShipper: true, confirmShell: true })
    expect(pendingLabelOf(order)).toBe('Chờ xác nhận vỏ')
  })
  it('đã xác nhận vỏ trước: xác nhận tiền được, vẫn chỉnh lại vỏ được', () => {
    const order = { ...base, status: 'NHAP', shellStatus: 'MUA_VO', paymentConfirmedAt: null } as const
    expect(availableOrderActions(order)).toEqual({ ...none, assignShipper: true, confirmShell: true, confirmPayment: true })
    expect(pendingLabelOf(order)).toBe('Chờ xác nhận tiền')
  })
  it('đơn không có vỏ: bỏ qua bước vỏ', () => {
    const order = { ...base, status: 'NHAP', shellStatus: null, paymentConfirmedAt: null } as const
    expect(availableOrderActions(order)).toEqual({ ...none, assignShipper: true, confirmPayment: true })
  })
  it('đủ vỏ và tiền thì hoàn thành được', () => {
    const order = { ...base, status: 'NHAP', shellStatus: 'DA_THU', paymentConfirmedAt: NOW } as const
    expect(availableOrderActions(order)).toEqual({ ...none, assignShipper: true, confirmShell: true, complete: true })
    expect(pendingLabelOf(order)).toBe('Sẵn sàng hoàn thành')
  })
  it('có tiền trả khách thì phải xác nhận trả mới hoàn thành được', () => {
    const order = { status: 'NHAP', shellStatus: 'MUA_VO', paymentConfirmedAt: NOW, storePayoutAmount: 65_000, storePayoutConfirmedAt: null } as const
    expect(availableOrderActions(order)).toEqual({ ...none, assignShipper: true, confirmShell: true, confirmPayout: true })
    expect(pendingLabelOf(order)).toBe('Chờ xác nhận trả khách')
    expect(availableOrderActions({ ...order, storePayoutConfirmedAt: NOW }).complete).toBe(true)
  })
  it('vỏ mượn còn nợ: thu lại vỏ được, kể cả sau khi hoàn thành; hủy thì không', () => {
    const done = { ...base, status: 'HOAN_THANH', shellStatus: 'MUON_VO', paymentConfirmedAt: NOW, shellOutstanding: 2 } as const
    expect(availableOrderActions(done)).toEqual({ ...none, returnShell: true })
    expect(availableOrderActions({ ...done, status: 'HUY' })).toEqual(none)
    expect(pendingLabelOf(done)).toBeNull()
  })
})
