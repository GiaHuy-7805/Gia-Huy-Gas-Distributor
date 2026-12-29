export function simulateLatency(ms = 350): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function cloneData<T>(value: T): T {
  return structuredClone(value)
}
