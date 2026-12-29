# Headless CMS CV v2 — Agentic Free-form Canvas Studio

Hệ thống tạo và quản lý CV chuẩn **Headless CMS**, kết hợp **Free-form Canvas A4**, **AI Agent đọc GitHub repo qua GitHub MCP Server**, **JWT Refresh Token Rotation lưu MongoDB**, và **xuất PDF A4 chuẩn vector/ATS bằng Playwright** (không cần Docker).

## Kiến trúc Monorepo

- `packages/shared` (`@cv-cms/shared`): Zod schemas cho Normalized Free-form Node Graph, Component Registry, Atomic Patch Operations, Data Binding/Masking engine, và các A4 Blueprints mẫu.
- `apps/api` (`@cv-cms/api`): Backend **NestJS + MongoDB (Mongoose)** gồm:
  - `AuthModule`: JWT Access Token + Refresh Token lưu dạng hash SHA-256 trong MongoDB, hỗ trợ Rotation & Reuse Detection, mã hóa AES-256-GCM cho GitHub PAT.
  - `ProfilesModule`: Master Profile (Headless Content Vault) với Dynamic Collections.
  - `CvsModule`: Normalized Free-form CV Documents, Versioning Snapshots (Restore), Public Headless API có tự động che trường nhạy cảm (`hideSensitiveOnPublic`).
  - `McpModule`: MCP Client (`@modelcontextprotocol/sdk`) kết nối trực tiếp **GitHub MCP Server** qua `stdio` (không cần Docker).
  - `AgentModule`: LLM Provider linh hoạt đổi qua `.env` (OpenAI-compatible), luồng đồng bộ GitHub Repo → Master Profile, JD-to-CV Auto Builder (SSE Streaming), và Interactive Canvas Co-pilot.
  - `PdfModule`: Xuất PDF A4 chuẩn pixel & ATS-friendly bằng Playwright Chromium.
- `apps/web` (`@cv-cms/web`): Frontend **React 19 + Vite + TypeScript + Tailwind CSS v4 + Zustand + Immer** với Free-form Canvas A4 (kéo thả, 8-handle resize, Smart Snap Guides, Inline Editing, Undo/Redo, Layer Panel, Schema-driven Inspector, Theme Tokens, AI Co-pilot Diff Preview).

## Cấu hình `.env` (Không dùng Docker)

Sao chép `apps/api/.env.example` thành `apps/api/.env` và chỉnh các biến cần thiết:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/headless-cms-cv-v2

# Đổi LLM Provider dễ dàng tại đây (OpenAI-compatible):
# Gemini:     LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/ | LLM_MODEL=gemini-2.5-flash
# OpenAI:     LLM_BASE_URL=https://api.openai.com/v1                                 | LLM_MODEL=gpt-4o-mini
# OpenRouter: LLM_BASE_URL=https://openrouter.ai/api/v1                              | LLM_MODEL=google/gemini-2.5-flash
# Ollama:     LLM_BASE_URL=http://127.0.0.1:11434/v1 | LLM_API_KEY=ollama            | LLM_MODEL=qwen2.5:14b
LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
LLM_API_KEY=
LLM_MODEL=gemini-2.5-flash

# GitHub MCP Server (chạy qua stdio, không cần Docker)
GITHUB_MCP_ENABLED=true
GITHUB_MCP_TRANSPORT=stdio
GITHUB_MCP_COMMAND=npx
GITHUB_MCP_ARGS=-y,@modelcontextprotocol/server-github
GITHUB_PERSONAL_ACCESS_TOKEN=
```

## Cài đặt & Chạy ứng dụng

```bash
# 1. Cài đặt toàn bộ dependencies
npm install

# 2. (Cần cho xuất PDF A4) Tải Chromium cho Playwright nếu máy chưa có
npx playwright install chromium

# 3. Build shared package
npm run build:shared

# 4. Chạy đồng thời API (port 4000) và Web (port 5173)
npm run dev
```

- Frontend Studio: `http://localhost:5173`
- Backend API & Swagger Docs: `http://localhost:4000/api/docs`
