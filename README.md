# ModuCV — Agentic Headless CMS & Free-form Canvas CV Studio

Hệ thống tạo và quản lý CV chuẩn **Headless CMS**, kết hợp **Free-form Canvas A4**, **LangChain ReAct AI Agent**, **Playwright WebReader** (đọc GitHub public & link JD), **JWT Refresh Token Rotation lưu MongoDB**, và **xuất PDF A4 chuẩn vector/ATS bằng Playwright** (không cần Docker).

## Kiến trúc Monorepo

- `packages/shared` (`@cv-cms/shared`): Zod schemas cho Normalized Free-form Node Graph, Component Registry, Atomic Patch Operations, Data Binding/Masking engine, Layout Outline rút gọn token, và các A4 Blueprints (kể cả Trang trống).
- `apps/api` (`@cv-cms/api`): Backend **NestJS + MongoDB (Mongoose)** gồm:
  - `AuthModule`: JWT Access Token + Refresh Token lưu dạng hash SHA-256 trong MongoDB, hỗ trợ Rotation, Reuse Detection, và phiên Khách dùng thử (nâng cấp sang tài khoản chính thức).
  - `ProfilesModule`: Master Profile (Hồ sơ gốc / Content Vault) với Dynamic Collections.
  - `CvsModule`: Normalized Free-form CV Documents, Versioning Snapshots (Restore), Public Headless API có tự động che trường nhạy cảm (`hideSensitiveOnPublic`).
  - `WebReaderModule`: Đọc nội dung sạch từ trang web JD / Portfolio và kho mã nguồn GitHub public bằng Playwright (nén manifest tiết kiệm token, cache tự động).
  - `AgentModule`: LangChain + LangGraph ReAct Agent (`ChatOpenAI` đổi provider dễ dàng trong `.env`) với bộ 6 tool (`inspect_canvas`, `read_master_profile`, `read_node_details`, `read_url`, `save_cv`, `propose_canvas_patches`) và SSE Streaming.
  - `PdfModule`: Xuất PDF A4/Letter chuẩn pixel & ATS-friendly bằng Playwright Chromium.
- `apps/web` (`@cv-cms/web`): Frontend **React 19 + Vite + TypeScript + Tailwind CSS v4 + Zustand + Immer** với Free-form Canvas A4, kéo thả/chia cột lưới, Undo/Redo, Layer Tree, Inspector, AI Co-pilot SSE Preview và PDF Live Preview.

## Cấu hình `.env` (Không dùng Docker)

Sao chép `apps/api/.env.example` thành `apps/api/.env` và chỉnh các biến cần thiết:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/headless-cms-cv-v2

# Đổi LLM Provider dễ dàng tại đây (OpenAI-compatible cho LangChain):
# Gemini:     LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/ | LLM_MODEL=gemini-2.5-flash
# OpenAI:     LLM_BASE_URL=https://api.openai.com/v1                                 | LLM_MODEL=gpt-4o-mini
# OpenRouter: LLM_BASE_URL=https://openrouter.ai/api/v1                              | LLM_MODEL=google/gemini-2.5-flash
# Ollama:     LLM_BASE_URL=http://127.0.0.1:11434/v1 | LLM_API_KEY=ollama            | LLM_MODEL=qwen2.5:14b
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
LLM_API_KEY=
LLM_MODEL=gemini-2.5-flash
```

## Cài đặt & Chạy ứng dụng

```bash
# 1. Cài đặt toàn bộ dependencies
npm install

# 2. Tải Chromium cho Playwright (dùng cho xuất PDF A4 & đọc web/GitHub)
npx playwright install chromium

# 3. Build shared package
npm run build:shared

# 4. Chạy đồng thời API (port 4000) và Web (port 5173)
npm run dev
```

- Frontend Studio: `http://localhost:5173`
- Backend API & Swagger Docs: `http://localhost:4000/api/docs`
