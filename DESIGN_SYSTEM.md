# Gia Huy Gas — Design System

Tài liệu tổng hợp toàn bộ ngôn ngữ thiết kế, Design Tokens, hệ thống màu sắc, kiểu chữ, thư viện UI Components, Pattern Components, Biểu đồ và quy chuẩn UX của hệ thống **Quản lý & Vận hành Kinh doanh Gas Gia Huy**.

> **Trang xem trước trực tiếp (Live Preview)**: Khởi chạy Frontend và truy cập đường dẫn `/design-system` ([DesignSystemPage.tsx](frontend/src/features/design-system/pages/DesignSystemPage.tsx)).

---

## 1. Triết lý & Kiến trúc Thiết kế

### Ngôn ngữ hình ảnh: **Light Blue & Dark Blue (+ Brand Orange Accent)**
- **Light Mode — Light Blue**: Sáng, thoáng, nền trắng/xanh băng cực nhạt (`--background: 210 48% 97%`), thanh bên xanh biển pastel (`--sidebar: 210 62% 95%`), card trắng tinh, chữ navy đậm (`--foreground: 215 58% 15%`).
- **Dark Mode — Dark Blue**: Navy đậm có chiều sâu (`--background: 216 52% 12%`, tuyệt đối không đen tuyền), card sáng hơn nền rõ rệt (`--card: 216 44% 17%`), thanh bên navy tách lớp (`--sidebar: 216 50% 14%`), chữ sáng dễ đọc.
- **Orange thương hiệu Gia Huy Gas (`--accent`)**: Dùng có chủ đích cho **logo ngọn lửa**, **nút hành động chính (Tạo đơn hàng)** và **đường/miền chính biểu đồ doanh thu** — không dùng tràn lan.
- **Màu ngữ nghĩa (Semantic)**: Giữ nguyên Xanh lục (`--success`), Hổ phách (`--warning`), Đỏ san hô (`--destructive`) và Xanh thông tin (`--info`) cho trạng thái nghiệp vụ.
- **Hỗ trợ song song Light Mode & Dark Mode** (chuyển đổi tức thì qua class `.dark` và `ThemeToggle`).

### Luồng phụ thuộc chuẩn (Single Source of Truth)
```text
frontend/src/shared/styles/tokens.css     ← Nguồn duy nhất cho màu sắc, font, spacing, radius, shadow, z-index
        ↓
frontend/src/shared/styles/base.css       ← Reset toàn cục, scrollbar, focus-visible, @media print hóa đơn
        ↓
frontend/tailwind.config.js               ← Ánh xạ Tailwind utilities sang CSS variables (không hardcode màu)
        ↓
frontend/src/shared/ui/*                  ← 15 UI Primitives (Radix UI + CVA + Tailwind)
        ↓
frontend/src/shared/components/*          ← Pattern Components dùng chung (PageHeader, Pagination, FormField...)
        ↓
frontend/src/app/layouts/* & features/*   ← Khung ứng dụng, Biểu đồ, màn hình nghiệp vụ
```

> **Nguyên tắc vàng**: Mọi thay đổi về màu sắc, bo góc hay đổ bóng chỉ chỉnh tại [tokens.css](frontend/src/shared/styles/tokens.css) — toàn bộ ứng dụng tự động cập nhật đồng bộ.

---

## 2. Design Tokens

### 2.1. Bảng màu Chủ đạo & Ngữ nghĩa (Light / Dark)
Định nghĩa bằng kênh **HSL** trong [tokens.css](frontend/src/shared/styles/tokens.css) để dùng kèm opacity của Tailwind (ví dụ `bg-primary/10`, `border-border/80`).

