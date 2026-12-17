import { describe, expect, it } from 'vitest'
import { availableOrderActions, pendingStepOf } from './orderActions'

const NOW = '2026-12-17T03:00:00.000Z'
const none = { assignShipper: false, confirmShell: false, returnShell: false, confirmPayment: false, complete: false }

describe('việc khả dụng trên từng đơn trong Danh sách đơn', () => {
  it('đơn có vỏ chưa xác nhận: gán người giao và xác nhận vỏ, chưa được xác nhận tiền', () => {
    const order = { status: 'NHAP', shellStatus: 'CHUA_XAC_NHAN', paymentConfirmedAt: null } as const
    expect(availableOrderActions(order)).toEqual({ ...none, assignShipper: true, confirmShell: true })
    expect(pendingStepOf(order)).toBe('SHELL')
  })

  it('đã xác nhận vỏ: xác nhận tiền được, vẫn đổi lại được vỏ', () => {
    const order = { status: 'NHAP', shellStatus: 'THU_VO_MOI', paymentConfirmedAt: null } as const
    expect(availableOrderActions(order)).toEqual({ ...none, assignShipper: true, confirmShell: true, returnShell: false, confirmPayment: true })
    expect(pendingStepOf(order)).toBe('PAYMENT')
  })

  it('đơn không có vỏ: bỏ qua bước vỏ, xác nhận tiền ngay', () => {
    const order = { status: 'NHAP', shellStatus: null, paymentConfirmedAt: null } as const
    expect(availableOrderActions(order)).toEqual({ ...none, assignShipper: true, confirmPayment: true })
    expect(pendingStepOf(order)).toBe('PAYMENT')
  })

  it('đã xác nhận tiền: không đổi vỏ nữa, chỉ còn hoàn thành', () => {
    const order = { status: 'NHAP', shellStatus: 'DA_THU', paymentConfirmedAt: NOW } as const
    expect(availableOrderActions(order)).toEqual({ ...none, assignShipper: true, complete: true })
    expect(pendingStepOf(order)).toBe('COMPLETE')
  })

  it('đơn hoàn thành hoặc đã hủy: không còn thao tác nào', () => {
    expect(availableOrderActions({ status: 'HOAN_THANH', shellStatus: 'DA_THU', paymentConfirmedAt: NOW })).toEqual(none)
    expect(availableOrderActions({ status: 'HUY', shellStatus: 'CHUA_XAC_NHAN', paymentConfirmedAt: null })).toEqual(none)
    expect(pendingStepOf({ status: 'HUY', shellStatus: null, paymentConfirmedAt: null })).toBeNull()
  })
})