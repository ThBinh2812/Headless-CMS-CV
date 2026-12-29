import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  FileText,
  FolderGit2,
  Loader2,
  LogOut,
  UserCheck,
  UserRound,
} from 'lucide-react';
import { useAuthStore } from '../stores/auth.store';
import { confirmAction } from '../stores/confirm.store';
import { useToastStore } from '../stores/toast.store';
import { Modal } from './Modal';

export const BrandLogo: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => (
  <span className="inline-flex items-center gap-2 font-bold tracking-tight text-white">
    <span
      className={`flex items-center justify-center rounded-md bg-[#2563EB] text-white ${size === 'sm' ? 'h-6 w-6 rounded' : 'h-7 w-7'
        }`}
    >
      <FileText size={size === 'sm' ? 13 : 15} />
    </span>
    <span className={size === 'sm' ? 'text-xs' : 'text-sm'}>ModuCV</span>
  </span>
);

interface AppNavbarProps {
  rightSlot?: React.ReactNode;
}

export const AppNavbar: React.FC<AppNavbarProps> = ({ rightSlot }) => {
  const { user, logout, upgradeGuestAccount, loading } = useAuthStore();
  const showToast = useToastStore((s) => s.show);
  const { pathname } = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [upgradeError, setUpgradeError] = useState('');

  useEffect(() => {
    if (!menuOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const navItems = [
    { to: '/', label: 'Danh sách CV' },
    { to: '/vault', label: 'Hồ sơ gốc & Dự án' },
  ];

  const handleLogout = async () => {
    setMenuOpen(false);
    if (user?.isGuest) {
      const ok = await confirmAction({
        title: 'Thoát phiên dùng thử?',
        description:
          'Bạn đang dùng tài khoản khách. Nếu thoát bây giờ, bạn sẽ không thể đăng nhập lại các CV vừa tạo. Bạn có thể bấm "Lưu tài khoản" trước để giữ toàn bộ dữ liệu.',
        confirmLabel: 'Vẫn thoát',
        cancelLabel: 'Ở lại',
        variant: 'danger',
      });
      if (!ok) return;
    }
    await logout();
  };

  const handleUpgradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpgradeError('');
    try {
      await upgradeGuestAccount(fullName, email, password);
      setUpgradeOpen(false);
      setFullName('');
      setEmail('');
      setPassword('');
      showToast({
        variant: 'success',
        message: 'Đã lưu thành tài khoản chính thức — toàn bộ CV và hồ sơ của bạn được giữ nguyên.',
      });
    } catch (err: any) {
      setUpgradeError(err?.response?.data?.message || 'Không thể lưu tài khoản. Vui lòng thử lại.');
    }
  };

  return (
    <>
      <header className="border-b border-white/10 bg-[#131B36] text-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center">
              <BrandLogo />
            </Link>
            <nav className="flex items-center gap-6 text-xs font-medium">
              {navItems.map((item) => {
                const active = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`py-4 transition ${active
                      ? 'border-b-2 border-[#2563EB] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                      }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Clean 2-slot right area: Compact User Menu Dropdown + Primary CTA */}
          <div className="flex items-center gap-3 text-xs">
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white transition hover:border-white/30 hover:bg-white/10"
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${user?.isGuest ? 'bg-[#F59E0B]/20 text-[#FCD34D]' : 'bg-[#2563EB]/40 text-[#93C5FD]'
                    }`}
                >
                  <UserRound size={11} />
                </span>
                <span className="max-w-[140px] truncate">
                  {user?.isGuest ? 'Khách · Dùng thử' : user?.fullName || 'Tài khoản'}
                </span>
                <ChevronDown
                  size={13}
                  className={`text-[#94A3B8] transition-transform ${menuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {menuOpen && (
                <div className="absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] shadow-xl">
                  <div className="border-b border-[#F1F5F9] bg-[#F8FAFC] px-3.5 py-2.5">
                    <div className="truncate text-xs font-semibold text-[#0F172A]">
                      {user?.isGuest ? 'Phiên dùng thử (Khách)' : user?.fullName}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[#64748B]">
                      {user?.isGuest
                        ? 'Lưu thành tài khoản để không mất CV đã tạo'
                        : user?.email}
                    </div>
                  </div>

                  <div className="p-1.5">
                    {user?.isGuest && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setUpgradeError('');
                          setUpgradeOpen(true);
                        }}
                        className="mb-1 flex w-full items-center gap-2 rounded-md bg-[#EFF6FF] px-2.5 py-2 text-left text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
                      >
                        <UserCheck size={14} /> Lưu thành tài khoản chính thức
                      </button>
                    )}

                    <Link
                      to="/vault"
                      onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs text-[#334155] transition hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                    >
                      <FolderGit2 size={14} className="text-[#64748B]" /> Hồ sơ gốc & Dự án GitHub
                    </Link>

                    <div className="my-1 h-px bg-[#F1F5F9]" />

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-[#DC2626] transition hover:bg-[#FEF2F2]"
                    >
                      <LogOut size={14} />{' '}
                      {user?.isGuest ? 'Thoát phiên dùng thử' : 'Đăng xuất'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {rightSlot}
          </div>
        </div>
      </header>

      <Modal
        open={upgradeOpen}
        onClose={() => !loading && setUpgradeOpen(false)}
        closeDisabled={loading}
        title="Đăng ký tài khoản chính thức"
        maxWidth="sm"
      >
        <form onSubmit={handleUpgradeSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="mb-1 block font-medium text-[#334155]">Họ và tên</label>
            <input
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nguyễn Văn A"
              className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-[#334155]">Email</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-[#334155]">Mật khẩu</label>
            <input
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
              className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          {upgradeError && (
            <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[#991B1B]">
              {upgradeError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => setUpgradeOpen(false)}
              className="rounded-md border border-[#CBD5E1] px-3.5 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A]"
            >
              Để sau
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {loading && <Loader2 size={13} className="animate-spin" />}
              Lưu tài khoản
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
