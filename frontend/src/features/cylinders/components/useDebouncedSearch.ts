import { useEffect, useState } from 'react'

/** Giá trị tìm kiếm chỉ được áp dụng sau khi ngừng gõ 300ms. */
export function useDebouncedValue(value: string, delayMs = 300): string {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}
