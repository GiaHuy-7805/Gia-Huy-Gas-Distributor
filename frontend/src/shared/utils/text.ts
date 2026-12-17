/** Chuẩn hóa để tìm kiếm tiếng Việt không phân biệt hoa/thường và dấu: "Bà Sáu" khớp "ba sau". */
export function normalizeForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim()
}
