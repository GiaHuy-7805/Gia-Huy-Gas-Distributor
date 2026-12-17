import type { HTMLAttributes } from 'react'
import { cn } from '../ui'

/** Khối giữ chỗ khi đang tải. Ẩn với trình đọc màn hình: vùng chứa dùng `aria-busy` và chữ "Đang tải". */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-md bg-muted motion-reduce:animate-none', className)} {...props} />
}