| Token CSS | Utility Tailwind | Light Blue (HSL) | Dark Blue (HSL) | Vai trò sử dụng |
|---|---|---|---|---|
| `--background` | `bg-background` | `210 48% 97%` | `216 52% 12%` | Nền tổng thể của trang (không đen tuyền) |
| `--foreground` | `text-foreground` | `215 58% 15%` | `213 38% 94%` | Chữ nội dung chính (navy / sáng) |
| `--card` | `bg-card` | `0 0% 100%` | `216 44% 17%` | Bề mặt thẻ, bảng, hộp thoại, nút `outline` |
| `--primary` | `bg-primary` / `text-primary` | `213 78% 42%` | `212 92% 58%` | Hành động chính, link, thẻ Thao tác nhanh |
| `--primary-hover` | `hover:bg-primary-hover` | `214 82% 35%` | `212 94% 64%` | Trạng thái rê chuột nút chính |
| `--sidebar` | `bg-sidebar` | `210 62% 95%` | `216 50% 14%` | Nền thanh điều hướng bên trái |
| `--sidebar-active` | `bg-sidebar-active` | `211 86% 90%` | `213 84% 52%` | Nền mục menu đang chọn |
| `--secondary` | `bg-secondary` | `210 45% 93%` | `216 36% 23%` | Nút phụ, nhãn trung tính |
| `--muted` | `bg-muted` | `210 38% 94%` | `216 38% 20%` | Nền thanh lọc, ô tóm tắt nhẹ |
| `--muted-foreground` | `text-muted-foreground` | `214 22% 44%` | `214 24% 68%` | Chữ phụ, chú thích, nhãn cột |
| `--accent` | `bg-accent` | `24 94% 53%` | `25 95% 56%` | **Orange thương hiệu**: logo ngọn lửa, CTA chính, biểu đồ doanh thu |
| `--success` / `--success-soft` | `text-success` / `bg-success-soft` | `158 64% 34%` / `156 56% 93%` | `156 58% 48%` / `158 38% 20%` | Hoàn thành, đủ tồn, đã thu vỏ |
| `--warning` / `--warning-soft` | `text-warning` / `bg-warning-soft` | `32 90% 42%` / `38 96% 92%` | `36 90% 56%` / `34 42% 20%` | Mượn vỏ, sắp hết hàng, đến hạn hôm nay |
| `--destructive` | `bg-destructive` / `text-destructive` | `0 72% 51%` | `0 68% 58%` | Xóa, hủy đơn, nợ quá hạn, dưới tồn tối thiểu |
| `--info` / `--info-soft` | `text-info` / `bg-info-soft` | `211 82% 46%` / `211 88% 94%` | `210 90% 64%` / `212 46% 23%` | Khách quán, thông tin phụ, lên lịch giá |
| `--border` / `--input` / `--ring` | `border-border` / `border-input` / `ring-ring` | `212 32% 88%` / `82%` / `46%` | `216 32% 26%` / `32%` / `60%` | Viền card, viền ô nhập, vòng focus |

### 2.2. Màu Trạng thái Nghiệp vụ (`--status-*`)
| Token | Utility | Ý nghĩa nghiệp vụ |
|---|---|---|
| `--status-new` | `text-status-new` / `bg-status-new/10` | Đơn nháp (`NHAP`), đơn mới (`MOI`) |
| `--status-completed` | `text-status-completed` | Đơn hoàn thành (`HOAN_THANH`) |
| `--status-cancelled` | `text-status-cancelled` | Đơn đã hủy (`HUY`) |
| `--status-paid` | `text-status-paid` | Đã trả đủ (`DA_TRA`) |
| `--status-partial` | `text-status-partial` | Trả một phần (`TRA_MOT_PHAN`) |
| `--status-credit` | `text-status-credit` | Ghi nợ / còn nợ (`GHI_NO`, `CHUA_THANH_TOAN`) |

### 2.3. Typography (Kiểu chữ)
- **Font chữ chính (`--font-sans`)**: `"Be Vietnam Pro", Inter, system-ui, sans-serif` — tối ưu hiển thị dấu tiếng Việt rõ nét.
- **Font chữ mã/số (`--font-mono`)**: `"SFMono-Regular", Consolas, monospace` — dùng cho mã đơn (`DH-261226-001`), mã sản phẩm (`BEP-RN-360`), mã khách (`KH0001`).
- **Quy tắc số liệu**: Mọi cột tiền tệ (VND), số lượng, STT và ngày tháng đều bắt buộc gắn class `tabular-nums` để thẳng hàng dọc khi đọc bảng.

