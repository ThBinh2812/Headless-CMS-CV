import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FileCheck2,
  LayoutGrid,
  Loader2,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { BrandLogo } from '../../components/AppNavbar';
import { useAuthStore } from '../../stores/auth.store';

const HIGHLIGHTS = [
  {
    icon: Sparkles,
    title: 'Tự động dựng CV từ JD & GitHub',
    description:
      'Dán mô tả công việc để AI tổng hợp kinh nghiệm từ Hồ sơ gốc và đọc trực tiếp dự án GitHub của bạn.',
  },
  {
    icon: LayoutGrid,
    title: 'Kéo thả theo khối & chia cột linh hoạt',
    description:
      'Chỉnh sửa trực quan trên trang A4, chia 2–4 cột tức thì và đổi bố cục toàn trang mà không lo mất dữ liệu.',
  },
  {
    icon: FileCheck2,
    title: 'Xuất PDF chuẩn ATS & bảo mật liên hệ',
    description:
      'Xuất PDF A4 chuẩn vector giữ nguyên font tiếng Việt, hỗ trợ ẩn Email/SĐT nhạy cảm khi chia sẻ link công khai.',
  },
];

export const AuthPage: React.FC = () => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [guestLoading, setGuestLoading] = useState(false);

  const { login, register, loginAsGuest, loading } = useAuthStore();
  const navigate = useNavigate();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(fullName, email, password);
      }
      navigate('/');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Không thể xác thực. Vui lòng kiểm tra lại.');
    }
  };

  const handleGuestTrial = async () => {
    setError('');
    setGuestLoading(true);
    try {
      await loginAsGuest();
      navigate('/');
    } catch (err: any) {
      setError(
        err?.response?.data?.message || 'Không thể khởi tạo phiên dùng thử. Vui lòng thử lại.',
      );
    } finally {
      setGuestLoading(false);
    }
  };

  const busy = loading || guestLoading;

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F7FB] text-[#0F172A]">
      {/* Clean Navy Top Bar */}
      <header className="border-b border-white/10 bg-[#131B36] px-6 py-3.5 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <BrandLogo />
          <span className="hidden text-xs text-[#94A3B8] sm:inline">
            Headless CV Studio · Chuẩn ATS & PDF A4
          </span>
        </div>
      </header>

      {/* Main 2-Column Intro + Auth Layout */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-6 py-10 lg:py-14">
        <div className="grid w-full items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Product Overview & Clean A4 Wireframe */}
          <div className="space-y-7 lg:col-span-7">
            <div className="space-y-3">
              <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl lg:text-[34px] lg:leading-[1.2]">
                Tạo CV chuyên nghiệp, chuẩn ATS trong vài phút
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-[#475569]">
                ModuCV tách biệt nội dung hồ sơ và bố cục trình bày. Bạn chỉ cần nhập thông tin một
                lần, để AI hỗ trợ tối ưu theo từng tin tuyển dụng và tinh chỉnh trực tiếp trên trang
                A4.
              </p>
            </div>

            <div className="space-y-4">
              {HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-3.5">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#2563EB] shadow-2xs">
                      <Icon size={15} />
                    </span>
                    <div>
                      <h2 className="text-xs font-bold text-[#0F172A] sm:text-[13px]">
                        {item.title}
                      </h2>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Crisp Minimal A4 Studio Wireframe Preview */}
            <div className="hidden rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:block">
              <div className="mb-2.5 flex items-center justify-between border-b border-[#F1F5F9] pb-2 text-[11px] text-[#64748B]">
                <span className="font-semibold text-[#0F172A]">ModuCV Studio · A4 Free-form</span>
                <span className="font-mono text-[10px] text-[#94A3B8]">794 × 1123px · ATS Ready</span>
              </div>
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-3 space-y-1.5 rounded-md border border-[#F1F5F9] bg-[#F8FAFC] p-2">
                  <div className="h-1.5 w-12 rounded-xs bg-[#94A3B8]/60" />
                  <div className="h-2 w-full rounded-xs bg-[#DBEAFE]" />
                  <div className="h-2 w-4/5 rounded-xs bg-[#E2E8F0]" />
                  <div className="h-2 w-11/12 rounded-xs bg-[#E2E8F0]" />
                  <div className="h-2 w-3/4 rounded-xs bg-[#E2E8F0]" />
                </div>
                <div className="col-span-6 flex h-28 overflow-hidden rounded-md border border-[#CBD5E1] bg-white p-2 shadow-2xs">
                  <div className="w-[34%] space-y-1.5 rounded-xs bg-[#131B36] p-2">
                    <div className="h-2 w-4/5 rounded-xs bg-white/90" />
                    <div className="h-1.5 w-3/5 rounded-xs bg-[#60A5FA]" />
                    <div className="mt-2 space-y-1">
                      <div className="h-1 w-full rounded-xs bg-white/25" />
                      <div className="h-1 w-4/5 rounded-xs bg-white/25" />
                    </div>
                  </div>
                  <div className="flex-1 space-y-2 pl-2.5 pt-0.5">
                    <div className="space-y-1">
                      <div className="h-1.5 w-14 rounded-xs bg-[#2563EB]" />
                      <div className="h-1.5 w-full rounded-xs bg-[#E2E8F0]" />
                      <div className="h-1.5 w-5/6 rounded-xs bg-[#E2E8F0]" />
                    </div>
                    <div className="space-y-1">
                      <div className="h-1.5 w-16 rounded-xs bg-[#131B36]" />
                      <div className="h-1.5 w-full rounded-xs bg-[#E2E8F0]" />
                      <div className="h-1.5 w-3/4 rounded-xs bg-[#E2E8F0]" />
                    </div>
                  </div>
                </div>
                <div className="col-span-3 space-y-1.5 rounded-md border border-[#F1F5F9] bg-[#F8FAFC] p-2">
                  <div className="h-1.5 w-14 rounded-xs bg-[#94A3B8]/60" />
                  <div className="grid grid-cols-2 gap-1">
                    <div className="h-4 rounded-xs border border-[#CBD5E1] bg-white" />
                    <div className="h-4 rounded-xs border border-[#2563EB] bg-[#EFF6FF]" />
                  </div>
                  <div className="h-2 w-full rounded-xs bg-[#E2E8F0]" />
                  <div className="h-2 w-4/5 rounded-xs bg-[#E2E8F0]" />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Auth Card + Guest Trial CTA */}
          <div className="flex justify-center lg:col-span-5 lg:justify-end">
            <div className="w-full max-w-[400px] rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-sm">
              <div className="mb-5">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  {mode === 'login' ? 'Đăng nhập ModuCV' : 'Tạo tài khoản ModuCV'}
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  {mode === 'login'
                    ? 'Tiếp tục quản lý hồ sơ và các bản CV của bạn.'
                    : 'Tạo tài khoản miễn phí để lưu trữ CV lâu dài.'}
                </p>
              </div>

              <div className="mb-5 flex border-b border-[#E2E8F0] text-xs font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className={`flex-1 pb-2.5 transition ${mode === 'login'
                      ? 'border-b-2 border-[#2563EB] text-[#2563EB]'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                  className={`flex-1 pb-2.5 transition ${mode === 'register'
                      ? 'border-b-2 border-[#2563EB] text-[#2563EB]'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                >
                  Đăng ký
                </button>
              </div>

              <form onSubmit={onSubmit} className="space-y-3.5">
                {mode === 'register' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#334155]">
                      Họ và tên
                    </label>
                    <input
                      required
                      minLength={2}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#334155]">Email</label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#334155]">Mật khẩu</label>
                  <input
                    required
                    type="password"
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                {error && (
                  <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#2563EB] py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  {loading && !guestLoading && <Loader2 size={14} className="animate-spin" />}
                  {mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
                </button>
              </form>

              {/* Divider + Guest Trial CTA */}
              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#E2E8F0]" />
                <span className="text-[11px] font-medium text-[#94A3B8]">hoặc</span>
                <div className="h-px flex-1 bg-[#E2E8F0]" />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleGuestTrial}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] py-2.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] disabled:opacity-50"
              >
                {guestLoading ? (
                  <Loader2 size={14} className="animate-spin text-[#2563EB]" />
                ) : (
                  <UserRound size={14} className="text-[#2563EB]" />
                )}
                <span>Dùng thử ngay với tài khoản Khách</span>
                {!guestLoading && <ArrowRight size={13} />}
              </button>

              <p className="mt-2.5 text-center text-[11px] leading-relaxed text-[#64748B]">
                Tạo sẵn CV mẫu để trải nghiệm ngay Editor, Trợ lý AI & xuất PDF. Bạn có thể lưu
                thành tài khoản chính thức bất kỳ lúc nào.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
