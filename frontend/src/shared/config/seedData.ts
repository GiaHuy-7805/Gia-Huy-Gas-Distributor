/**
 * Ứng dụng khởi động với dữ liệu nghiệp vụ RỖNG (khách, đơn, công nợ, nhật ký, tồn kho).
 * Dữ liệu mẫu chỉ được nạp khi chạy kiểm thử.
 */
export const SEED_SAMPLE_DATA = import.meta.env.MODE === 'test'
