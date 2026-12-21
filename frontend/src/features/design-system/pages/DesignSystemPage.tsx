import { useEffect, useState, type ReactNode } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Copy,
  Flame,
  Gauge,
  LayoutDashboard,
  Moon,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Sun,
  Wallet,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusBadge,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Toast,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from '../../../shared/ui'

const sections = [
  { id: 'colors', label: 'Màu sắc' },
  { id: 'typography', label: 'Kiểu chữ' },
  { id: 'foundations', label: 'Nền tảng thị giác' },
  { id: 'buttons', label: 'Nút thao tác' },
  { id: 'forms', label: 'Biểu mẫu' },
  { id: 'feedback', label: 'Trạng thái & phản hồi' },
  { id: 'data', label: 'Thẻ & bảng dữ liệu' },
]

const colorTokens = [
  { name: 'Primary', token: '--primary', value: 'Hành động chính, điểm nhấn thương hiệu' },
  { name: 'Accent', token: '--accent', value: 'Điểm cần chú ý, nhấn phụ' },
  { name: 'Background', token: '--background', value: 'Nền tổng thể của ứng dụng' },
  { name: 'Card', token: '--card', value: 'Bề mặt thẻ và khu vực nhập liệu' },
  { name: 'Foreground', token: '--foreground', value: 'Nội dung và tiêu đề chính' },
  { name: 'Muted', token: '--muted', value: 'Nền phụ và vùng ít ưu tiên' },
  { name: 'Success', token: '--success', value: 'Hoàn thành, đã thu tiền' },
  { name: 'Warning', token: '--warning', value: 'Cần kiểm tra, trả một phần' },
  { name: 'Destructive', token: '--destructive', value: 'Hủy, lỗi hoặc thao tác nguy hiểm' },
  { name: 'Info', token: '--info', value: 'Thông tin và trạng thái mới' },
]

const sampleOrders = [
  { code: 'DH-20261209-001', customer: 'Cô Lan', product: 'Gas nhỏ · 12kg', amount: '450.000đ', status: 'HOAN_THANH' as const },
  { code: 'DH-20261209-002', customer: 'Quán Phở An', product: 'Gas nhỏ · 12kg × 2', amount: '900.000đ', status: 'GHI_NO' as const },
  { code: 'DH-20261209-003', customer: 'Chú Minh', product: 'Gas lớn · 45kg', amount: '280.000đ', status: 'MOI' as const },
]

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string
  title: string
  description: string
}) {
  return (
    <div className="mb-5 flex flex-col gap-1">
      <p className="text-xs font-bold uppercase tracking-label text-primary">{eyebrow}</p>
      <h2 className="text-2xl font-bold tracking-tight text-foreground">{title}</h2>
      <p className="max-w-3xl text-sm text-muted-foreground">{description}</p>
    </div>
  )
}

function SectionCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <Card className={`min-w-0 ${className}`}>{children}</Card>
}

function ColorSwatch({ name, token, value }: { name: string; token: string; value: string }) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="h-16 border-b" style={{ backgroundColor: `hsl(var(${token}))` }} />
      <div className="space-y-1 p-3">
        <p className="text-sm font-semibold">{name}</p>
        <p className="font-mono text-xs text-muted-foreground">{token}</p>
        <p className="text-xs text-muted-foreground">{value}</p>
      </div>
    </div>
  )
}

