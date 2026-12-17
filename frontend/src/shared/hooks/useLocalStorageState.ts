import { useCallback, useEffect, useState } from 'react'

/**
 * State bền vững bằng localStorage cho tùy chọn giao diện của riêng từng người (cột hiển thị, kiểu xem...).
 * localStorage có thể bị chặn hoặc ném lỗi (cửa sổ riêng tư, tắt dữ liệu trang): mọi truy cập đều bọc try/catch
 * và giao diện vẫn chạy đúng với giá trị mặc định. Giá trị đọc ra phải qua `isValid`; không hợp lệ thì dùng mặc định.
 */
export function useLocalStorageState<T>(
  key: string,
  initialValue: T,
  isValid: (value: unknown) => value is T,
): [T, (value: T | ((previous: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key)
      if (raw === null) return initialValue
      const parsed: unknown = JSON.parse(raw)
      return isValid(parsed) ? parsed : initialValue
    } catch {
      return initialValue
    }
  })

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Bỏ qua: không lưu được thì tùy chọn chỉ có hiệu lực trong phiên này.
    }
  }, [key, value])

  const update = useCallback((next: T | ((previous: T) => T)) => setValue(next), [])
  return [value, update]
}
