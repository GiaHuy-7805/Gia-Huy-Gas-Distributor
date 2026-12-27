import { apiRequest } from '../../../shared/api/httpClient'

export interface VietQrSettings {
  bankCode: string
  bankName: string
  accountNumber: string
  accountName: string
  template: string
  autoConfirmEnabled: boolean
}

export interface VietQrTx {
  id: string
  orderId: string | null
  orderCode: string | null
  referenceCode: string
  transferAmount: number
  expectedAmount: number | null
  transferContent: string | null
  status: 'CONFIRMED' | 'UNDERPAID' | 'UNMATCHED' | 'ALREADY_PAID'
  isDemo: boolean
  receivedAt: string
}

export interface OrderVietQr {
  orderId: string
  orderCode: string
  customerName: string
  orderStatus: string
  paymentStatus: string
  totalAmount: number
  paidAmount: number
  amountToPay: number
  bankCode: string
  bankName: string
  accountNumber: string
  accountName: string
  transferContent: string
  qrImageUrl: string
  autoConfirmEnabled: boolean
  latestTransaction: VietQrTx | null
}

export interface VietQrWebhookResult {
  status: 'CONFIRMED' | 'UNDERPAID' | 'UNMATCHED' | 'ALREADY_PAID'
  orderCode: string | null
  transferAmount: number
  referenceCode: string | null
  message: string
}

/** Cấu hình VietQR mặc định của Đại lý Gas Gia Huy (MB Bank — NGUYEN DANG GIA HUY). */
export const DEFAULT_VIETQR_ACCOUNT: VietQrSettings = {
  bankCode: 'MB',
  bankName: 'MB Bank (Ngân hàng Quân Đội)',
  accountNumber: '070820057979',
  accountName: 'NGUYEN DANG GIA HUY',
  template: 'compact2',
  autoConfirmEnabled: true,
}

/** Sinh URL ảnh VietQR động đã điền sẵn số tiền & nội dung mã đơn hàng. */
export function buildDynamicVietQrUrl(
  amount: number,
  orderCode: string,
  account: Pick<VietQrSettings, 'bankCode' | 'accountNumber' | 'accountName' | 'template'> = DEFAULT_VIETQR_ACCOUNT,
): string {
  const safeAmount = Math.max(0, Math.round(amount))
  const addInfo = `GH ${orderCode}`
  const params = new URLSearchParams({
    amount: String(safeAmount),
    addInfo,
    accountName: account.accountName,
  })
  return `https://img.vietqr.io/image/${account.bankCode}-${account.accountNumber}-${account.template}.png?${params.toString()}`
}

export const vietQrService = {
  getSettings: () => apiRequest<VietQrSettings>('/api/v1/payments/vietqr/settings'),
  updateSettings: (payload: VietQrSettings) =>
    apiRequest<VietQrSettings>('/api/v1/payments/vietqr/settings', { method: 'PUT', body: payload }),
  getOrderQr: (orderId: string) => apiRequest<OrderVietQr>(`/api/v1/payments/vietqr/orders/${orderId}`),
  simulatePayment: (orderId: string, amount?: number) =>
    apiRequest<VietQrWebhookResult>(`/api/v1/payments/vietqr/orders/${orderId}/simulate`, {
      method: 'POST',
      body: amount !== undefined ? { amount } : {},
    }),
}
