# Quy ước cấu trúc và đặt tên – Gia Huy Gas

## 1. Thư mục gốc

```
GiaHuyGas/
├─ backend/   Spring Boot API
├─ web/       React + TypeScript
├─ docker/    docker-compose (Postgres, sau này thêm backend + web)
└─ docs/      Tài liệu (thư mục và file: chữ thường, gạch ngang, có đuôi .md/.html/.mmd/.png)
```

`docs/`: `01-nghiep-vu`, `02-so-do`, `03-wireframe`, `04-database`, `05-api`.
File: `business-rules.md`, `use-case.md`, `erd-1-auth-cau-hinh.mmd`, `auth-api.md`.

## 2. Backend: `backend/src/main/java/com/GiaHuyGas`

Chia theo **tính năng (module)**, mỗi module một package phẳng, KHÔNG chia thêm thư mục `controller/service/entity/repository`.

```
com.GiaHuyGas
├─ GiaHuyGasApplication
├─ common/      ApiResponse, các Exception, GlobalExceptionHandler, HealthController
├─ config/      Cấu hình chung (OpenApiConfig, ...)
├─ security/    SecurityConfig, JWT, UserDetails, CORS
├─ auth/        AuthController, AuthService, RefreshToken(+Repository), dto/
├─ user/        User, Role, Permission, UserRepository, RoleRepository
└─ (module sau) product/ customer/ inventory/ order/ payment/ delivery/ report/ setting/
```

Quy tắc:
1. Tên package: chữ thường, số ít, một từ (`user`, `order`, `product`).
2. Tên lớp quyết định vai trò qua hậu tố: `XxxController`, `XxxService`, `XxxRepository`, `XxxRequest`/`XxxResponse`, `XxxException`, `XxxConfig`, `XxxProperties`. Entity không có hậu tố (`User`, `Order`).
3. Chỉ tạo thư mục con khi một module có từ ~8 file trở lên cùng loại: `dto/` trước, sau đó mới `entity/`. Không tạo sớm.
4. Module chỉ gọi module khác qua `XxxService`, không dùng thẳng `XxxRepository` của module khác.
5. DTO dùng `record`. Không trả entity ra API.

Test: `backend/src/test/java/com/GiaHuyGas/<module>/` cùng tên package với module, lớp test kết thúc bằng `Test` hoặc `IntegrationTest`.

Migration: `backend/src/main/resources/db/migration/V<số>__<mo_ta_snake_case>.sql`.

## 3. Frontend: `frontend/src` (làm ở giai đoạn 3B)

```
src/
├─ app/        main, App, router, providers
├─ features/   auth/ order/ customer/ ...  (mỗi feature: components, pages, api, hooks)
├─ shared/     api/ (client gọi backend), ui/, hooks/, utils/
└─ assets/
```

Đặt tên: component và trang `PascalCase.tsx` (`LoginPage.tsx`), hook `useXxx.ts`, còn lại `camelCase.ts`, thư mục chữ thường.
