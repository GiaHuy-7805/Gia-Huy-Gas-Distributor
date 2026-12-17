import { useEffect, useState } from 'react'

/** Trì hoãn giá trị thay đổi nhanh (ô tìm kiếm) để không gọi service sau mỗi phím gõ. */
export function useDebouncedValue<T>(value: T, delayMs = 200): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}
