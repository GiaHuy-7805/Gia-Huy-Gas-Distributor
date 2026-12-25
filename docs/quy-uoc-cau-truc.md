# Quy ước cấu trúc và đặt tên — GasGiaHuy

## 1. Thư mục gốc

```
Gia-Huy-Gas-Distributor/
├─ backend/    Spring Boot REST API
├─ frontend/   React + TypeScript
├─ docker/     PostgreSQL Docker Compose
└─ docs/       Nghiệp vụ, sơ đồ, database và API
```

## 2. Backend

Package gốc: `com.giahuygas` (tất cả package Java viết thường).

```
backend/src/main/java/com/giahuygas/
├─ GiaHuyGasApplication.java
├─ common/       response, exception, health
├─ config/       cấu hình OpenAPI và ứng dụng
├─ security/     Spring Security, JWT, CORS
├─ auth/         controller/service/entity/DTO xác thực
├─ user/         User, Role, Permission và repository
└─ (module sau) catalog/ customer/ inventory/ order/ payment/ delivery/ invoice/ setting/
```

Quy tắc:
1. Package dùng chữ thường, tên số ít, ví dụ `user`, `order`, `product`.
2. Controller gọi Service; Service xử lý nghiệp vụ và transaction; Repository chỉ truy cập dữ liệu.
3. DTO dùng request/response riêng; không trả JPA Entity trực tiếp qua API.
4. Entity phải khớp chính xác cột, kiểu dữ liệu và constraint trong V1.
5. Schema được quản lý bằng Flyway. Không dùng Hibernate tự tạo/sửa schema.

Test ở `backend/src/test/java/com/giahuygas`, cùng package với mã nguồn tương ứng.

Migration tại `backend/src/main/resources/db/migration/V<version>__<description>.sql`.

## 3. Database

- `V1__initial_schema.sql` là baseline schema đầy đủ cho database khởi tạo mới.
- `V2__initial_data.sql` chỉ seed dữ liệu cấu hình/hệ thống, không seed sản phẩm/khách hàng/đơn hàng giả.
- Các thay đổi sau baseline phải tạo migration tăng dần V3, V4... Không sửa V1/V2 sau khi chúng đã được áp dụng trên database cần giữ.
- `ddl-auto: validate` để Hibernate kiểm tra Entity khớp schema; Flyway mới là nơi thay đổi schema.
- `schema-reference.sql` chỉ được coi là dump tham chiếu khi được tạo từ PostgreSQL sạch đã áp dụng V1/V2. Không chỉnh tay dump sinh tự động.

## 4. Frontend

Frontend nằm trong `frontend/src`, tổ chức theo feature. Frontend chỉ gọi REST API qua lớp shared API; dữ liệu mock phải bật/tắt rõ ràng và không được coi là dữ liệu thật.
