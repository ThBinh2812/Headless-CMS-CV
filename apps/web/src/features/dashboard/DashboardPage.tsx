import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Copy, Loader2, Trash2 } from 'lucide-react';
import { AppNavbar } from '../../components/AppNavbar';
import { TemplateWireframe } from '../../components/TemplateWireframe';
import { api } from '../../lib/api';
import { confirmAction } from '../../stores/confirm.store';
import { useToastStore } from '../../stores/toast.store';
import { JdCreateCvModal, TemplateListItem } from './JdCreateCvModal';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const showToast = useToastStore((s) => s.show);

  const [cvs, setCvs] = useState<any[]>([]);
  const [templates, setTemplates] = useState<TemplateListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showJdModal, setShowJdModal] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [cvRes, tplRes] = await Promise.all([api.get('/cvs'), api.get('/templates')]);
      setCvs(cvRes.data);
      setTemplates(tplRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const createFromTemplate = async (slug: string, name: string) => {
    const { data } = await api.post('/cvs', {
      title: name,
      templateSlug: slug,
      hydrateFromProfile: true,
    });
    navigate(`/editor/${data._id}`);
  };

  const duplicateCv = async (id: string) => {
    await api.post(`/cvs/${id}/duplicate`);
    fetchAll();
  };

  const deleteCv = async (cv: { _id: string; title: string }) => {
    const ok = await confirmAction({
      title: 'Xóa bản CV này?',
      description: `Bản CV "${cv.title}" và toàn bộ lịch sử phiên bản của nó sẽ bị xóa vĩnh viễn. Bạn có chắc chắn muốn tiếp tục?`,
      confirmLabel: 'Xóa CV',
      cancelLabel: 'Giữ lại',
      variant: 'danger',
    });
    if (!ok) return;
    await api.delete(`/cvs/${cv._id}`);
    showToast({ variant: 'success', message: `Đã xóa CV "${cv.title}".` });
    fetchAll();
  };

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-[#0F172A]">
      <AppNavbar
        rightSlot={
          <button
            onClick={() => setShowJdModal(true)}
            className="rounded-md bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
          >
            Tạo CV ngay
          </button>
        }
      />

      {/* Compact Professional Navy Banner */}
      <section className="bg-[#131B36] text-white">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-6 py-10 md:flex-row md:items-center">
          <div className="max-w-xl">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Tạo CV chuyên nghiệp cùng Trợ lý AI trong vài phút
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#CBD5E1]">
              Dán mô tả công việc hoặc đường dẫn tuyển dụng để AI tự động tổng hợp từ Hồ sơ gốc của
              bạn, dựng bố cục chuẩn A4 và xuất PDF sắc nét.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                onClick={() => setShowJdModal(true)}
                className="flex items-center gap-2 rounded-md bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
              >
                Tạo CV từ JD <ArrowRight size={14} />
              </button>
              <Link
                to="/vault"
                className="rounded-md border border-white/20 px-4 py-2.5 text-xs font-medium text-white transition hover:bg-white/10"
              >
                Cập nhật hồ sơ gốc
              </Link>
            </div>
            <div className="mt-5 flex flex-wrap gap-5 text-[11px] text-[#94A3B8]">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={13} className="text-[#60A5FA]" /> AI dựng CV minh bạch từ Hồ sơ gốc
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={13} className="text-[#60A5FA]" /> Xuất PDF chuẩn A4 sắc nét
              </span>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl space-y-10 px-6 py-10">
        {/* User CVs Table */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">CV của bạn</h2>
              <p className="text-xs text-[#64748B]">Quản lý và mở lại các bản CV đã tạo.</p>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 py-8 text-xs text-[#64748B]">
              <Loader2 size={14} className="animate-spin text-[#2563EB]" /> Đang tải...
            </div>
          ) : cvs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center">
              <p className="text-sm font-semibold text-[#0F172A]">Bạn chưa có bản CV nào</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Chọn một mẫu CV tiêu biểu bên dưới hoặc tạo tự động từ JD.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xs">
              <div className="grid grid-cols-12 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-2.5 text-[11px] font-semibold text-[#64748B]">
                <div className="col-span-6">Tên CV</div>
                <div className="col-span-2">Trạng thái</div>
                <div className="col-span-2">Cập nhật</div>
                <div className="col-span-2 text-right">Thao tác</div>
              </div>
              <div className="divide-y divide-[#F1F5F9]">
                {cvs.map((cv) => (
                  <div
                    key={cv._id}
                    className="grid grid-cols-12 items-center px-5 py-3.5 text-sm transition hover:bg-[#F8FAFC]"
                  >
                    <div className="col-span-6 pr-4">
                      <Link
                        to={`/editor/${cv._id}`}
                        className="font-semibold text-[#0F172A] hover:text-[#2563EB]"
                      >
                        {cv.title}
                      </Link>
                    </div>
                    <div className="col-span-2 text-xs text-[#64748B]">
                      {cv.visibility === 'public'
                        ? 'Công khai'
                        : cv.visibility === 'unlisted'
                          ? 'Qua đường dẫn'
                          : 'Riêng tư'}
                    </div>
                    <div className="col-span-2 text-xs text-[#64748B]">
                      {new Date(cv.updatedAt).toLocaleDateString('vi-VN')}
                    </div>
                    <div className="col-span-2 flex items-center justify-end gap-1.5">
                      <Link
                        to={`/editor/${cv._id}`}
                        className="rounded-md bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                      >
                        Chỉnh sửa
                      </Link>
                      <button
                        title="Nhân bản"
                        onClick={() => duplicateCv(cv._id)}
                        className="rounded p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        title="Xóa"
                        onClick={() => deleteCv(cv)}
                        className="rounded p-1.5 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Featured Templates with shared TemplateWireframe */}
        <section>
          <div className="mb-4">
            <h2 className="text-lg font-bold text-[#0F172A]">Mẫu CV tiêu biểu</h2>
            <p className="text-xs text-[#64748B]">
              Thiết kế tối giản, tổ chức theo từng khối rõ ràng để kéo thả linh hoạt không bể bố cục.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {templates.map((tpl) => (
              <div
                key={tpl.slug}
                className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-xs transition hover:border-[#2563EB]/60"
              >
                <div>
                  <TemplateWireframe slug={tpl.slug} />
                  <h3 className="mt-3.5 text-sm font-bold text-[#0F172A]">{tpl.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{tpl.description}</p>
                </div>
                <button
                  onClick={() => createFromTemplate(tpl.slug, tpl.name)}
                  className="mt-4 w-full rounded-md border border-[#CBD5E1] bg-white py-2 text-xs font-semibold text-[#0F172A] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                >
                  Dùng mẫu này
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>

      <JdCreateCvModal
        open={showJdModal}
        onClose={() => setShowJdModal(false)}
        templates={templates}
        onCreated={(cvId) => navigate(`/editor/${cvId}?aiGenerated=1`)}
      />
    </div>
  );
};
