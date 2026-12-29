import { apiRequest } from '../../../shared/api/httpClient'
import { env } from '../../../shared/config/env'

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

export const VIETQR_BANK_OPTIONS: readonly { code: string; name: string }[] = [
  { code: 'MB', name: 'MB Bank (Ngân hàng Quân Đội)' },
  { code: 'VCB', name: 'Vietcombank (Ngoại Thương Việt Nam)' },
  { code: 'TCB', name: 'Techcombank (Kỹ Thương Việt Nam)' },
  { code: 'ACB', name: 'ACB (Ngân hàng Á Châu)' },
  { code: 'BIDV', name: 'BIDV (Đầu Tư & Phát Triển Việt Nam)' },
  { code: 'ICB', name: 'VietinBank (Công Thương Việt Nam)' },
  { code: 'VPB', name: 'VPBank (Việt Nam Thịnh Vượng)' },
  { code: 'TPB', name: 'TPBank (Tiên Phong)' },
  { code: 'STB', name: 'Sacombank (Sài Gòn Thương Tín)' },
  { code: 'VIB', name: 'VIB (Ngân hàng Quốc Tế)' },
  { code: 'OCB', name: 'OCB (Phương Đông)' },
  { code: 'MSB', name: 'MSB (Hàng Hải Việt Nam)' },
  { code: 'SHB', name: 'SHB (Sài Gòn - Hà Nội)' },
  { code: 'HDB', name: 'HDBank (Phát Triển TP.HCM)' },
  { code: 'VBA', name: 'Agribank (Nông Nghiệp & PTNT)' },
]

export const VIETQR_TEMPLATE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'compact2', label: 'Đầy đủ (có logo VietQR & thông tin tài khoản)' },
  { value: 'compact', label: 'Gọn nhẹ (có khung VietQR)' },
  { value: 'qr_only', label: 'Chỉ mã QR (tiết kiệm diện tích in K80)' },
]

/** Cấu hình VietQR mặc định của Đại lý Gas Gia Huy (MB Bank — NGUYEN DANG GIA HUY). */
export const DEFAULT_VIETQR_ACCOUNT: VietQrSettings = {
  bankCode: 'MB',
  bankName: 'MB Bank (Ngân hàng Quân Đội)',
  accountNumber: '070820057979',
  accountName: 'NGUYEN DANG GIA HUY',
  template: 'compact2',
  autoConfirmEnabled: true,
}

let cachedSettings: VietQrSettings = { ...DEFAULT_VIETQR_ACCOUNT }

export function getCachedVietQrSettings(): VietQrSettings {
  return cachedSettings
}

/** Sinh URL ảnh VietQR động đã điền sẵn số tiền & nội dung mã đơn hàng. */
export function buildDynamicVietQrUrl(
  amount: number,
  orderCode: string,
  account: Pick<VietQrSettings, 'bankCode' | 'accountNumber' | 'accountName' | 'template'> = cachedSettings,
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
  getSettings: async (): Promise<VietQrSettings> => {
    if (env.useMock) return { ...cachedSettings }
    const loaded = await apiRequest<VietQrSettings>('/api/v1/payments/vietqr/settings')
    cachedSettings = loaded
    return loaded
  },
  updateSettings: async (payload: VietQrSettings): Promise<VietQrSettings> => {
    const normalized: VietQrSettings = {
      bankCode: payload.bankCode.trim().toUpperCase(),
      bankName: payload.bankName.trim() || payload.bankCode.trim().toUpperCase(),
      accountNumber: payload.accountNumber.trim(),
      accountName: payload.accountName.trim().toUpperCase(),
      template: payload.template.trim() || 'compact2',
      autoConfirmEnabled: payload.autoConfirmEnabled,
    }
    if (env.useMock) {
      cachedSettings = normalized
      return { ...cachedSettings }
    }
    const saved = await apiRequest<VietQrSettings>('/api/v1/payments/vietqr/settings', {
      method: 'PUT',
      body: normalized,
    })
    cachedSettings = saved
    return saved
  },
  getOrderQr: (orderId: string) => apiRequest<OrderVietQr>(`/api/v1/payments/vietqr/orders/${orderId}`),
  simulatePayment: (orderId: string, amount?: number) =>
    apiRequest<VietQrWebhookResult>(`/api/v1/payments/vietqr/orders/${orderId}/simulate`, {
      method: 'POST',
      body: amount !== undefined ? { amount } : {},
    }),
}
