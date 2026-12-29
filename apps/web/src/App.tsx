import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ConfirmDialogHost } from './components/ConfirmDialogHost';
import { ToastContainer } from './components/ToastContainer';
import { AuthPage } from './features/auth/AuthPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { EditorPage } from './features/editor/EditorPage';
import { PrintRenderPage } from './features/render/PrintRenderPage';
import { PublicCvPage } from './features/render/PublicCvPage';
import { VaultPage } from './features/vault/VaultPage';
import { useAuthStore } from './stores/auth.store';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB] p-6">
          <div className="w-full max-w-md rounded-lg border border-[#FECACA] bg-white p-6 text-xs shadow-sm">
            <h2 className="text-sm font-bold text-[#991B1B]">Đã xảy ra lỗi hiển thị</h2>
            <p className="mt-2 font-mono text-[11px] text-[#475569]">
              {this.state.error.message}
            </p>
            <button
              onClick={() => {
                this.setState({ error: null });
                window.location.href = '/';
              }}
              className="mt-4 rounded-md bg-[#2563EB] px-4 py-2 font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Quay lại trang chủ
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, initialized } = useAuthStore();
  if (!initialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB] text-xs text-[#64748B]">
        Đang tải...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

export const App: React.FC = () => {
  const { init, setUser } = useAuthStore();

  useEffect(() => {
    init();
    const onExpired = () => setUser(null);
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [init, setUser]);

  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AuthPage />} />
          <Route path="/render/cv/:id" element={<PrintRenderPage />} />
          <Route path="/public/:slugOrToken" element={<PublicCvPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vault"
            element={
              <ProtectedRoute>
                <VaultPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/editor/:id"
            element={
              <ProtectedRoute>
                <EditorPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastContainer />
        <ConfirmDialogHost />
      </BrowserRouter>
    </AppErrorBoundary>
  );
};

export default App;