| Scale | Token | Kích thước | Line Height | Ứng dụng |
|---|---|---|---|---|
| `xs` | `--text-xs` | `12px` (`0.75rem`) | `1.45` | Nhãn phụ, badge, metadata, header cột bảng |
| `sm` | `--text-sm` | `14px` (`0.875rem`) | `1.5` | Nội dung bảng, nút bấm, ô nhập, mô tả |
| `base` | `--text-base` | `15px` (`0.9375rem`) | `1.6` | Văn bản mặc định, tiêu đề card nhỏ |
| `lg` | `--text-lg` | `17px` (`1.0625rem`) | `1.55` | Tiêu đề card, giá bán nổi bật |
| `xl` | `--text-xl` | `20px` (`1.25rem`) | `1.38` | Tiêu đề khối chính, giá chi tiết |
| `2xl` | `--text-2xl` | `24px` (`1.5rem`) | `1.28` | Tiêu đề trang (`h1`), chỉ số KPI |
| `3xl` | `--text-3xl` | `30px` (`1.875rem`) | `1.2` | Giá bán chính trên trang chi tiết |

### 2.4. Spacing, Bo góc, Đổ bóng, Chuyển động & Z-Index
- **Hệ lưới khoảng cách**: Bội số **4px** (`--space-1 = 0.25rem` → `--space-64 = 16rem`). Khoảng cách giữa các khối chính: `space-y-4` hoặc `space-y-5`; padding nội dung trang: `p-4 sm:p-5 lg:p-6`.
- **Border Radius**:
  - `--radius-sm` (`6px`): Nút nhỏ, tag nội bộ
  - `--radius-md` (`8px`): Button, Input, Select
  - `--radius-lg` (`12px`): Card chuẩn, bảng, hộp lọc
  - `--radius-xl` (`14px`): Card nổi bật, Popover, Dialog
  - `--radius-full` (`9999px`): Badge, FilterChip, Avatar, chấm thông báo
- **Elevation (Shadows)**: `--shadow-xs` (card tĩnh, nút outline), `--shadow-sm` (card hover), `--shadow-md` (dropdown, popover), `--shadow-lg` (modal, tooltip kính mờ).
- **Transition Duration**: `--duration-fast` (`120ms` cho nút/link), `--duration-normal` (`180ms` cho panel/sidebar), `--duration-slow` (`280ms` cho drawer/ảnh zoom).
- **Z-Index Layers**:
  - `z-dropdown` (`30`): Header sticky, dropdown
  - `z-overlay` (`40`): Backdrop phủ mờ
  - `z-modal` (`50`): Dialog / ConfirmDialog
  - `z-popover` (`55`): Select / Popover mở *bên trong* Dialog (luôn nổi trên modal)
  - `z-toast` (`60`): Thông báo Toast góc màn hình

---

## 3. Thư viện UI Primitives (`frontend/src/shared/ui/`)

Export tập trung tại [shared/ui/index.ts](frontend/src/shared/ui/index.ts):

