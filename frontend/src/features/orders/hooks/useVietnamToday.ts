import { useEffect, useState } from 'react'
import { getVietnamDateKey } from '../../../shared/utils/format'

/** Ngày hôm nay (giờ Việt Nam), tự đổi khi qua nửa đêm. */
export function useVietnamToday(): string {
  const [today, setToday] = useState(() => getVietnamDateKey())
  useEffect(() => {
    const timer = window.setInterval(() => setToday(getVietnamDateKey()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  return today
}
