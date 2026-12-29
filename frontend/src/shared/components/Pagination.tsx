import { Pagination as AntPagination } from 'antd'

interface PaginationProps {
  page: number
  pageSize: number
  total: number
  pageSizeOptions?: readonly number[]
  onPage?: (page: number) => void
  onPageChange?: (page: number) => void
  onPageSize?: (size: number) => void
  onPageSizeChange?: (size: number) => void
  noun?: string
  unit?: string
}

/** Giữ hàm tiện ích xuất ra cho các unit test hiện có. */
export function getPageWindow(page: number, pageCount: number): Array<number | null> {
  const wanted = new Set([1, pageCount, page - 1, page, page + 1])
  const sorted = [...wanted].filter((n) => n >= 1 && n <= pageCount).sort((a, b) => a - b)
  const result: Array<number | null> = []
  sorted.forEach((n, index) => {
    const previous = sorted[index - 1]
    if (previous !== undefined && n - previous > 1) result.push(null)
    result.push(n)
  })
  return result
}

/** Thanh phân trang chuẩn Ant Design Pagination dùng chung cho mọi trang bảng. */
export function Pagination({
  page,
  pageSize,
  total,
  pageSizeOptions = [10, 20, 50],
  onPage,
  onPageChange,
  onPageSize,
  onPageSizeChange,
  noun,
  unit,
}: PaginationProps) {
  const goTo = (next: number) => (onPage ?? onPageChange)?.(next)
  const resize = onPageSize ?? onPageSizeChange
  const suffix = noun ?? unit ?? 'bản ghi'

  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '12px 16px' }}>
      <AntPagination
        current={page}
        pageSize={pageSize}
        total={total}
        showSizeChanger={Boolean(resize)}
        pageSizeOptions={pageSizeOptions.map(String)}
        showTotal={(t, range) => `${range[0]}–${range[1]} / ${t} ${suffix}`}
        onChange={(nextPage, nextSize) => {
          if (nextSize !== pageSize && resize) resize(nextSize)
          else goTo(nextPage)
        }}
      />
    </div>
  )
}