| Component | Tệp nguồn | Biến thể & Đặc tả chính |
|---|---|---|
| **Button** | `Button.tsx` | `variant`: `default`, `destructive`, `outline`, `secondary`, `ghost`, `link` · `size`: `default` (36px), `sm` (32px), `lg` (44px), `icon` (36×36). Hỗ trợ `asChild` (Radix Slot) và hiệu ứng nhấn `active:scale-[0.985]`. |
| **Badge** | `Badge.tsx` | `variant`: `default`, `secondary`, `success`, `warning`, `destructive`, `info`, `outline`. Dạng pill bo tròn `rounded-full`. |
| **StatusBadge** | `StatusBadge.tsx` | Quản lý tập trung **30+ mã trạng thái nghiệp vụ** (`NHAP`, `HOAN_THANH`, `HUY`, `DA_THU`, `MUON_VO`, `LE`, `QUAN`, `VANG_LAI`, `DANG_KINH_DOANH`, `QUA_HAN`, `DEN_HAN`...) — đảm bảo cùng 1 trạng thái luôn cùng 1 màu trên toàn app. |
| **Card** | `Card.tsx` | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`. Bề mặt `bg-card`, viền `border-border/80`, `rounded-xl`, `shadow-xs`. |
| **Input / Textarea / Label** | `Input.tsx`, `Textarea.tsx`, `Label.tsx` | Chiều cao chuẩn `h-9`, focus ring xanh biển, hỗ trợ `aria-invalid` tự đổi viền đỏ. |
| **Select** | `Select.tsx` | Xây trên `@radix-ui/react-select`, menu dùng `z-popover` (55) để hoạt động mượt cả trong hộp thoại `Dialog`. |
| **Checkbox / Switch** | `Checkbox.tsx`, `Switch.tsx` | Radix UI chuẩn accessibility, dùng cho chọn duyệt thiếu hàng, bật/tắt cờ `Có vỏ` và cài đặt. |
| **Dialog** | `Dialog.tsx` | Radix Dialog hỗ trợ cuộn nội dung (`max-h-[92vh] overflow-y-auto`), đóng bằng `Esc` hoặc click nền. |
| **Table** | `Table.tsx` | `Table`, `TableHeader`, `TableBody`, `TableFooter`, `TableRow`, `TableHead`, `TableCell`. Header nền nhẹ `bg-muted/40`, hover dòng tinh tế, hỗ trợ click cả hàng. |
| **Tabs** | `Tabs.tsx` | Hỗ trợ điều hướng bàn phím chuẩn WAI-ARIA (`ArrowLeft`, `ArrowRight`, `Home`, `End`), đường gạch chân xanh `border-primary`. |
| **Alert** | `Alert.tsx` | Biến thể `default`, `success`, `warning`, `destructive`, `info` cho thông báo nội tuyến & cảnh báo tồn kho/công nợ. |
| **Toast** | `Toast.tsx` | Radix Toast nổi ở tầng `z-toast` (60), tự đóng sau 5 giây. |
| **cn()** | `utils.ts` | Kết hợp `clsx` + `tailwind-merge` để gộp class an toàn. |

---

## 4. Thư viện Pattern Components (`frontend/src/shared/components/`)

| Nhóm | Component | Chức năng & Quy chuẩn sử dụng |
|---|---|---|
| **Bố cục & Điều hướng** | `PageHeader.tsx` | Tiêu đề `h1`, mô tả ngắn, vùng `actions` bên phải, và nút `back` chuẩn hóa dạng **nút `outline` có nền trắng + viền + đổ bóng nhẹ** để người dùng dễ nhìn thấy. |
| | `Pagination.tsx` | Phân trang đầy đủ: hiển thị `1–10 / tổng`, chọn kích thước trang, cửa sổ số trang rút gọn (`…`). |
| | `Drawer.tsx` | Ngăn kéo trượt cho thanh bên trên thiết bị di động (`< md`). |
| | `Popover.tsx` | Hộp nổi bám theo nút kích hoạt. |
| **Biểu mẫu & Bộ lọc** | `FormField.tsx` | Bọc `Label` + dấu `*` bắt buộc + ô nhập + `hint` + thông báo lỗi `aria-describedby`. |
| | `MoneyInput.tsx` | Ô nhập tiền VND số nguyên, tự định dạng dấu chấm hàng nghìn (`1.150.000`), căn phải `tabular-nums`. |
| | `NumericInput.tsx` / `NumberInput.tsx` | Ô nhập số lượng chỉ nhận số nguyên không âm. |
| | `FilterChip.tsx` | Nút lọc nhanh 1 chạm dạng pill có trạng thái `aria-pressed` (dùng cho `Hôm nay / 7 ngày / Tháng này`, `Tất cả / Dùng chung / Riêng theo bếp`...). |
| | `SearchPicker.tsx` | Ô tìm kiếm có gợi ý thả xuống cho Khách hàng & Sản phẩm khi lập đơn. |
| | `ConfirmDialog.tsx` / `UnsavedChangesDialog.tsx` | Hộp thoại xác nhận thao tác nguy hiểm (xóa, ngừng kinh doanh) và cảnh báo rời trang khi có thay đổi chưa lưu. |
| **Trạng thái & Thông báo** | `StateBlocks.tsx` | `EmptyState`, `ErrorState` (kèm nút *Thử lại*), `LoadingBlock` dùng đồng nhất khi tải hoặc không có dữ liệu. |
| | `Skeleton.tsx` | Khung xương mờ khi đang tải KPI, biểu đồ và bảng. |
| | `StatusPages.tsx` | Các trang chuẩn `ForbiddenPage` (403), `NotFoundPage` (404), `RouteErrorPage`, `LoadingScreen`. |
| | `ToastHost.tsx` | Hệ thống phát Toast dùng chung qua hook `useToastHost`. |
| **Hình ảnh sản phẩm** | `ProductImagePicker.tsx` | (`features/products/components/`) Chọn ảnh 3 cách: **Tải từ máy tính** (tự nén JPEG tối đa 640px), **Dán URL**, hoặc **Chọn nhanh từ 12 ảnh studio có sẵn** tại `frontend/public/images/products/`. |

---

## 5. Khung Ứng dụng & Điều hướng (`frontend/src/app/layouts/`)

- **`AppLayout.tsx`**: Bố cục 2 cột linh hoạt theo kích thước màn hình:
  - **Desktop & Tablet (`≥ md`)**: Thanh bên mặc định thu gọn `64px` (icon-only), **tự động mở rộng `240px` khi hover chuột hoặc keyboard focus** dưới dạng overlay mượt không làm giật layout; rời chuột/blur tự thu gọn. Không có nút thu gọn thủ công.
  - **Mobile (`< md`)**: Ẩn thanh bên, mở bằng `Drawer` từ nút menu.
- **`Sidebar.tsx` + `useSidebarBadges.ts`**:
  - Logo ngọn lửa **Orange thương hiệu (`bg-accent`)** ở đầu Sidebar.
  - Nhóm menu rõ ràng theo 5 cụm: *Tổng quan*, *Bán hàng*, *Khách hàng & công nợ*, *Hàng hóa & kho*, *Báo cáo & quản trị*.
  - **Huy hiệu cảnh báo thời gian thực (Sidebar Badges)**:
    - **Đơn hàng**: Pill xanh dương — số đơn nháp hôm nay chưa xác nhận.
    - **Khách hàng**: Pill đỏ — số khách hàng đang nợ quá hạn.
    - **Kho**: Pill vàng — số mặt hàng dưới mức tồn tối thiểu.
    - Khi thu gọn thanh bên, tự chuyển thành chấm màu nhỏ ở góc biểu tượng.
  - **Banner cuối Sidebar**: Chỉ hiển thị hình ảnh bình gas (`gas-12kg.jpg`, `object-contain`), không chữ/slogan, tự thu nhỏ cân đối khi collapsed.
- **`AppHeader.tsx`**:
  - Gồm: `Breadcrumbs` định vị trang, `GlobalSearch` tìm nhanh khách/đơn/sản phẩm, **`QuickGuidePopover` (`?`)** hướng dẫn nhanh 4 bước vận hành cho người mới, `ThemeToggle`, **`NotificationPopover`** đồng bộ thật với `/api/v1/notifications` (chấm đỏ số chưa đọc), nút Cài đặt (`ADMIN`), và `UserMenu`.

---

## 6. Hệ thống Biểu đồ & Trực quan hóa (`Recharts`)

Chuẩn hóa tập trung tại [chartParts.tsx](frontend/src/features/reports/components/chartParts.tsx):

- **Bảng màu phân tích**:
  - Chính: Deep Ocean Blue (`#0a4685` → `#38bdf8` gradient)
  - So sánh / Kỳ trước / Dẫn đầu `#1`: Amber (`#d97706` → `#fbbf24`)
  - Cảnh báo / Quá hạn / Thiếu tồn: Crimson Rose (`#be123c` → `#fb7185`)
  - Đường tham chiếu phụ: Slate (`#94a3b8`, nét đứt `5 5`)