export function DesignSystemPage() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [productType, setProductType] = useState('gas-large')
  const [isEnabled, setIsEnabled] = useState(true)
  const [isChecked, setIsChecked] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [toastOpen, setToastOpen] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  const copyToken = async (token: string) => {
    try {
      await navigator.clipboard.writeText(`var(${token})`)
      setToastOpen(true)
    } catch {
      setToastOpen(true)
    }
  }

  return (
    <ToastProvider swipeDirection="right">
      <div className="min-h-screen bg-background text-foreground">
        <header className="sticky top-0 z-30 border-b bg-card/95 shadow-xs backdrop-blur">
          <div className="mx-auto flex max-w-screen-2xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <a href="/design-system" className="flex min-w-0 items-center gap-3" aria-label="Gia Huy Gas - Design System">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <Flame className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-base font-extrabold tracking-tight">Gia Huy Gas</span>
                <span className="block text-xs text-muted-foreground">Quản lý cửa hàng</span>
              </span>
            </a>

            <div className="hidden items-center gap-2 rounded-full border bg-muted/60 px-3 py-2 text-xs font-semibold text-muted-foreground md:flex">
              <span className="h-2 w-2 rounded-full bg-success" />
              BƯỚC 01 · HỆ THỐNG THIẾT KẾ
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                aria-label={theme === 'light' ? 'Bật giao diện tối' : 'Bật giao diện sáng'}
              >
                {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                <span className="hidden sm:inline">{theme === 'light' ? 'Giao diện tối' : 'Giao diện sáng'}</span>
              </Button>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground" title="Gas Gia Huy">
                GH
              </div>
            </div>
          </div>
        </header>

        <div className="mx-auto grid max-w-screen-2xl grid-cols-1 gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:px-8 lg:py-8">
          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-5">
              <div>
                <p className="mb-3 px-3 text-xs font-bold uppercase tracking-label text-muted-foreground">Trong trang này</p>
                <nav className="space-y-1" aria-label="Điều hướng hệ thống thiết kế">
                  {sections.map((section, index) => (
                    <a
                      key={section.id}
                      href={`#${section.id}`}
                      className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <span className="w-5 font-mono text-xs text-muted-foreground/70">0{index + 1}</span>
                      {section.label}
                    </a>
                  ))}
                </nav>
              </div>
              <Card className="bg-primary text-primary-foreground shadow-sm">
                <CardContent className="space-y-3 p-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-foreground/15">
                    <Gauge className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold">Thiết kế cho thao tác nhanh</p>
                  <p className="text-xs leading-relaxed text-primary-foreground/75">
                    Ưu tiên thông tin rõ ràng, trạng thái dễ nhận biết và thao tác bán hàng ít bước.
                  </p>
                </CardContent>
              </Card>
            </div>
          </aside>

          <main className="min-w-0 space-y-10">
            <section className="relative isolate overflow-hidden rounded-2xl border bg-card shadow-sm">
              <div className="absolute -right-16 -top-24 -z-10 h-72 w-72 rounded-full bg-success-soft blur-3xl" />
              <div className="absolute -bottom-28 right-1/3 -z-10 h-64 w-64 rounded-full bg-warning-soft/70 blur-3xl" />
              <div className="grid gap-8 p-6 sm:p-8 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)] xl:items-center xl:p-10">
                <div className="space-y-5">
                  <Badge variant="success">DESIGN SYSTEM · FOUNDATION</Badge>
                  <div className="space-y-3">
                    <h1 className="max-w-2xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                      Gọn gàng để <span className="text-primary">vận hành nhanh.</span>
                    </h1>
                    <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
                      Ngôn ngữ giao diện thống nhất cho Gia Huy Gas — rõ ràng với nhân viên tại quầy, đủ thông tin cho quản lý và thuận tiện khi mở rộng nghiệp vụ.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary"><CheckCircle2 className="h-3.5 w-3.5" /> Dễ đọc, dễ hiểu</Badge>
                    <Badge variant="secondary"><Activity className="h-3.5 w-3.5" /> Ít thao tác</Badge>
                    <Badge variant="secondary"><Package className="h-3.5 w-3.5" /> Tái sử dụng</Badge>
                  </div>
                  <div className="flex flex-wrap gap-3 pt-1">
                    <Button asChild>
                      <a href="#components">Xem thành phần <ChevronRight className="h-4 w-4" /></a>
                    </Button>
                    <Button variant="outline" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
                      {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                      Thử chế độ {theme === 'light' ? 'tối' : 'sáng'}
                    </Button>
                  </div>
                </div>

                <div className="rounded-xl border bg-background/85 p-4 shadow-md backdrop-blur">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground">TỔNG QUAN HÔM NAY</p>
                      <p className="mt-1 text-sm font-bold">Hoạt động cửa hàng</p>
                    </div>
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-success-soft text-success"><LayoutDashboard className="h-5 w-5" /></span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border bg-card p-3">
                      <div className="mb-2 flex items-center gap-2 text-muted-foreground"><ShoppingCart className="h-4 w-4" /><span className="text-xs">Đơn hàng</span></div>
                      <p className="text-2xl font-bold tabular-nums">28</p>
                      <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-success"><ArrowUpRight className="h-3 w-3" /> 12% so với hôm qua</p>
                    </div>
                    <div className="rounded-lg border bg-card p-3">
                      <div className="mb-2 flex items-center gap-2 text-muted-foreground"><Wallet className="h-4 w-4" /><span className="text-xs">Đã thu</span></div>
                      <p className="text-2xl font-bold tabular-nums">8,4tr</p>
                      <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-success"><ArrowUpRight className="h-3 w-3" /> 8% so với hôm qua</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between rounded-lg bg-muted/70 p-3">
                    <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-md bg-warning-soft text-warning"><Bell className="h-4 w-4" /></span><span className="text-xs font-medium">Kho có 2 mặt hàng sắp hết</span></div>
                    <Badge variant="warning">Cần chú ý</Badge>
                  </div>
                </div>
              </div>
            </section>

            <section id="colors" className="scroll-mt-28">
              <SectionHeading
                eyebrow="01 · Color system"
                title="Bảng màu"
                description="Xanh ngọc đậm tạo cảm giác tin cậy và là màu hành động chính. Nền trung tính giúp bảng dữ liệu dễ đọc; hổ phách và đỏ chỉ dành cho cảnh báo có ý nghĩa."
              />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                {colorTokens.map((color) => (
                  <div key={color.token} className="group relative">
                    <ColorSwatch {...color} />
                    <button
                      type="button"
                      onClick={() => void copyToken(color.token)}
                      className="absolute right-2 top-2 rounded-md bg-card/90 p-1.5 text-muted-foreground opacity-0 shadow-sm transition-opacity hover:text-foreground focus:opacity-100 group-hover:opacity-100"
                      aria-label={`Sao chép token ${color.token}`}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Bấm biểu tượng sao chép trên mỗi ô để lấy tên CSS token. Đổi bảng màu tại <code className="rounded bg-muted px-1.5 py-0.5 font-mono">shared/styles/tokens.css</code>.</p>
            </section>

            <section id="typography" className="scroll-mt-28">
              <SectionHeading
                eyebrow="02 · Typography"
                title="Kiểu chữ và phân cấp"
                description="Dùng font sans hỗ trợ tiếng Việt, nét chữ trung tính, phân cấp rõ ràng. Số tiền và số lượng dùng tabular numerals để các cột thẳng hàng."
              />
              <SectionCard>
                <CardContent className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(16rem,0.8fr)] lg:p-6">
                  <div className="space-y-5">
                    <div className="border-b pb-4">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Display / 4xl</p>
                      <p className="text-4xl font-extrabold tracking-tight">Gia Huy Gas</p>
                    </div>
                    <div className="border-b pb-4">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Heading / 2xl</p>
                      <p className="text-2xl font-bold tracking-tight">Quản lý bán hàng</p>
                    </div>
                    <div className="border-b pb-4">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Body / base</p>
                      <p className="text-base">Theo dõi đơn hàng, khách hàng, tồn kho và công nợ trong cùng một hệ thống.</p>
                    </div>
                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Caption / sm</p>
                      <p className="text-sm text-muted-foreground">Cập nhật lần cuối: 09/12/2026 lúc 10:25</p>
                    </div>
                  </div>
                  <div className="flex flex-col justify-center gap-4 rounded-lg bg-muted/60 p-5">
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground">SỐ TIỀN · TABULAR</p>
                      <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">12.450.000đ</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-md bg-card p-3"><p className="text-xs text-muted-foreground">Số lượng</p><p className="mt-1 text-xl font-semibold tabular-nums">128</p></div>
                      <div className="rounded-md bg-card p-3"><p className="text-xs text-muted-foreground">Còn nợ</p><p className="mt-1 text-xl font-semibold tabular-nums text-destructive">850.000đ</p></div>
                    </div>
                    <p className="text-xs text-muted-foreground">Các cỡ chữ được ánh xạ từ token CSS, không khai báo riêng trên từng trang.</p>
                  </div>
                </CardContent>
              </SectionCard>
            </section>

            <section id="foundations" className="scroll-mt-28">
              <SectionHeading
                eyebrow="03 · Foundations"
                title="Khoảng cách, bo góc và đổ bóng"
                description="Dùng cùng một thang khoảng cách và bán kính để trang danh sách, biểu mẫu và hộp thoại luôn có nhịp điệu nhất quán."
              />
              <div className="grid gap-4 xl:grid-cols-3">
                <SectionCard>
                  <CardHeader><CardTitle>Khoảng cách</CardTitle><CardDescription>Thang 4px, dùng chung cho padding và gap.</CardDescription></CardHeader>
                  <CardContent className="space-y-3">
                    {[2, 3, 4, 6, 8].map((space) => (
                      <div key={space} className="flex items-center gap-3">
                        <span className="w-10 font-mono text-xs text-muted-foreground">{space * 4}px</span>
                        <div className="h-3 rounded-sm bg-primary" style={{ width: `var(--space-${space})` }} />
                      </div>
                    ))}
                  </CardContent>
                </SectionCard>
                <SectionCard>
                  <CardHeader><CardTitle>Bo góc</CardTitle><CardDescription>Hình khối mềm, không quá tròn.</CardDescription></CardHeader>
                  <CardContent className="flex flex-wrap items-end gap-4">
                    {[
                      { radius: 'sm', label: 'Nhỏ', shape: 'rounded-sm' },
                      { radius: 'md', label: 'Chuẩn', shape: 'rounded-md' },
                      { radius: 'lg', label: 'Lớn', shape: 'rounded-lg' },
                      { radius: 'xl', label: 'Thẻ', shape: 'rounded-xl' },
                    ].map((item) => (
                      <div key={item.radius} className="flex flex-col items-center gap-2">
                        <div className={`h-14 w-14 border-2 border-primary bg-success-soft ${item.shape}`} />
                        <span className="text-xs text-muted-foreground">{item.label}</span>
                      </div>
                    ))}
                  </CardContent>
                </SectionCard>
                <SectionCard>
                  <CardHeader><CardTitle>Bóng đổ</CardTitle><CardDescription>Phân tầng vừa đủ để không gây rối mắt.</CardDescription></CardHeader>
                  <CardContent className="grid grid-cols-2 gap-4">
                    <div className="rounded-lg border bg-card p-4 shadow-xs"><p className="text-xs font-semibold">XS</p><p className="mt-1 text-xs text-muted-foreground">Ô nhập</p></div>
                    <div className="rounded-lg border bg-card p-4 shadow-sm"><p className="text-xs font-semibold">SM</p><p className="mt-1 text-xs text-muted-foreground">Thẻ</p></div>
                    <div className="rounded-lg border bg-card p-4 shadow-md"><p className="text-xs font-semibold">MD</p><p className="mt-1 text-xs text-muted-foreground">Menu nổi</p></div>
                    <div className="rounded-lg border bg-card p-4 shadow-lg"><p className="text-xs font-semibold">LG</p><p className="mt-1 text-xs text-muted-foreground">Hộp thoại</p></div>
                  </CardContent>
                </SectionCard>
              </div>
            </section>

            <section id="components" className="scroll-mt-28 space-y-10">
              <div>
                <SectionHeading
                  eyebrow="04 · Components"
                  title="Thành phần giao diện"
                  description="Đây là các khối nền tảng sẽ được tái sử dụng ở những module tiếp theo. Trang nghiệp vụ chỉ bố trí dữ liệu và gọi lại các thành phần tại shared/ui."
                />
              </div>

              <section id="buttons" className="scroll-mt-28">
                <SectionHeading eyebrow="04.1 · Actions" title="Nút thao tác" description="Một kiểu nút chính, các biến thể phụ và trạng thái nguy hiểm được quy định tập trung." />
                <SectionCard>
                  <CardContent className="space-y-5 p-5">
                    <div className="flex flex-wrap items-center gap-3">
                      <Button><Plus className="h-4 w-4" /> Tạo đơn mới</Button>
                      <Button variant="secondary">Thao tác phụ</Button>
                      <Button variant="outline">Viền</Button>
                      <Button variant="ghost">Ít ưu tiên</Button>
                      <Button variant="destructive">Hủy đơn</Button>
                      <Button variant="link">Xem chi tiết</Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 border-t pt-5">
                      <Button size="sm">Nhỏ</Button>
                      <Button size="default">Tiêu chuẩn</Button>
                      <Button size="lg">Lớn</Button>
                      <Button size="icon" variant="outline" aria-label="Tìm kiếm"><Search className="h-4 w-4" /></Button>
                      <Button disabled><Plus className="h-4 w-4" /> Đang xử lý</Button>
                    </div>
                  </CardContent>
                </SectionCard>
              </section>

              <section id="forms" className="scroll-mt-28">
                <SectionHeading eyebrow="04.2 · Forms" title="Ô nhập và điều khiển" description="Nhãn luôn đi cùng ô nhập. Lỗi xác thực sẽ hiển thị ngay dưới trường liên quan ở các biểu mẫu nghiệp vụ." />
                <SectionCard>
                  <CardContent className="grid gap-6 p-5 lg:grid-cols-2">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="sample-customer">Tên khách hàng</Label>
                        <Input id="sample-customer" placeholder="Nhập tên khách hàng" defaultValue="Nguyễn Thị Lan" />
                        <p className="text-xs text-muted-foreground">Ví dụ: tên khách hoặc tên quán.</p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="sample-phone">Số điện thoại</Label>
                        <Input id="sample-phone" inputMode="tel" placeholder="09xx xxx xxx" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="sample-invalid">Trường có lỗi</Label>
                        <Input id="sample-invalid" aria-invalid="true" className="border-destructive focus-visible:ring-destructive/20" defaultValue="abc" />
                        <p className="flex items-center gap-1 text-xs font-medium text-destructive"><CircleHelp className="h-3.5 w-3.5" /> Vui lòng nhập số điện thoại hợp lệ.</p>
                      </div>
                    </div>
                    <div className="space-y-5">
                      <div className="space-y-2">
                        <Label htmlFor="sample-product">Loại sản phẩm</Label>
                        <Select value={productType} onValueChange={setProductType}>
                          <SelectTrigger id="sample-product"><SelectValue placeholder="Chọn sản phẩm" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="gas-large">Gas lớn · 45kg</SelectItem>
                            <SelectItem value="gas-small">Gas nhỏ · 12kg</SelectItem>
                            <SelectItem value="rice">Gạo</SelectItem>
                            <SelectItem value="water">Nước</SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">Giá sẽ được tự động áp theo khách hàng.</p>
                      </div>
                      <div className="flex items-start gap-3 rounded-lg border p-3">
                        <Checkbox id="sample-credit" checked={isChecked} onCheckedChange={(checked: boolean | 'indeterminate') => setIsChecked(checked === true)} />
                        <div className="space-y-1">
                          <Label htmlFor="sample-credit">Cho phép ghi nợ</Label>
                          <p className="text-xs text-muted-foreground">Khách hàng được mua trước, thanh toán sau theo quy tắc công nợ.</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between rounded-lg border p-3">
                        <div className="space-y-1">
                          <Label htmlFor="sample-switch">Nhận thông báo</Label>
                          <p className="text-xs text-muted-foreground">Nhắc khi có công nợ đến hạn.</p>
                        </div>
                        <Switch id="sample-switch" checked={isEnabled} onCheckedChange={setIsEnabled} />
                      </div>
                    </div>
                  </CardContent>
                </SectionCard>
              </section>

              <section id="feedback" className="scroll-mt-28">
                <SectionHeading eyebrow="04.3 · Feedback" title="Huy hiệu trạng thái và phản hồi" description="Mọi nhãn trạng thái nghiệp vụ dùng chung StatusBadge để tránh mỗi màn hình hiển thị một màu khác nhau." />
                <SectionCard>
                  <CardContent className="space-y-5 p-5">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Trạng thái đơn hàng</p>
                      <div className="flex flex-wrap gap-2"><StatusBadge status="MOI" /><StatusBadge status="HOAN_THANH" /><StatusBadge status="HUY" /></div>
                    </div>
                    <div className="space-y-2 border-t pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Thanh toán và công nợ</p>
                      <div className="flex flex-wrap gap-2"><StatusBadge status="DA_TRA" /><StatusBadge status="TRA_MOT_PHAN" /><StatusBadge status="GHI_NO" /></div>
                    </div>
                    <div className="space-y-2 border-t pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tình huống vỏ bình</p>
                      <div className="flex flex-wrap gap-2"><StatusBadge status="V1" showDescription /><StatusBadge status="V2" showDescription /><StatusBadge status="V3" showDescription /><StatusBadge status="V4" showDescription /></div>
                    </div>
                    <div className="space-y-2 border-t pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Nhóm khách hàng</p>
                      <div className="flex flex-wrap gap-2"><StatusBadge status="LE" /><StatusBadge status="QUAN" /></div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 border-t pt-4">
                      <Badge variant="success"><CheckCircle2 className="h-3.5 w-3.5" /> Đã lưu</Badge>
                      <Badge variant="warning"><Bell className="h-3.5 w-3.5" /> Sắp đến hạn</Badge>
                      <Badge variant="destructive">Vượt hạn mức nợ</Badge>
                      <Badge variant="info">Thông tin mới</Badge>
                      <Badge variant="outline">Không áp dụng</Badge>
                    </div>
                    <div className="flex flex-wrap gap-3 border-t pt-4">
                      <Button variant="outline" onClick={() => setToastOpen(true)}><Bell className="h-4 w-4" /> Thử Toast thông báo</Button>
                      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                        <DialogTrigger asChild><Button variant="outline">Mở hộp thoại mẫu</Button></DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Xác nhận thao tác</DialogTitle>
                            <DialogDescription>Đây là mẫu hộp thoại dùng chung. Các hành động như hủy đơn, hoàn cọc hoặc khóa tài khoản sẽ cần xác nhận tương tự.</DialogDescription>
                          </DialogHeader>
                          <div className="rounded-lg bg-muted p-3 text-sm">Thông tin thao tác được trình bày rõ ràng trước khi người dùng xác nhận.</div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setDialogOpen(false)}>Quay lại</Button>
                            <Button onClick={() => setDialogOpen(false)}>Đã hiểu</Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </CardContent>
                </SectionCard>
              </section>

              <section id="data" className="scroll-mt-28">
                <SectionHeading eyebrow="04.4 · Data display" title="Thẻ và bảng dữ liệu" description="Bảng có tiêu đề rõ, số liệu căn phải và trạng thái nhận biết nhanh. Trên điện thoại, bảng dài sẽ được chuyển thành thẻ ở từng module." />
                <div className="grid gap-4 xl:grid-cols-[minmax(15rem,0.8fr)_minmax(0,1.5fr)]">
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                    <Card>
                      <CardContent className="flex items-start justify-between p-5">
                        <div>
                          <p className="text-sm font-medium text-muted-foreground">Doanh thu đã thu</p>
                          <p className="mt-2 text-2xl font-bold tabular-nums">8.450.000đ</p>
                          <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-success"><ArrowUpRight className="h-3.5 w-3.5" /> 8,2% so với hôm qua</p>
                        </div>
                        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-success-soft text-success"><Wallet className="h-5 w-5" /></span>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="flex items-start justify-between p-5">
                        <div>
                          <p className="text-sm font-medium text-muted-foreground">Công nợ cần thu</p>
                          <p className="mt-2 text-2xl font-bold tabular-nums">1.250.000đ</p>
                          <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-warning"><ArrowDownRight className="h-3.5 w-3.5" /> 3 khoản đến hạn</p>
                        </div>
                        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-warning-soft text-warning"><Bell className="h-5 w-5" /></span>
                      </CardContent>
                    </Card>
                  </div>
                  <Card className="min-w-0 overflow-hidden">
                    <CardHeader className="flex-row items-center justify-between space-y-0">
                      <div><CardTitle>Đơn hàng gần đây</CardTitle><CardDescription>Mẫu bảng dùng chung</CardDescription></div>
                      <Button size="sm" variant="outline">Xem tất cả <ChevronRight className="h-4 w-4" /></Button>
                    </CardHeader>
                    <CardContent className="p-0">
                      <Table>
                        <TableHeader>
                          <TableRow className="hover:bg-transparent">
                            <TableHead>Mã đơn / Khách hàng</TableHead>
                            <TableHead className="hidden md:table-cell">Sản phẩm</TableHead>
                            <TableHead className="text-right">Thành tiền</TableHead>
                            <TableHead>Trạng thái</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {sampleOrders.map((order) => (
                            <TableRow key={order.code}>
                              <TableCell>
                                <p className="font-semibold">{order.code}</p>
                                <p className="mt-1 text-xs text-muted-foreground">{order.customer}</p>
                              </TableCell>
                              <TableCell className="hidden text-muted-foreground md:table-cell">{order.product}</TableCell>
                              <TableCell className="text-right font-semibold tabular-nums">{order.amount}</TableCell>
                              <TableCell><StatusBadge status={order.status} /></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </div>
              </section>
            </section>

            <section className="rounded-xl border bg-muted/50 p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-sm font-bold">Bước 1 · Hệ thống thiết kế</p>
                  <p className="text-sm text-muted-foreground">Các thành phần nền tảng đã được gom vào shared/ui và dùng chung một nguồn token.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="success"><Check className="h-3.5 w-3.5" /> Nền tảng đã dựng</Badge>
                  <Button size="sm" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Về đầu trang</Button>
                </div>
              </div>
            </section>
          </main>
        </div>

        <Toast open={toastOpen} onOpenChange={setToastOpen} duration={3200}>
          <ToastTitle className="text-sm font-semibold">Đã thực hiện thao tác</ToastTitle>
          <ToastDescription className="mt-1 text-xs text-muted-foreground">Mẫu thông báo Toast của Gia Huy Gas đang hoạt động.</ToastDescription>
        </Toast>
        <ToastViewport />

        <footer className="border-t bg-card">
          <div className="mx-auto flex max-w-screen-2xl flex-col gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <span>Gia Huy Gas</span>
            <span>Design System · Foundation 01</span>
          </div>
        </footer>
      </div>
    </ToastProvider>
  )
}
