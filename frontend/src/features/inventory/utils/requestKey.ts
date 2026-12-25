/** Khóa chống ghi trùng (idempotency key) cho một lần gửi phiếu kho. */
export function newRequestId(): string {
  const cryptoApi = globalThis.crypto
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export interface RequestKeyHolder {
  /**
   * Trả khóa hiện tại. Cùng nội dung gửi đi (`fingerprint`) thì GIỮ NGUYÊN khóa, nên bấm đúp hay thử lại sau lỗi mạng
   * vẫn là một thao tác. Nội dung đổi thì sinh khóa mới, vì đó là một thao tác khác.
   */
  keyFor(fingerprint: string): string
  /** Gọi sau khi gửi thành công: lần gửi kế tiếp, kể cả nội dung y hệt, là một thao tác mới. */
  release(): void
}

export function createRequestKeyHolder(): RequestKeyHolder {
  let current: { fingerprint: string; id: string } | null = null
  return {
    keyFor(fingerprint) {
      if (!current || current.fingerprint !== fingerprint) current = { fingerprint, id: newRequestId() }
      return current.id
    },
    release() {
      current = null
    },
  }
}
