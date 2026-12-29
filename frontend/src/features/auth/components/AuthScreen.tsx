import type { ReactNode } from 'react'

const PILLS = ['Bán hàng & Vỏ bình', 'Tồn kho kép', 'VietQR tự động'] as const

/** Khung đăng nhập & đổi mật khẩu phong cách Dark Navy có chiều sâu, đồng bộ thương hiệu Gia Huy Gas. */
export function AuthScreen({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <main
      className="dark relative flex min-h-screen items-center justify-center overflow-hidden p-4 text-foreground sm:p-6"
      style={{
        background:
          'radial-gradient(ellipse 60% 48% at 18% 15%, hsl(212 88% 36% / 0.34), transparent 68%), radial-gradient(ellipse 52% 45% at 85% 82%, hsl(24 92% 46% / 0.18), transparent 68%), radial-gradient(ellipse 46% 38% at 78% 14%, hsl(236 65% 40% / 0.22), transparent 68%), linear-gradient(155deg, #071122 0%, #0b1830 52%, #081224 100%)',
      }}
    >
      {/* Lưới chấm nền cực mảnh tạo cảm giác hiện đại */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-[0.07]"
        style={{
          backgroundImage: 'radial-gradient(#93c5fd 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      <div className="relative z-10 grid w-full max-w-[900px] overflow-hidden rounded-3xl border border-white/10 bg-[#0d1a30]/92 shadow-[0_32px_80px_-20px_rgba(2,8,22,0.88)] backdrop-blur-xl lg:grid-cols-[1.05fr_1fr]">
        {/* Cột trái: Trưng bày thương hiệu & bình gas tối giản */}
        <section
          aria-hidden="true"
          className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0e3470] via-[#113f88] to-[#081c3f] p-9 text-white lg:flex"
        >
          {/* Quầng sáng đa sắc dịu tạo chiều sâu */}
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/2 h-64 w-72 -translate-x-1/2 rounded-full bg-orange-500/22 blur-3xl" />

          {/* Logo thương hiệu */}
          <div className="relative z-10 flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/12 p-1.5 ring-1 ring-white/20 backdrop-blur-sm shadow-[0_8px_22px_-4px_rgba(3,10,24,0.45)]">
              <img
                src="/images/logo-giahuy.png"
                alt=""
                className="h-full w-full object-contain"
              />
            </span>
            <div>
              <p className="text-lg font-extrabold leading-tight tracking-tight text-white">Gia Huy Gas</p>
              <p className="text-xs font-medium text-sky-100/75">Quản lý phân phối · Nha Trang</p>
            </div>
          </div>

          {/* Hình bình gas trung tâm nổi bật + nền ấm nhẹ */}
          <div className="relative z-10 my-5 flex flex-col items-center justify-center">
            <div className="relative flex h-56 w-56 items-center justify-center">
              <div className="pointer-events-none absolute inset-5 rounded-full border border-white/10 bg-white/[0.04] backdrop-blur-xs" />
              <div className="pointer-events-none absolute bottom-3 h-8 w-32 rounded-full bg-amber-400/30 blur-xl" />
              <img
                src="/images/sidebar-gas-cylinder.png"
                alt=""
                className="relative z-10 h-48 w-auto object-contain drop-shadow-[0_18px_28px_rgba(3,10,24,0.65)]"
              />
            </div>
          </div>

          {/* Tagline gọn 2 dòng + 3 nhãn tính năng tối giản */}
          <div className="relative z-10 space-y-3.5 text-center">
            <h2 className="text-xl font-bold leading-snug tracking-tight text-white">
              Quản lý bán hàng &amp; tồn kho
              <br />
              nhanh gọn, chuẩn xác mỗi ngày.
            </h2>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {PILLS.map((label) => (
                <span
                  key={label}
                  className="rounded-full border border-white/15 bg-white/[0.08] px-3 py-1 text-[11px] font-medium text-sky-100/90 backdrop-blur-xs"
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Cột phải: Biểu mẫu đăng nhập */}
        <section className="flex flex-col justify-center p-7 sm:p-10">
          <div className="mx-auto w-full max-w-sm space-y-6">
            <header className="space-y-2 text-center lg:text-left">
              <div className="mb-3 flex flex-col items-center gap-2 lg:hidden">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 p-1.5 ring-1 ring-white/15 shadow-[0_8px_20px_-4px_rgba(3,10,24,0.45)]">
                  <img
                    src="/images/logo-giahuy.png"
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-contain"
                  />
                </span>
                <p className="text-[11px] font-bold uppercase tracking-label text-sky-300">Gia Huy Gas · Nha Trang</p>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-[26px]">{title}</h1>
              {description ? <p className="text-sm leading-relaxed text-slate-400">{description}</p> : null}
            </header>

            {children}
          </div>
        </section>
      </div>
    </main>
  )
}
