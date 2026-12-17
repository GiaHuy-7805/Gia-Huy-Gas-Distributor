/** Công cụ dùng riêng cho mock adapter: giả lập độ trễ mạng và sao chép dữ liệu để không lộ tham chiếu nội bộ. */
export function simulateLatency(ms = 350): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function cloneData<T>(value: T): T {
  return structuredClone(value)
}