- **Quy chuẩn thẩm mỹ**:
  - Ẩn đường trục thô (`axisLine={false}`, `tickLine={false}`), lưới ngang nét đứt mờ (`strokeOpacity={0.55}`).
  - Cột bo góc mềm (`radius={[8, 8, 0, 0]}` cho cột đứng, `radius={[0, 10, 10, 0]}` cho cột ngang).
  - **Tooltip kính mờ (`ChartTooltip`)**: `bg-card/95 backdrop-blur-md rounded-xl shadow-lg`, tiêu đề phân cách, chấm tròn màu sắc, số tiền định dạng Việt Nam.
  - **Chú giải tối giản (`ChartLegendBar`)**: Thay thế Legend mặc định của Recharts bằng thanh chú giải gọn phía trên biểu đồ.
- **Áp dụng theo từng màn hình**:
  - *Trang chủ* (`RevenueChart.tsx`) & *Báo cáo Doanh thu* (`RevenueTab.tsx`): Dùng chung 1 component `RevenueAreaChart.tsx` — **AreaChart** đường + miền gradient **Orange thương hiệu (`hsl(var(--accent))`)** + đường nét đứt kỳ trước + tooltip kính mờ tự tính `% tăng/giảm`.
  - *Báo cáo Kho* (`InventoryTab.tsx`): **Biểu đồ cột ngang** đổi màu đỏ san hô cho hàng dưới tồn tối thiểu.
  - *Báo cáo Công nợ* (`DebtTab.tsx`): **Donut Chart** cơ cấu tuổi nợ (tổng nợ đặt tại tâm) + **Stacked Horizontal Bar** theo nhóm khách.
  - *Hiệu suất nhân viên* (`EmployeePerformanceTab.tsx`): **Biểu đồ cột ngang** nổi bật màu vàng đồng cho hạng `#1` kèm nhãn giá trị `LabelList` ở đầu cột.

