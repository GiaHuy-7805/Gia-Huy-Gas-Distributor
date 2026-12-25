# API Xác thực (Auth) — v0.1

Thành công: `{ "success": true, "data": ..., "message": "...", "timestamp": "..." }`

Lỗi: `{ "success": false, "error": { "code": "...", "message": "...", "details": [ { "field": "...", "message": "..." } ] }, "timestamp": "..." }`

Gửi token: header `Authorization: Bearer <accessToken>`.

| Method | Đường dẫn | Cần token | Mô tả |
|---|---|---|---|
| POST | /api/v1/auth/login | Không | Đăng nhập, trả `TokenResponse` |
| POST | /api/v1/auth/refresh | Không | Đổi refresh token lấy cặp mới (dùng 1 lần) |
| POST | /api/v1/auth/logout | Có | Thu hồi refresh token (gọi lại vẫn 200) |
| GET | /api/v1/auth/me | Có | Thông tin + quyền người dùng hiện tại |
| POST | /api/v1/auth/change-password | Có | Đổi mật khẩu, trả cặp token mới |

## Login
Request: `{ "username": "admin", "password": "Admin@123" }`

Response `data`: `accessToken`, `refreshToken`, `tokenType` ("Bearer"), `expiresIn` (giây, mặc định 900),
`mustChangePassword`, `user { id, username, fullName, roles[], permissions[], mustChangePassword }`.

## Đổi mật khẩu lần đầu
Khi `mustChangePassword = true`, mọi API khác trả **403 PASSWORD_CHANGE_REQUIRED**; chỉ gọi được
`/api/v1/auth/change-password`, `/api/v1/auth/me`, `/api/v1/auth/logout`. Mật khẩu mới: 8–100 ký tự, có chữ và số, khác mật khẩu cũ.
Đổi xong mọi phiên cũ bị thu hồi và nhận cặp token mới.

## Mã lỗi
| HTTP | code | Ý nghĩa |
|---|---|---|
| 400 | VALIDATION_ERROR | Dữ liệu sai; `error.details` liệt kê từng field |
| 400 | INVALID_REQUEST | Body không đọc được |
| 401 | INVALID_CREDENTIALS | Sai tên đăng nhập/mật khẩu |
| 401 | UNAUTHENTICATED | Thiếu/hết hạn/sai access token |
| 401 | REFRESH_TOKEN_INVALID / EXPIRED / REUSED | Refresh lỗi; REUSED = dùng lại token cũ, mọi phiên bị thu hồi |
| 403 | ACCOUNT_DISABLED | Tài khoản đã bị khóa |
| 403 | PASSWORD_CHANGE_REQUIRED | Phải đổi mật khẩu trước |
| 403 | FORBIDDEN | Không đủ quyền |
| 422 | CURRENT_PASSWORD_WRONG / WEAK_PASSWORD / PASSWORD_UNCHANGED / PASSWORD_TOO_LONG | Lỗi đổi mật khẩu |
| 404 | NOT_FOUND | Không tìm thấy |
| 405 | METHOD_NOT_ALLOWED | Sai phương thức HTTP |
| 409 | CONFLICT | Dữ liệu trùng, đang được sử dụng hoặc vừa bị thay đổi |
| 500 | INTERNAL_ERROR | Lỗi hệ thống, không kèm chi tiết nội bộ |

## Gợi ý cho Frontend (giai đoạn 3B)
- Lưu `accessToken` trong bộ nhớ; `refreshToken` trong localStorage (bản đầu, đơn giản).
- Khi gặp 401 `UNAUTHENTICATED`: gọi `/refresh` đúng **một lần**, thử lại request; thất bại → về trang Login.
- Chỉ một lời gọi refresh tại một thời điểm (các request song song phải đợi cùng kết quả), vì refresh token dùng một lần.
- Dựng menu từ `permissions`; nút ⚙ Cài đặt chỉ hiện khi `roles` chứa `ADMIN`.
- Quyền thật luôn do backend kiểm tra, ẩn menu chỉ để gọn giao diện.
