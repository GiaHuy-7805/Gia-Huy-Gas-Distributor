export function newRequestId(): string {
  const cryptoApi = globalThis.crypto
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export interface RequestKeyHolder {
  keyFor(fingerprint: string): string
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