---

## 7. Quy chuẩn UX, In ấn & Khả năng tiếp cận (Accessibility)

1. **Bảng dữ liệu không cuộn ngang (Zero Horizontal Scroll)**:
   - Mỗi bảng giữ gọn 5–7 cột thiết yếu, luôn có cột **`STT`** ở đầu, gộp thông tin phụ xuống dòng dưới (ví dụ: Tên sản phẩm + `Mã · Thương hiệu`).
   - Bấm trực tiếp vào dòng để mở chi tiết; các thao tác phụ đặt gọn vào menu 3 chấm.
2. **Hiển thị phân tầng (Progressive Disclosure)**:
   - Luôn ưu tiên 1 hàng tìm kiếm + chip lọc nhanh 1 chạm; bộ lọc nâng cao ẩn sau nút **`Lọc thêm`** có gắn badge đếm số điều kiện đang bật (như `OrderFilters.tsx`).
   - Danh sách dạng thẻ (như `StovesPage.tsx`) phân trang gọn **9 mục / trang** để tránh cuộn dài.
3. **Hướng dẫn trực quan cho người dùng mới**:
   - Trang chủ đặt sẵn **4 thẻ thao tác nhanh hàng ngày** ở đầu trang và gom các cảnh báo vào 1 khối *Cần xử lý ngay* có 3 tab.
   - Nút **`?`** trên thanh tiêu đề luôn mở được quy trình 4 bước ở bất kỳ trang nào.
4. **Chuẩn In ấn (`@media print` trong `base.css`)**:
   - Đánh dấu vùng cần in bằng thuộc tính `data-print-area`, ẩn nút điều khiển bằng class `.no-print`. Hỗ trợ đầy đủ khổ giấy hóa đơn `K58`, `K80`, `A5`, `A4` và in bảng chốt ca / bảng đánh giá nhân viên.
5. **Khả năng tiếp cận (Accessibility)**:
   - Đầy đủ `:focus-visible`, `aria-label`, `aria-current="page"`, `aria-busy`, `role="status"` / `role="alert"`, và bảng số liệu `sr-only` đi kèm biểu đồ cho trình đọc màn hình.
