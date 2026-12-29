# Bộ 17 Sơ đồ UML (Mermaid) — Báo cáo Dự án CNTT Gas Gia Huy

Thư mục này chứa trọn bộ **17 tệp mã nguồn sơ đồ Mermaid (`.mmd`)** tương ứng trực tiếp 1-1 với các khung hình trong Chương 3 và Chương 4 của báo cáo `Bao_cao_Du_an_CNTT_Gas_Gia_Huy_52300276_Chuan_TDTU.docx`.

## Cách xuất ra ảnh PNG sắc nét trong 1 phút
1. **Cách 1 (Online nhanh nhất):** Mở [https://mermaid.live](https://mermaid.live), copy nội dung từng tệp `.mmd` dán vào ô **Code** → bấm **Actions → PNG (hoặc SVG)** để tải ảnh độ phân giải cao.
2. **Cách 2 (Trong VS Code):** Cài extension **Markdown Preview Mermaid Support** hoặc **Mermaid Editor**, mở tệp `.mmd` và bấm **Export PNG**.
3. Sau khi có ảnh PNG, dán trực tiếp vào đúng khung nét đứt tương ứng trong file Word rồi bấm **`Ctrl + A` → `F9`** để cập nhật toàn bộ Mục lục & Danh mục hình vẽ.

## Danh sách đối chiếu 1-1 với Báo cáo

### A. 06 Sơ đồ Use Case (Khớp đủ 20/20 Use Case `UC-01` → `UC-20`)
| Hình trong báo cáo | Tệp Mermaid | Phạm vi bao phủ |
| :--- | :--- | :--- |
| **Hình 3.1** | `uc-01-tong-quat.mmd` | Tổng quát 3 tác nhân & 5 nhóm phân hệ |
| **Hình 3.2** | `uc-02-xac-thuc-tai-khoan-shipper.mmd` | `UC-01`, `UC-02`, `UC-03`, `UC-20` |
| **Hình 3.3** | `uc-03-danh-muc-kho-bep.mmd` | `UC-04`, `UC-05`, `UC-06`, `UC-07` |
| **Hình 3.4** | `uc-04-khach-hang-cong-no-vo.mmd` | `UC-08`, `UC-13`, `UC-14` |
| **Hình 3.5** | `uc-05-ban-hang-hoa-don-vietqr.mmd` | `UC-09`, `UC-10`, `UC-11`, `UC-12` |
| **Hình 3.6** | `uc-06-bang-luong-bao-cao.mmd` | `UC-15`, `UC-16`, `UC-17`, `UC-18`, `UC-19` |

### B. 06 Sơ đồ Hoạt động (Activity Diagrams)
| Hình trong báo cáo | Tệp Mermaid | Luồng nghiệp vụ |
| :--- | :--- | :--- |
| **Hình 3.7** | `act-01-ban-hang-xac-nhan.mmd` | Lập đơn & Xác nhận đơn 1 bước (Workflow v2) |
| **Hình 3.8** | `act-02-xu-ly-vo-binh.mmd` | Xử lý vỏ bình (Đổi, Mua, Mượn & Thu mua vỏ dư) |
| **Hình 3.9** | `act-03-vietqr-webhook.mmd` | Thanh toán VietQR động & Webhook tự động |
| **Hình 3.10** | `act-04-gao-ban-le-kg.mmd` | Nhập kho bao 25kg & Bán lẻ gạo theo kg |
| **Hình 3.11** | `act-05-nghi-phep-bang-luong.mmd` | Lịch nghỉ phép không trùng, Chấm công & Bảng lương |
| **Hình 3.12** | `act-06-bao-cao-chot-ca.mmd` | Báo cáo Doanh thu, Chốt ca Shipper & Nhắc gọi gas |

### C. 03 Sơ đồ Tuần tự (Sequence Diagrams)
| Hình trong báo cáo | Tệp Mermaid | Kịch bản kỹ thuật |
| :--- | :--- | :--- |
| **Hình 3.13** | `seq-01-auth-refresh.mmd` | Đăng nhập & Xoay vòng Refresh Token (Reuse Detection) |
| **Hình 3.14** | `seq-02-confirm-order.mmd` | Xác nhận đơn 1 bước `@Transactional` & Hóa đơn bán hàng |
| **Hình 3.15** | `seq-03-vietqr-webhook.mmd` | Thanh toán VietQR động & Webhook Idempotency |

### D. Sơ đồ Trạng thái & Sơ đồ Triển khai
| Hình trong báo cáo | Tệp Mermaid | Nội dung |
| :--- | :--- | :--- |
| **Hình 3.16** | `state-order-invoice.mmd` | Vòng đời Đơn hàng (`NHAP`/`HOAN_THANH`/`HUY`), Hóa đơn & Thanh toán |
| **Hình 4.2** | `deploy-docker-fullstack.mmd` | Sơ đồ triển khai Docker Compose Full-Stack (Nginx + Spring Boot + PG16) |
