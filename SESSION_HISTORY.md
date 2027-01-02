# Lịch sử các phiên làm việc — LAW_WEB

> File này lưu lại chi tiết toàn bộ các file đã thêm, sửa, xóa và kết quả kiểm thử sau mỗi phiên làm việc theo quy định tại `AGENTS.md`.

---

## Phiên 01 — 2026-12-30 21:20 (Khởi tạo Kế hoạch, Rules & Phân tích hệ thống)

### 1. Mục tiêu phiên
- Phân tích `CONTRACT_REVIEW_PLAN.md` và `USAGE_UI.md`.
- Chốt các yêu cầu bổ sung (Multi-AI Provider, Admin Dashboard, phân quyền `admin`/`user`, cài đặt `@mtdd/ui` từ GitHub, kiểm tra môi trường máy).
- Thiết lập bộ Rules dự án và file lưu lịch sử phiên trước khi bước vào Phase 1.

### 2. Chi tiết thay đổi
- **Sửa [`CONTRACT_REVIEW_PLAN.md`](file:///d:/LAW_WEB/CONTRACT_REVIEW_PLAN.md):**
  - Cập nhật Tech Stack: `@mtdd/ui` cài từ `github:minhthanhhlht/mtdd-ui#v1.0.0`, thêm `bcryptjs` + `jsonwebtoken` + `mammoth`, PostgreSQL dùng `tsvector` mặc định (tùy chọn `pgvector`), LibreOffice tùy chọn qua `LIBREOFFICE_PATH`.
  - Bổ sung kiến trúc **Multi-AI Provider** (`aiProviderService.js`) hỗ trợ **Gemini**, **Claude (Anthropic)** và **OpenAI**.
  - Bổ sung phân quyền RBAC (`admin` / `user`) ở bảng `users`, middleware `auth.js` (`requireAuth`, `requireAdmin`), và `authRoutes.js`.
  - Bổ sung bảng `ai_provider_configs` (mã hóa API key AES-256-GCM), `adminRoutes.js`, và trang `AdminDashboardPage.tsx` (`/admin`).
  - Cập nhật lộ trình Phase 1 và Phase 2 khớp với các hạng mục mới.
- **Tạo mới [`AGENTS.md`](file:///d:/LAW_WEB/AGENTS.md):**
  - Thiết lập 6 nhóm Rules bắt buộc cho dự án (Ghi nhật ký `SESSION_HISTORY.md`, bám sát PLAN, chuẩn `@mtdd/ui`, bảo mật/RBAC/IDOR, kiểm chứng build/test, quy ước ngôn ngữ).
- **Tạo mới [`SESSION_HISTORY.md`](file:///d:/LAW_WEB/SESSION_HISTORY.md):**
  - Khởi tạo nhật ký phiên và ghi nhận Phiên 01.

### 3. Kiểm tra môi trường đã chạy
- `node -v` → `v22.23.4`
- `npm -v` → `10.9.9`
- Kiểm tra `psql`, `docker`, `soffice` trong `PATH` và `C:\Program Files`: chưa có sẵn trong PATH (cần cấu hình `DATABASE_URL` PostgreSQL trong `.env` khi chạy Backend; LibreOffice là tùy chọn).

### 4. Bước tiếp theo
- **Phase 1:** Khởi tạo cấu trúc `backend/` + `frontend/`, cài đặt dependencies (bao gồm `@mtdd/ui`), viết migration PostgreSQL (`001_init_schema.sql`), seed tài khoản Admin và hệ thống Auth (`register`, `login`, `me`, `requireAuth`, `requireAdmin`).

---

## Phiên 02 — 2026-12-30 21:26 (Hoàn thành Phase 1: Khung Backend, DB Migrations, Auth RBAC & Frontend `@mtdd/ui`)

### 1. Mục tiêu phiên
- Khởi tạo hoàn chỉnh cấu trúc `backend/` (Node.js ESM + Express 5 + PostgreSQL) và `frontend/` (React 19 + Vite + TypeScript strict + Tailwind CSS v4 + `@mtdd/ui`).
- Xây dựng DB schema, migration, seed tài khoản Admin mặc định, hệ thống Auth JWT + phân quyền `admin`/`user`, upload hợp đồng (<= 50MB) và trích xuất văn bản theo trang.

### 2. Chi tiết thay đổi theo từng file
- **Cấu hình chung:**
  - Tạo mới [`.gitignore`](file:///d:/LAW_WEB/.gitignore)
- **Backend (`d:\LAW_WEB\backend`):**
  - Tạo mới [`package.json`](file:///d:/LAW_WEB/backend/package.json) & [`.env.example`](file:///d:/LAW_WEB/backend/.env.example)
  - Tạo mới [`env.js`](file:///d:/LAW_WEB/backend/src/config/env.js), [`db.js`](file:///d:/LAW_WEB/backend/src/config/db.js), [`crypto.js`](file:///d:/LAW_WEB/backend/src/utils/crypto.js) (`encryptSecret` / `decryptSecret` AES-256-GCM)
  - Tạo mới [`001_init_schema.sql`](file:///d:/LAW_WEB/backend/migrations/001_init_schema.sql) (8 bảng: `users`, `ai_provider_configs`, `review_sessions`, `review_findings`, `review_messages`, `law_documents`, `law_units`, `law_relations`, `law_forms`)
  - Tạo mới [`migrate.js`](file:///d:/LAW_WEB/backend/src/db/migrate.js) & [`seed.js`](file:///d:/LAW_WEB/backend/src/db/seed.js) (seed Admin + 3 cấu hình mặc định `gemini`, `claude`, `openai`)
  - Tạo mới [`auth.js`](file:///d:/LAW_WEB/backend/src/middlewares/auth.js) (`requireAuth`, `requireAdmin`) & [`upload.js`](file:///d:/LAW_WEB/backend/src/middlewares/upload.js) (multer `.doc`, `.docx`, `.pdf` <= 50 MB)
  - Tạo mới [`authService.js`](file:///d:/LAW_WEB/backend/src/services/authService.js) & [`authRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/authRoutes.js) (`/api/auth/register`, `/login`, `/me`)
  - Tạo mới [`documentService.js`](file:///d:/LAW_WEB/backend/src/services/documentService.js) (`convertDocToPdf` tùy chọn LibreOffice, `extractPdfPages` via `pdfjs-dist`, `extractDocxPages` via `mammoth`, `detectExpiredLaws`)
  - Tạo mới [`reviewRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/reviewRoutes.js) (`/api/review/process`, `/history`, `/file/:conversationId`, `/:conversationId` kèm kiểm tra IDOR) & [`server.js`](file:///d:/LAW_WEB/backend/src/server.js)
- **Frontend (`d:\LAW_WEB\frontend`):**
  - Tạo mới [`package.json`](file:///d:/LAW_WEB/frontend/package.json) (cài `@mtdd/ui` từ `github:minhthanhhlht/mtdd-ui#v1.0.0`, `lucide-react`, `react-router-dom`), [`tsconfig.json`](file:///d:/LAW_WEB/frontend/tsconfig.json), [`vite.config.ts`](file:///d:/LAW_WEB/frontend/vite.config.ts), [`index.html`](file:///d:/LAW_WEB/frontend/index.html), [`index.css`](file:///d:/LAW_WEB/frontend/src/index.css)
  - Tạo mới [`auth.ts`](file:///d:/LAW_WEB/frontend/src/types/auth.ts), [`client.ts`](file:///d:/LAW_WEB/frontend/src/api/client.ts), [`authApi.ts`](file:///d:/LAW_WEB/frontend/src/api/authApi.ts), [`AuthContext.tsx`](file:///d:/LAW_WEB/frontend/src/contexts/AuthContext.tsx)
  - Tạo mới [`ProtectedRoute.tsx`](file:///d:/LAW_WEB/frontend/src/components/ProtectedRoute.tsx), [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx) (`AppShell`), [`LoginPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/LoginPage.tsx), [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx), [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx), [`App.tsx`](file:///d:/LAW_WEB/frontend/src/App.tsx), [`main.tsx`](file:///d:/LAW_WEB/frontend/src/main.tsx)

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `backend/`: `npm install` thành công (`added 141 packages`); kiểm tra syntax toàn bộ file `.js` bằng `node --check` → `Backend syntax OK`.
- `frontend/`: `npm install` + `npm install lucide-react` thành công (`0 vulnerabilities`); `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 7.29s`).

### 4. Tồn đọng / Bước tiếp theo
- Chưa chạy `db:migrate` và `db:seed` do cần bạn tạo file `backend/.env` với `DATABASE_URL` trỏ tới PostgreSQL local của bạn.
- **Phase 2:** Xây `aiProviderService.js` (Gemini, Claude, OpenAI), API `/api/admin/*` + hoàn thiện UI cấu hình AI & quản lý Users trên `AdminDashboardPage.tsx`, và xây luồng SSE `/api/review/generate` + `/api/review/stream`.

---

## Phiên 03 — 2026-12-30 21:27 (Cấu hình chạy chung BE + FE bằng 1 lệnh / 1 server)

### 1. Mục tiêu phiên
- Hỗ trợ chạy cả Backend và Frontend chung bằng 1 lệnh `npm run dev` ở thư mục gốc (`d:\LAW_WEB`) và chế độ chạy 1 server duy nhất (Express phục vụ luôn `frontend/dist`) khi build production.

### 2. Chi tiết thay đổi theo từng file
- **Tạo mới [`package.json`](file:///d:/LAW_WEB/package.json):** Thêm các script gốc (`dev`, `build`, `start`, `db:migrate`, `db:seed`).
- **Tạo mới [`dev.mjs`](file:///d:/LAW_WEB/scripts/dev.mjs):** Script Node không phụ thuộc ngoài, khởi chạy song song `backend` (`[BE]`) và `frontend` (`[FE]`) trong cùng 1 terminal.
- **Sửa [`server.js`](file:///d:/LAW_WEB/backend/src/server.js):** Tự động phục vụ file tĩnh từ `frontend/dist` và fallback SPA (`index.html`) cho mọi route ngoài `/api/*` (cú pháp Express 5 `/{*splat}`).

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check "d:\LAW_WEB\scripts\dev.mjs"` và `node --check "d:\LAW_WEB\backend\src\server.js"` → `Syntax OK`.

### 4. Tồn đọng / Bước tiếp theo
- Tạo `backend/.env` với `DATABASE_URL`, chạy `npm run db:migrate && npm run db:seed`, sau đó chạy `npm run dev` tại `d:\LAW_WEB`.
- Tiến hành **Phase 2** (Multi-AI Provider + Admin Dashboard + SSE Review).

---

## Phiên 04 — 2026-12-30 21:28 (Chốt kiến trúc 1 Server duy nhất trên port 4000)

### 1. Mục tiêu phiên
- Chuyển chế độ `npm run dev` sang kiến trúc **1 server Express duy nhất** phục vụ cả giao diện (`frontend/dist`) lẫn API (`/api/*`) trên cùng cổng `4000` (không chạy Vite dev server port `5173` riêng).

### 2. Chi tiết thay đổi theo từng file
- **Sửa [`package.json`](file:///d:/LAW_WEB/frontend/package.json):** Thêm script `"build:watch": "vite build --watch"`.
- **Sửa [`dev.mjs`](file:///d:/LAW_WEB/scripts/dev.mjs):** Chạy `FE-BUILD` (`vite build --watch` tự build lại `frontend/dist` khi sửa code) + `SERVER` (`backend` phục vụ cả FE và API trên `http://localhost:4000`).

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check "d:\LAW_WEB\scripts\dev.mjs"` → `Syntax OK`.

### 4. Bước tiếp theo
- Tạo `backend/.env`, chạy `npm run db:migrate && npm run db:seed`, rồi chạy `npm run dev` (hoặc `npm run build && npm start`) và truy cập `http://localhost:4000`.
- Bắt đầu **Phase 2: Multi-AI Provider + Admin Dashboard + SSE Review**.

---

## Phiên 05 — 2026-12-30 21:31 (Hoàn thành Phase 2 → Phase 5: Multi-AI, Admin Dashboard, SSE Review, PDF Highlight, Export `.docx`, Chia sẻ)

### 1. Mục tiêu phiên
- Hoàn thiện toàn bộ phần còn lại của hệ thống `LAW_WEB` theo `CONTRACT_REVIEW_PLAN.md`: Multi-AI Provider (`Gemini`, `Claude`, `OpenAI`), Admin Dashboard đầy đủ, Law RAG, SSE Review & Chat AI, Split-Screen PDF Highlight, sửa đề xuất inline, xuất `.docx` redline, lịch sử & chia sẻ chỉ đọc.

### 2. Chi tiết thay đổi theo từng file
- **Backend (`d:\LAW_WEB\backend`):**
  - Cài thêm `docx` (`package.json`).
  - Tạo mới [`aiProviderService.js`](file:///d:/LAW_WEB/backend/src/services/aiProviderService.js): Adapter thống nhất gọi & stream cho **Gemini**, **Claude (Anthropic)** và **OpenAI**, đọc API key giải mã từ DB (`ai_provider_configs`) hoặc fallback `.env`, hỗ trợ `testProviderConnection`.
  - Tạo mới [`adminService.js`](file:///d:/LAW_WEB/backend/src/services/adminService.js) & [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js): `/api/admin/ai-settings`, `/api/admin/ai-settings/:provider/test`, `/api/admin/users`, `/api/admin/laws`, `/api/admin/laws/upload` (bảo vệ bởi `requireAuth` + `requireAdmin`).
  - Tạo mới [`lawRagService.js`](file:///d:/LAW_WEB/backend/src/services/lawRagService.js) & [`lawRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/lawRoutes.js): Bóc tách văn bản theo `Điều`, lưu `law_documents`/`law_units`, tìm kiếm `tsvector` (`/api/law/search`, `/api/law/citations`).
  - Cập nhật [`seed.js`](file:///d:/LAW_WEB/backend/src/db/seed.js): Seed thêm 3 văn bản pháp luật mẫu (`91/2015/QH13`, `36/2005/QH11`, `68/2014/QH13` hết hiệu lực).
  - Tạo mới [`aiReviewService.js`](file:///d:/LAW_WEB/backend/src/services/aiReviewService.js): Stream SSE `/api/review/generate` (`reviewed_contract`, `reasoning`, `ragLog`, `streamingReviewSummary`, `streamingReviewFinding`, `finalResponse`) và `/api/review/stream`, hỗ trợ `AbortController` (`stopStreamById`).
  - Tạo mới [`docxExportService.js`](file:///d:/LAW_WEB/backend/src/services/docxExportService.js): Tạo file `.docx` gồm tóm tắt, bảng tổng hợp rủi ro và chi tiết đề xuất chỉnh sửa redline.
  - Cập nhật [`reviewRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/reviewRoutes.js) & [`server.js`](file:///d:/LAW_WEB/backend/src/server.js): Bổ sung `/generate`, `/stream`, `PATCH /findings/:conversationId`, `GET /export-docx/:conversationId`, `POST /share/:conversationId`, `GET /shared/:shareId`, `POST /api/chat/stop`.
- **Frontend (`d:\LAW_WEB\frontend`):**
  - Cài thêm `pdfjs-dist` (`package.json`).
  - Tạo mới [`adminApi.ts`](file:///d:/LAW_WEB/frontend/src/api/adminApi.ts) & hoàn thiện [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx) (3 tab: Cấu hình AI Gemini/Claude/OpenAI + Test Key, Kho Luật, Quản lý Users).
  - Tạo mới [`review.ts`](file:///d:/LAW_WEB/frontend/src/types/review.ts), [`vn-text-match.ts`](file:///d:/LAW_WEB/frontend/src/utils/vn-text-match.ts), [`reviewApi.ts`](file:///d:/LAW_WEB/frontend/src/api/reviewApi.ts).
  - Tạo mới các component: [`PreAnalysisModal.tsx`](file:///d:/LAW_WEB/frontend/src/components/PreAnalysisModal.tsx), [`ExpiredLawBanner.tsx`](file:///d:/LAW_WEB/frontend/src/components/ExpiredLawBanner.tsx), [`RagLogPanel.tsx`](file:///d:/LAW_WEB/frontend/src/components/RagLogPanel.tsx), [`FindingCard.tsx`](file:///d:/LAW_WEB/frontend/src/components/FindingCard.tsx), [`ReviewChatPanel.tsx`](file:///d:/LAW_WEB/frontend/src/components/ReviewChatPanel.tsx), [`PdfHighlightViewer.tsx`](file:///d:/LAW_WEB/frontend/src/components/PdfHighlightViewer.tsx).
  - Hoàn thiện [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx) (Split-screen 2/5 + 3/5, Drawer lịch sử, Dialog chia sẻ, Export `.docx`), tạo mới [`SharedReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/SharedReviewPage.tsx) và cập nhật [`App.tsx`](file:///d:/LAW_WEB/frontend/src/App.tsx).

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `backend/`: `npm install docx` thành công; kiểm tra toàn bộ `backend/src/**/*.js` bằng `node --check` → `Backend syntax OK`.
- `frontend/`: `npm install pdfjs-dist` thành công; `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 11.01s`).

### 4. Bước tiếp theo (Chạy thực tế)
1. Tạo `backend/.env` từ `backend/.env.example` và điền `DATABASE_URL` PostgreSQL.
2. Chạy `npm run db:migrate && npm run db:seed` tại `d:\LAW_WEB`.
3. Chạy `npm run dev` tại `d:\LAW_WEB` (1 server duy nhất tại `http://localhost:4000`).
4. Đăng nhập Admin (`admin@lawweb.local` / `Admin@123456`) → vào `/admin` nhập API Key cho Gemini / Claude / OpenAI → bấm **Test** và trải nghiệm rà soát hợp đồng tại `/review`.

---

## Phiên 06 — 2026-12-30 21:33 (Khởi tạo `.env` & Chạy server)

### 1. Mục tiêu phiên
- Kiểm tra PostgreSQL local, tạo `backend/.env` từ `backend/.env.example` và khởi chạy server tại `http://localhost:4000`.

### 2. Chi tiết thay đổi
- **Tạo mới `backend/.env`** (copy từ [`backend/.env.example`](file:///d:/LAW_WEB/backend/.env.example), được ignore bởi `.gitignore`).

### 3. Kết quả kiểm thử / Lệnh đã chạy
- Kiểm tra PostgreSQL (`Get-Service "*postgres*"` và `localhost:5432`): chưa thấy PostgreSQL đang chạy trên `localhost:5432`.
- Khởi chạy `npm start` (`node backend/src/server.js`) dưới dạng background daemon tại `http://localhost:4000`.

### 4. Tồn đọng / Bước tiếp theo
- Bật PostgreSQL (hoặc điền `DATABASE_URL` thực tế vào `backend/.env`) rồi chạy `npm run db:migrate && npm run db:seed` để tạo bảng và tài khoản Admin.

---

## Phiên 07 — 2026-12-30 21:35 (Cấu hình `DATABASE_URL` & Bổ sung auto-create DB trong `migrate.js`)

### 1. Mục tiêu phiên
- Cập nhật `backend/.env` trỏ tới PostgreSQL `192.168.20.28:6021` (`mtdd`) và chạy migration + seed.

### 2. Chi tiết thay đổi
- **Sửa `backend/.env`:** Đặt `DATABASE_URL=postgresql://mtdd:MinhThanh%406021@192.168.20.28:6021/law_web`.
- **Sửa [`migrate.js`](file:///d:/LAW_WEB/backend/src/db/migrate.js):** Thêm `ensureDatabaseExists()` tự động kiểm tra và tạo database `law_web` nếu chưa tồn tại trước khi chạy SQL migration.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run db:migrate` → thất bại với lỗi mạng `Error: connect ECONNREFUSED 192.168.20.28:6021`.

### 4. Tồn đọng / Bước tiếp theo
- Kiểm tra lại dịch vụ PostgreSQL hoặc firewall/mạng LAN tới `192.168.20.28:6021`, sau đó chạy lại `npm run db:migrate && npm run db:seed` và restart server.

---

## Phiên 08 — 2026-12-30 21:38 (Kết nối PostgreSQL port 2410, tách schema `law_web`, Migrate/Seed & Khởi chạy Server)

### 1. Mục tiêu phiên
- Kết nối PostgreSQL tại `192.168.20.28:2410` (database `mtdd`), cô lập bảng của `LAW_WEB` vào schema `law_web` để không xung đột với bảng `users` sẵn có ở `public`.
- Chạy migration, seed dữ liệu mẫu và khởi động server tại `http://localhost:4000`.

### 2. Chi tiết thay đổi
- **Sửa `backend/.env`:** Cập nhật `DATABASE_URL=postgresql://mtdd:MinhThanh%406021@192.168.20.28:2410/mtdd`.
- **Sửa [`db.js`](file:///d:/LAW_WEB/backend/src/config/db.js):** Thêm `options: '-c search_path=law_web,public'` vào `Pool`.
- **Sửa [`migrate.js`](file:///d:/LAW_WEB/backend/src/db/migrate.js):** Tự động `CREATE SCHEMA IF NOT EXISTS law_web;` và `SET search_path TO law_web, public;` trước khi chạy migration.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run db:migrate` → `[Migrate] Applied 001_init_schema.sql`.
- `npm run db:seed` → `[Seed] Admin (admin@lawweb.local) and AI provider defaults ensured.` & `[Seed] Sample law documents ensured.`
- Khởi chạy `npm start` (`http://localhost:4000`).

---

## Phiên 09 — 2026-12-30 21:40 (Nâng giới hạn upload lên 100 MB & Cấu hình `MAX_UPLOAD_MB`)

### 1. Mục tiêu phiên
- Nâng giới hạn upload file hợp đồng từ `50 MB` lên `100 MB` và đưa thành biến môi trường `MAX_UPLOAD_MB`.

### 2. Chi tiết thay đổi theo từng file
- **Sửa `backend/.env` & [`backend/.env.example`](file:///d:/LAW_WEB/backend/.env.example):** Thêm `MAX_UPLOAD_MB=100`.
- **Sửa [`env.js`](file:///d:/LAW_WEB/backend/src/config/env.js):** Đọc `maxUploadMb` (mặc định `100`).
- **Sửa [`upload.js`](file:///d:/LAW_WEB/backend/src/middlewares/upload.js):** Dùng `env.maxUploadMb * 1024 * 1024`.
- **Sửa [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx):** Cập nhật `maxSizeMb={100}` và nhãn hiển thị `100 MB`.
- **Sửa [`AGENTS.md`](file:///d:/LAW_WEB/AGENTS.md) & [`CONTRACT_REVIEW_PLAN.md`](file:///d:/LAW_WEB/CONTRACT_REVIEW_PLAN.md):** Đồng bộ tài liệu giới hạn upload `100 MB`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `env.js` & `upload.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 10.09s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 10 — 2026-12-30 21:41 (Bổ sung Rule tự động Build & Restart Server)

### 1. Mục tiêu phiên
- Bổ sung quy tắc bắt buộc tự động build và restart server sau khi chỉnh sửa source code vào `AGENTS.md`.

### 2. Chi tiết thay đổi
- **Sửa [`AGENTS.md`](file:///d:/LAW_WEB/AGENTS.md):** Thêm quy tắc tại mục 5 về việc tự động chạy `npm run build`, khởi động lại server `npm start` (`http://localhost:4000`) và kiểm tra `/api/health` sau khi hoàn thành chỉnh sửa source code.

---

## Phiên 11 — 2026-12-30 21:42 (Thêm nút ẩn/hiện sidebar ở `sidebarFooter`)

### 1. Mục tiêu phiên
- Thêm nút thu gọn/mở rộng sidebar ở phía dưới thanh sidebar (`sidebarFooter`).

### 2. Chi tiết thay đổi
- **Sửa [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx):** Thêm state `collapsed`, truyền `collapsed` vào `AppShell` và thêm nút toggle (`PanelLeftClose` / `PanelLeftOpen`) trong `sidebarFooter`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 11.23s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 12 — 2026-12-30 22:00 (Tách Admin Dashboard chạy trên Subdomain `admin.*`)

### 1. Mục tiêu phiên
- Cho phép Admin Dashboard chạy trên subdomain riêng (`admin.localhost` / `admin.tenmien.com`) mà vẫn dùng chung 1 codebase và 1 server duy nhất.

### 2. Chi tiết thay đổi theo từng file
- **Tạo mới [`subdomain.ts`](file:///d:/LAW_WEB/frontend/src/utils/subdomain.ts) & [`vite-env.d.ts`](file:///d:/LAW_WEB/frontend/src/vite-env.d.ts):** Hàm `isAdminSubdomain()` (nhận diện `admin.*` hoặc `VITE_ADMIN_HOST`) và `getMainDomainOrigin()`.
- **Sửa [`App.tsx`](file:///d:/LAW_WEB/frontend/src/App.tsx):** Khi truy cập từ `admin.*`, route `/` mở thẳng `AdminDashboardPage` (bắt buộc `role === 'admin'`); khi truy cập từ domain chính, chỉ mở `/review`, `/shared/:shareId` và ẩn `/admin`.
- **Sửa [`LoginPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/LoginPage.tsx), [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx), [`ProtectedRoute.tsx`](file:///d:/LAW_WEB/frontend/src/components/ProtectedRoute.tsx):** Ẩn đăng ký & chặn tài khoản `user` thường đăng nhập trên subdomain `admin.*`; điều chỉnh sidebar tương ứng theo domain.
- **Sửa [`server.js`](file:///d:/LAW_WEB/backend/src/server.js):** Mở rộng CORS hỗ trợ danh sách `CORS_ORIGIN` cách nhau bởi dấu phẩy và tự động cho phép `admin.localhost`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check "d:\LAW_WEB\backend\src\server.js"` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.79s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 13 — 2026-12-30 22:02 (Thêm nút mở Admin Dashboard chỉ hiển thị cho tài khoản Admin)

### 1. Mục tiêu phiên
- Thêm nút truy cập nhanh sang **Admin Dashboard** (`admin.*` subdomain) trên giao diện chính, chỉ hiển thị khi `user.role === 'admin'`.

### 2. Chi tiết thay đổi theo từng file
- **Sửa [`subdomain.ts`](file:///d:/LAW_WEB/frontend/src/utils/subdomain.ts):** Thêm hàm `getAdminDomainOrigin()`.
- **Sửa [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx):** Khi `!adminMode && user?.role === 'admin'`, hiển thị nút **Admin Dashboard** ở cả sidebar (`navItems`) và thanh trên (`topbarRight`) để mở sang subdomain `admin.*`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 12.44s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 14 — 2026-12-30 22:05 (Thêm nút ẩn/hiện mật khẩu tại màn hình Login)

### 1. Mục tiêu phiên
- Bổ sung nút ẩn/hiện mật khẩu (biểu tượng con mắt) trên ô nhập mật khẩu ở `LoginPage.tsx`.

### 2. Chi tiết thay đổi
- **Sửa [`LoginPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/LoginPage.tsx):** Thêm state `showPassword` và nút toggle (`Eye` / `EyeOff`) ở bên phải ô nhập mật khẩu.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.97s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 15 — 2026-12-30 22:06 (Đổi nhãn `Trang Rà soát (User)` thành `Trang chủ`)

### 1. Mục tiêu phiên
- Đổi nhãn menu điều hướng từ `Trang Rà soát (User)` sang `Trang chủ` trên giao diện Admin subdomain.

### 2. Chi tiết thay đổi
- **Sửa [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx):** Cập nhật `label: 'Trang chủ'` cho mục `open-user-app`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 10.45s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 16 — 2026-12-30 22:08 (Tạo trang Kho Văn bản Pháp luật `/laws`)

### 1. Mục tiêu phiên
- Tạo trang `/laws` cho phép người dùng và Admin xem danh sách văn bản trong Kho Luật, lọc theo hiệu lực, tìm kiếm theo từ khóa/số hiệu và đọc chi tiết từng Điều/Khoản.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`lawRagService.js`](file:///d:/LAW_WEB/backend/src/services/lawRagService.js): Thêm `getLawDocumentById(id)` trả về metadata văn bản kèm danh sách `law_units`.
  - Sửa [`lawRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/lawRoutes.js): Thêm endpoint `GET /api/law/:id`.
- **Frontend:**
  - Tạo mới [`lawApi.ts`](file:///d:/LAW_WEB/frontend/src/api/lawApi.ts) (`listLawsApi`, `searchLawUnitsApi`, `getLawDetailApi`).
  - Tạo mới [`LawsPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/LawsPage.tsx) (tìm kiếm, lọc hiệu lực, danh sách văn bản, kết quả khớp điều khoản và khung đọc chi tiết từng Điều).
  - Sửa [`App.tsx`](file:///d:/LAW_WEB/frontend/src/App.tsx) & [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx): Gắn route `/laws` và mục menu **Kho Luật** ở cả giao diện User và Admin subdomain.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `lawRagService.js` & `lawRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 10.72s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 17 — 2026-12-30 22:11 (Thêm quyền `super` cao nhất & Bảo vệ phân cấp `super > admin > user`)

### 1. Mục tiêu phiên
- Bổ sung role `super` là quyền cao nhất (`super > admin > user`), chặn các quyền dưới `super` không được thay đổi tài khoản `super`, chặn tự hạ quyền/tự khóa chính mình, và khôi phục tài khoản Admin mặc định lên `super`.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Tạo mới [`002_add_super_role.sql`](file:///d:/LAW_WEB/backend/migrations/002_add_super_role.sql): Cập nhật constraint `users_role_check` cho phép `'super'`, `'admin'`, `'user'`.
  - Sửa [`seed.js`](file:///d:/LAW_WEB/backend/src/db/seed.js): Seed & khôi phục tài khoản `admin@lawweb.local` với role `'super'` và `is_active = TRUE`.
  - Sửa [`auth.js`](file:///d:/LAW_WEB/backend/src/middlewares/auth.js), [`reviewRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/reviewRoutes.js), [`aiReviewService.js`](file:///d:/LAW_WEB/backend/src/services/aiReviewService.js): Thêm `isAdminRole(role)` cho phép cả `'super'` và `'admin'`.
  - Sửa [`adminService.js`](file:///d:/LAW_WEB/backend/src/services/adminService.js) & [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js): Chặn tự hạ quyền/tự khóa bản thân (`targetUserId === actorUser.id`), chặn `admin` chỉnh sửa tài khoản `super` hoặc nâng quyền lên `super`.
- **Frontend:**
  - Sửa [`auth.ts`](file:///d:/LAW_WEB/frontend/src/types/auth.ts): Thêm `'super'` vào `UserRole` và helper `isAdminRole`.
  - Sửa [`ProtectedRoute.tsx`](file:///d:/LAW_WEB/frontend/src/components/ProtectedRoute.tsx), [`LoginPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/LoginPage.tsx), [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx): Hỗ trợ phân quyền `super` và `admin`.
  - Sửa [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx): Hiển thị badge `SUPER`/`ADMIN`/`USER`, ẩn nút sửa đối với tài khoản hiện tại và tài khoản `super` (nếu người thao tác không phải `super`), dùng `Select` chọn role hợp lệ theo cấp bậc.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run db:migrate` → `[Migrate] Applied 002_add_super_role.sql`.
- `npm run db:seed` → khôi phục `admin@lawweb.local` lên `super`.
- `node --check` toàn bộ `backend/src/**/*.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 11.16s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 18 — 2026-12-30 22:13 (Ẩn mục `Admin Dashboard` khỏi sidebar domain chính, chỉ giữ nút trên header)

### 1. Mục tiêu phiên
- Bỏ mục `Admin Dashboard` khỏi thanh sidebar trên domain chính, chỉ giữ lại nút `Admin Dashboard` trên thanh header (`topbarRight`) dành cho tài khoản `super`/`admin`.

### 2. Chi tiết thay đổi
- **Sửa [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx):** Xóa mục `admin-portal` khỏi `navItems` khi `!adminMode`, giữ nguyên nút `Admin Dashboard` trên `topbarRight`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 9.97s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 19 — 2026-12-30 22:19 (Đồng bộ PLAN & Triển khai Phân hệ Hỏi đáp Pháp lý AI `/` + Tra cứu Văn bản `/tra-cuu-van-ban`)

### 1. Mục tiêu phiên
- Đồng bộ `CONTRACT_REVIEW_PLAN.md` (kết hợp 3 phân hệ mới cùng Multi-AI Provider, `super > admin > user`, `admin.*` subdomain, 100 MB).
- Triển khai đầy đủ Phân hệ 1 (**Hỏi đáp pháp lý AI** tại `/`) và nâng cấp Phân hệ 3 (**Tra cứu văn bản pháp luật** tại `/tra-cuu-van-ban` & `/tra-cuu-van-ban/:id`), đồng bộ route Review `/phan-tich-hop-dong`.

### 2. Chi tiết thay đổi theo từng file
- **Tài liệu:**
  - Sửa [`CONTRACT_REVIEW_PLAN.md`](file:///d:/LAW_WEB/CONTRACT_REVIEW_PLAN.md): Đồng bộ Multi-AI Provider, RBAC `super > admin > user`, subdomain `admin.*` và giới hạn upload `100 MB`.
- **Backend:**
  - Tạo mới [`003_add_chat_tables.sql`](file:///d:/LAW_WEB/backend/migrations/003_add_chat_tables.sql): Thêm bảng `chat_conversations` và `chat_messages`.
  - Sửa [`seed.js`](file:///d:/LAW_WEB/backend/src/db/seed.js): Seed thêm Luật Doanh nghiệp `59/2020/QH14`, `consolidated_html`, quan hệ `replaces` (`59/2020/QH14` → `68/2014/QH13`) và biểu mẫu `law_forms`.
  - Sửa [`auth.js`](file:///d:/LAW_WEB/backend/src/middlewares/auth.js) & [`aiReviewService.js`](file:///d:/LAW_WEB/backend/src/services/aiReviewService.js): Thêm `optionalAuth` và chia sẻ `registerActiveStream`/`unregisterActiveStream`.
  - Tạo mới [`aiChatService.js`](file:///d:/LAW_WEB/backend/src/services/aiChatService.js) & [`chatRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/chatRoutes.js): SSE `/api/chat/stream` (`progress`, `reasoning`, `ragLog`, `content`, `finalResponse`), `/api/chat/history`, `/api/chat/:id`, `/api/chat/stop`.
  - Sửa [`lawRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/lawRoutes.js): Thêm `POST /api/law/citations`.
  - Tạo mới [`lawTrackingRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/lawTrackingRoutes.js): `/api/law-tracking/` (search, `suggest`, `filters`, `relations`, `html`, `consolidated`, `amends`, `marks`, `guidances`, `forms`).
  - Sửa [`server.js`](file:///d:/LAW_WEB/backend/src/server.js): Gắn `/api/chat`, `/api/law-tracking`, `GET /api/users/anonymous-id`.
- **Frontend:**
  - Tạo mới [`chatApi.ts`](file:///d:/LAW_WEB/frontend/src/api/chatApi.ts) & cập nhật [`lawApi.ts`](file:///d:/LAW_WEB/frontend/src/api/lawApi.ts).
  - Tạo mới [`FocusLawModal.tsx`](file:///d:/LAW_WEB/frontend/src/components/FocusLawModal.tsx) & [`LawDetailDialog.tsx`](file:///d:/LAW_WEB/frontend/src/components/LawDetailDialog.tsx).
  - Tạo mới [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx) (`/`), [`LawSearchPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/LawSearchPage.tsx) (`/tra-cuu-van-ban`), [`LawDetailPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/LawDetailPage.tsx) (`/tra-cuu-van-ban/:id`); xóa `LawsPage.tsx` cũ.
  - Sửa [`App.tsx`](file:///d:/LAW_WEB/frontend/src/App.tsx) & [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx): Định tuyến 3 phân hệ (`/`, `/phan-tich-hop-dong`, `/tra-cuu-van-ban`).

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run db:migrate` → `[Migrate] Applied 003_add_chat_tables.sql`.
- `npm run db:seed` → `[Seed] Sample law documents, relations & forms ensured.`
- `node --check` toàn bộ `backend/src/**/*.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 11.76s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 20 — 2026-12-30 22:23 (Thiết kế lại giao diện Tra cứu văn bản mới theo mẫu)

### 1. Mục tiêu phiên
- Thiết kế lại `/tra-cuu-van-ban` (`LawSearchPage.tsx`) và mở rộng API `/api/law-tracking/*` theo đúng giao diện mẫu: thanh tìm kiếm toàn chiều ngang, tab `Có ảnh hưởng` / `Toàn bộ văn bản`, khung lọc ngang (`Sắp xếp`, `Hiệu lực`, `Năm ban hành`, pill `Loại văn bản`), danh sách văn bản nhóm theo ngày kèm tóm tắt quan hệ & metadata bên phải, và 2 widget cột phải (`Văn bản luật mới`, `Bị sửa đổi nhiều`).

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`lawTrackingRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/lawTrackingRoutes.js): Thêm lọc `year`, `status=affecting`, `replaces_numbers`, `amends_count`, `total_relations`, `affecting_total` trong `/filters`, và endpoint mới `GET /api/law-tracking/highlights`.
- **Frontend:**
  - Sửa [`lawApi.ts`](file:///d:/LAW_WEB/frontend/src/api/lawApi.ts): Thêm `LawTrackingItem`, `year` filter và `getLawHighlightsApi()`.
  - Sửa [`LawSearchPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/LawSearchPage.tsx): Dựng lại toàn bộ bố cục theo mẫu chuẩn (Search shortcut `/`, Tabs `Có ảnh hưởng`/`Toàn bộ văn bản`, Khung lọc ngang, Danh sách nhóm theo ngày, 2 widget bên phải).

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check "d:\LAW_WEB\backend\src\routes\lawTrackingRoutes.js"` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 12.46s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 21 — 2026-12-30 22:25 (Thiết kế lại trang Chi tiết văn bản `/tra-cuu-van-ban/:id` theo mẫu)

### 1. Mục tiêu phiên
- Thiết kế lại `LawDetailPage.tsx` theo đúng bố cục ảnh mẫu: thanh điều hướng trên cùng, khung tờ văn bản chuẩn quốc hiệu/cơ quan ban hành/ô trạng thái góc phải trên, panel `Liên quan` ẩn/hiện bên phải và tính năng `So sánh` hai văn bản.

### 2. Chi tiết thay đổi
- **Sửa [`LawDetailPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/LawDetailPage.tsx):**
  - Bố cục header có nút quay lại, số hiệu, tiêu đề, tab `Toàn văn` / `Hợp nhất` / `Biểu mẫu`, và nút toggle panel `Liên quan`.
  - Trình bày nội dung văn bản dạng tờ văn bản hành chính kèm hộp trạng thái (`Ban hành`, `Hiệu lực`, `Tình trạng`).
  - Panel `Liên quan` bên phải hiển thị các văn bản tác động/bị tác động kèm 2 nút `So sánh` (mở Dialog đối chiếu song song) và `Mở văn bản`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 11.07s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 22 — 2026-12-30 22:29 (Bổ sung Upload file luật mới & tự động gắn quan hệ thay thế trên Admin Dashboard)

### 1. Mục tiêu phiên
- Cho phép Admin kéo thả file luật (`.doc`, `.docx`, `.pdf`, `.txt`, `.html`) trực tiếp trên tab **Kho Luật** của Admin Dashboard, chọn loại văn bản, ngày hiệu lực và số hiệu văn bản bị thay thế.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`upload.js`](file:///d:/LAW_WEB/backend/src/middlewares/upload.js): Thêm `uploadLawFile` hỗ trợ `.doc`, `.docx`, `.pdf`, `.txt`, `.html`, `.htm` (tối đa `MAX_UPLOAD_MB`).
  - Sửa [`lawRagService.js`](file:///d:/LAW_WEB/backend/src/services/lawRagService.js): Hỗ trợ `replaces_number` trong `ingestLawDocument` (tự động ghi `law_relations` `replaces` và chuyển văn bản cũ sang `eff_status = 0`).
  - Sửa [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js): Route `POST /api/admin/laws/upload` nhận `multipart/form-data`, tự động trích xuất text từ `.pdf`, `.docx`, `.txt`, `.html`.
- **Frontend:**
  - Sửa [`adminApi.ts`](file:///d:/LAW_WEB/frontend/src/api/adminApi.ts): Hỗ trợ gửi `FormData` khi upload file luật.
  - Sửa [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx): Bổ sung `FileUpload`, `Loại văn bản`, `Cơ quan ban hành`, `Ngày có hiệu lực`, và `Thay thế văn bản số hiệu`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `upload.js`, `lawRagService.js`, `adminRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.49s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 23 — 2026-12-30 22:32 (Bổ sung Gemini OCR cho PDF scan & xử lý `.doc` khi upload luật/hợp đồng)

### 1. Mục tiêu phiên
- Khắc phục lỗi không trích xuất được văn bản khi file luật (hoặc hợp đồng) là PDF dạng ảnh scan hoặc file `.doc` cũ, đồng thời trả về thông báo lỗi chi tiết theo từng định dạng.

### 2. Chi tiết thay đổi theo từng file
- **Sửa [`documentService.js`](file:///d:/LAW_WEB/backend/src/services/documentService.js):** Thêm `ocrPdfWithGemini(pdfPath)` dùng cấu hình Gemini (từ DB hoặc `.env`) tự động OCR PDF scan (<= 20 MB) khi text layer < 50 ký tự.
- **Sửa [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js):** Cập nhật `POST /api/admin/laws/upload` dùng `ocrPdfWithGemini` cho PDF scan, `convertDocToPdf` cho `.doc`, và trả lỗi rõ ràng nếu thiếu Gemini key hoặc LibreOffice.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `documentService.js` & `adminRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 12.28s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 24 — 2026-12-30 22:34 (Thêm chức năng Tạo tài khoản trực tiếp trên Admin Dashboard)

### 1. Mục tiêu phiên
- Bổ sung nút `+ Thêm tài khoản` và popup tạo tài khoản mới trên tab **Người dùng** của Admin Dashboard kèm kiểm tra phân cấp `super > admin > user`.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`adminService.js`](file:///d:/LAW_WEB/backend/src/services/adminService.js): Thêm `createUserByAdmin` (hash mật khẩu bằng `bcryptjs`, kiểm tra trùng email, chặn `admin` tạo tài khoản `super`).
  - Sửa [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js): Thêm endpoint `POST /api/admin/users`.
- **Frontend:**
  - Sửa [`adminApi.ts`](file:///d:/LAW_WEB/frontend/src/api/adminApi.ts): Thêm `createAdminUserApi`.
  - Sửa [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx): Thêm nút `+ Thêm tài khoản` và `Dialog` nhập `Họ và tên`, `Email`, `Mật khẩu`, `Quyền tài khoản` (`Select`).

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `adminService.js` & `adminRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.53s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 25 — 2026-12-30 22:36 (Đổi giao diện trang Tra cứu văn bản `/tra-cuu-van-ban` sang bố cục mới)

### 1. Mục tiêu phiên
- Làm mới giao diện trang `/tra-cuu-van-ban` theo phong cách riêng (Hero Banner + Sidebar bộ lọc & widget bên trái + Danh sách thẻ nổi viền màu theo hiệu lực bên phải), giữ nguyên toàn bộ thông tin văn bản và chức năng lọc/tìm kiếm.

### 2. Chi tiết thay đổi
- **Sửa [`LawSearchPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/LawSearchPage.tsx):**
  - Thêm Hero Banner tích hợp thanh tìm kiếm (`/`), badge thống kê tổng số & số văn bản có liên kết.
  - Chuyển bộ lọc (`Sắp xếp`, `Hiệu lực`, `Năm ban hành`, `Loại văn bản`) và 2 widget (`Văn bản luật mới`, `Bị sửa đổi nhiều`) sang cột trái (`4` cột), kèm nút `Đặt lại` bộ lọc.
  - Hiển thị danh sách văn bản ở cột phải (`8` cột) dưới dạng từng thẻ Card tách biệt có viền trái phân biệt trạng thái hiệu lực (`emerald` / `amber` / `rose`), đầy đủ thông tin `Ban hành`, `Hiệu lực`, `Ảnh hưởng`, quan hệ `Thay thế`/`Sửa đổi` và nút `Xem văn bản` / `Văn bản liên quan`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 11.29s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 26 — 2026-12-30 22:39 (Đổi tiêu đề `Bị sửa đổi nhiều` thành `Văn bản có nhiều thay đổi`)

### 1. Mục tiêu phiên
- Đổi nhãn widget và tùy chọn sắp xếp `Bị sửa đổi nhiều` sang tên dễ hiểu hơn (`Văn bản có nhiều thay đổi` / `Có nhiều thay đổi nhất`).

### 2. Chi tiết thay đổi
- **Sửa [`LawSearchPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/LawSearchPage.tsx):** Cập nhật tiêu đề widget thành `Văn bản có nhiều thay đổi` và tùy chọn sắp xếp thành `Có nhiều thay đổi nhất`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 10.48s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 27 — 2026-12-30 22:40 (Bổ sung Phân trang đầy đủ cho Tra cứu văn bản & Kho Luật Admin)

### 1. Mục tiêu phiên
- Thêm phân trang hiển thị rõ ràng kèm chọn số lượng hiển thị mỗi trang (`10 / 20 / 50`) cho cả `/tra-cuu-van-ban` và tab **Kho Luật** trên Admin Dashboard.

### 2. Chi tiết thay đổi theo từng file
- **Sửa [`LawSearchPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/LawSearchPage.tsx):** Đặt `pageSize` mặc định `10`, hiển thị thanh `Pagination` với `pageSizeOptions={[10, 20, 50]}` và `onPageSizeChange`, tự cuộn lên đầu trang khi chuyển trang.
- **Sửa [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx):** Dùng `usePagination(laws, 10)` và component `Pagination` của `@mtdd/ui` cho danh sách văn bản ở tab **Kho Luật**.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 11.64s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`.

---

## Phiên 28 — 2026-12-30 22:43 (Khởi tạo Git, Push toàn bộ source lên GitHub & Bổ sung Rule tự động Push)

### 1. Mục tiêu phiên
- Khởi tạo Git repository tại `d:\LAW_WEB`, kết nối remote `https://github.com/minhthanhhlht/law_web.git`, đẩy toàn bộ source code lên nhánh `main`.
- Bổ sung quy tắc tự động commit & push code mới nhất sau bất kỳ chỉnh sửa nào vào `AGENTS.md`.

### 2. Chi tiết thay đổi
- **Sửa [`AGENTS.md`](file:///d:/LAW_WEB/AGENTS.md):** Thêm quy tắc tại mục 5 về việc tự động `git add -A`, `git commit` và `git push origin main` sau mọi chỉnh sửa.
- **Khởi tạo Git:** `git init -b main`, gắn remote `origin https://github.com/minhthanhhlht/law_web.git` (loại trừ `.env`, `node_modules`, `dist`, `backend/storage` qua `.gitignore`).

---

## Phiên 29 — 2027-01-01 16:41 (Tự động tải & chọn Model tương ứng theo API Key trên Admin Dashboard)

### 1. Mục tiêu phiên
- Cho phép hệ thống tự động lấy danh sách model thực tế từ API key của **Gemini**, **Claude**, **OpenAI** sau khi Test kết nối thành công (hoặc khi đã có key) để Admin chọn trực tiếp trong dropdown.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`aiProviderService.js`](file:///d:/LAW_WEB/backend/src/services/aiProviderService.js): Thêm `listProviderModels(providerName, apiKeyOverride)` gọi API danh sách model của Gemini (`v1beta/models`), Claude (`v1/models`) và OpenAI (`v1/models`); cập nhật `testProviderConnection` hỗ trợ test trực tiếp key mới nhập và trả về kèm danh sách `models`.
  - Sửa [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js): Cập nhật `POST /api/admin/ai-settings/:provider/test` (nhận `api_key` tùy chọn) và thêm `POST /api/admin/ai-settings/:provider/models`.
- **Frontend:**
  - Sửa [`adminApi.ts`](file:///d:/LAW_WEB/frontend/src/api/adminApi.ts): Cập nhật `testAiSettingApi` trả về `models` và thêm `fetchAiModelsApi`.
  - Sửa [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx): Tự động tải danh sách model cho các provider đã có key hoặc ngay sau khi Test thành công; chuyển ô **Model Cơ bản** và **Model Nâng cao** sang `Select searchable` khi có danh sách model.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `aiProviderService.js` & `adminRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.04s`).
- Khởi động lại server `npm start` tại `http://localhost:4000` và đẩy code lên `origin/main`.

---

## Phiên 30 — 2027-01-01 16:46 (Hiển thị trạng thái kết nối AI hiện tại trên Admin Dashboard & Header)

### 1. Mục tiêu phiên
- Hiển thị trạng thái kết nối trực tiếp (`Đang kết nối`, `Đang kiểm tra`, `Lỗi kết nối`, `Chưa có Key`) cho từng AI Provider trên Admin Dashboard và trạng thái AI mặc định trên thanh Header chung.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`server.js`](file:///d:/LAW_WEB/backend/src/server.js): Mở rộng `GET /api/health` kiểm tra kết nối DB (`SELECT 1`) và trả về trạng thái provider AI mặc định (`provider`, `model_basic`, `model_advanced`, `configured`).
- **Frontend:**
  - Sửa [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx): Hiển thị `StatusPill` trạng thái AI mặc định (`AI: GEMINI · Sẵn sàng` / `Chưa có Key`) trên `topbarRight`.
  - Sửa [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx): Tự động kiểm tra kết nối cho các provider đã có API key khi mở trang và cập nhật `StatusPill` (`Đang kết nối` / `Đang kiểm tra` / `Lỗi kết nối` / `Chưa có Key`) trên từng thẻ provider.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `server.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 12.09s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 31 — 2027-01-01 16:54 (Tạo hợp đồng mẫu ~10 trang `.docx` để kiểm thử Review AI)

### 1. Mục tiêu phiên
- Soạn 1 file hợp đồng dịch vụ CNTT mẫu (~10 trang, gồm 14 Điều + 3 Phụ lục) có cài sẵn các tình huống rủi ro pháp lý thực tế để kiểm thử toàn bộ luồng rà soát hợp đồng AI.

### 2. Chi tiết thay đổi
- **Tạo mới [`Hop_dong_dich_vu_CNTT_mau_10_trang.docx`](file:///d:/LAW_WEB/samples/Hop_dong_dich_vu_CNTT_mau_10_trang.docx):**
  - Gài sẵn các điểm test: dẫn chiếu luật hết hiệu lực (`68/2014/QH13`), mức phạt vi phạm 25% (trái Điều 301 Luật Thương mại `36/2005/QH11`), điều khoản chấm dứt/bồi thường bất cân xứng, nghiệm thu không thời hạn, sở hữu trí tuệ gộp cả nền tảng có sẵn, điều khoản trọng tài/tòa án mập mờ.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- Tạo thành công file `.docx` (`18.575 bytes`) và đẩy lên `origin/main`.

---

## Phiên 32 — 2027-01-01 16:57 (Sửa lỗi layout bị ép `Tabs` ở cột trái trang Review)

### 1. Mục tiêu phiên
- Khắc phục lỗi giao diện khiến thanh `Tabs` (`Rủi ro`, `Tóm tắt`, `Hỏi đáp AI`) ở cột trái của `ReviewPage.tsx` bị bẹp/cắt mất nửa trên khi danh sách thẻ rủi ro dài.

### 2. Chi tiết thay đổi
- **Sửa [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx):** Thay `flex flex-col gap-3` bằng `space-y-3 overflow-y-auto pr-1 h-full` trên cột trái (`lg:col-span-2`) để các thành phần con không bị `flex-shrink`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 15.23s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 33 — 2027-01-01 16:59 (Nâng cấp hiển thị file `.docx` theo chuẩn trang Word A4)

### 1. Mục tiêu phiên
- Khắc phục tình trạng file `.docx` hiển thị dạng text thô khi không có LibreOffice, nâng cấp thành bản xem chuẩn trang giấy Word A4 giữ nguyên bảng biểu, tiêu đề, chữ đậm/nghiêng, zoom và highlight theo đoạn.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`documentService.js`](file:///d:/LAW_WEB/backend/src/services/documentService.js): Trong `extractDocxPages`, gọi song song `mammoth.extractRawText` và `mammoth.convertToHtml` để lưu kèm `html` trong `pages_json`.
- **Frontend:**
  - Sửa [`review.ts`](file:///d:/LAW_WEB/frontend/src/types/review.ts): Thêm `html?: string` vào `ContractPageText`.
  - Sửa [`index.css`](file:///d:/LAW_WEB/frontend/src/index.css): Thêm style `.docx-paper` (font Times New Roman, căn đều 2 bên, bảng biểu có viền và header xám).
  - Sửa [`PdfHighlightViewer.tsx`](file:///d:/LAW_WEB/frontend/src/components/PdfHighlightViewer.tsx): Render khổ giấy A4 (`max-w-[794px]`) với HTML chuẩn từ `.docx`, hỗ trợ zoom `50%–200%` và tự động tô sáng + cuộn tới đoạn khớp khi bấm `Xem vị trí`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `documentService.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 11.04s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 34 — 2027-01-01 17:03 (Giữ căn giữa/căn phải cho bản xem `.docx` & Đặt Zoom mặc định `100%`)

### 1. Mục tiêu phiên
- Bảo toàn căn giữa (Quốc hiệu, Tiêu đề) và căn phải khi chuyển đổi `.docx` sang HTML, đồng thời chỉnh zoom mặc định về `100%` với bước nhảy `10%`.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`documentService.js`](file:///d:/LAW_WEB/backend/src/services/documentService.js): Thêm `mammoth.transforms.paragraph` + `styleMap` (`DocxCenter` → `p.docx-center`, `DocxRight` → `p.docx-right`).
- **Frontend:**
  - Sửa [`index.css`](file:///d:/LAW_WEB/frontend/src/index.css): Thêm `.docx-paper p.docx-center` và `.docx-paper p.docx-right`.
  - Sửa [`PdfHighlightViewer.tsx`](file:///d:/LAW_WEB/frontend/src/components/PdfHighlightViewer.tsx): Đặt `scale` mặc định `1.0` (`100%`), bước nhảy `0.1` (`10%`), và cho phép bấm vào số `%` để reset về `100%`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `documentService.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 12.96s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 35 — 2027-01-01 17:07 (Tự động highlight điều khoản khi trỏ chuột hoặc chọn đề xuất chỉnh sửa)

### 1. Mục tiêu phiên
- Cho phép người dùng chỉ cần trỏ chuột (hover) hoặc bấm chọn vào thẻ rủi ro / từng khối **Đề xuất chỉnh sửa** để highlight trực tiếp đoạn `van_ban_goc` / `location` tương ứng bên tài liệu hợp đồng.

### 2. Chi tiết thay đổi theo từng file
- **Sửa [`PdfHighlightViewer.tsx`](file:///d:/LAW_WEB/frontend/src/components/PdfHighlightViewer.tsx):** Thêm cờ `autoScroll` vào `ActiveHighlight` (hover chỉ tô sáng không gây giật trang; click chọn sẽ tô sáng và cuộn mượt tới vị trí).
- **Sửa [`FindingCard.tsx`](file:///d:/LAW_WEB/frontend/src/components/FindingCard.tsx):** Bổ sung prop `onSelectSnippet`, gắn sự kiện `onMouseEnter` & `onClick` cho cả thẻ `FindingCard` lẫn từng khối đề xuất `de_xuat_sua` (ưu tiên highlight theo `edit.van_ban_goc`).
- **Sửa [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx) & [`SharedReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/SharedReviewPage.tsx):** Truyền `onSelectSnippet` vào `FindingCard`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.23s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 36 — 2027-01-01 17:11 (Thêm tìm kiếm & nút xóa trong Lịch sử rà soát hợp đồng)

### 1. Mục tiêu phiên
- Bổ sung thanh tìm kiếm theo tên hợp đồng/tên file và nút xóa phiên rà soát (kèm hộp thoại xác nhận) trong Drawer Lịch sử rà soát hợp đồng.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`reviewRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/reviewRoutes.js): Hỗ trợ query `?q=` trong `GET /api/review/history` và thêm endpoint `DELETE /api/review/:conversationId` (kiểm tra quyền sở hữu/IDOR, xóa DB và xóa file gốc/PDF trên ổ đĩa).
- **Frontend:**
  - Sửa [`reviewApi.ts`](file:///d:/LAW_WEB/frontend/src/api/reviewApi.ts): Thêm tham số `q` cho `getReviewHistoryApi` và thêm `deleteReviewSessionApi`.
  - Sửa [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx): Thêm `SearchInput`, nút xóa (`Trash2`) và `ConfirmDialog` trong Drawer Lịch sử.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `reviewRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 12.39s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 37 — 2027-01-01 17:13 (Làm đẹp giao diện khối trạng thái AI đang phân tích)

### 1. Mục tiêu phiên
- Thiết kế lại khối thông báo tiến trình `reviewing` trên trang Rà soát hợp đồng cho hiện đại, mượt mà và trực quan hơn.

### 2. Chi tiết thay đổi
- **Sửa [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx):** Thay thế khối viền thô bằng card gradient xanh nhẹ kèm icon spinner (`Loader2`), dòng trạng thái + số điểm rủi ro đã trích xuất, thanh tiến trình động và nút `Dừng` tinh gọn (`Square`).

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.96s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 38 — 2027-01-01 17:15 (Thêm tính năng thu gọn / mở rộng thẻ rủi ro `FindingCard`)

### 1. Mục tiêu phiên
- Cho phép thu gọn / mở rộng từng thẻ rủi ro khi bấm vào thẻ hoặc nút mũi tên để danh sách rủi ro gọn gàng, dễ theo dõi hơn.

### 2. Chi tiết thay đổi
- **Sửa [`FindingCard.tsx`](file:///d:/LAW_WEB/frontend/src/components/FindingCard.tsx):** Thêm state `expanded` (mặc định thu gọn, hiển thị số đề xuất sửa), nút `ChevronDown`/`ChevronUp`, và tự mở rộng + highlight khi bấm vào thẻ hoặc bấm `Xem vị trí`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 12.05s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 39 — 2027-01-01 17:17 (Bo tròn khung cột trái, thẻ rủi ro và nút `Xem vị trí`)

### 1. Mục tiêu phiên
- Bo tròn mềm mại hơn cho khung cột trái, banner cảnh báo luật hết hiệu lực, các thẻ rủi ro `FindingCard` và nút `Xem vị trí`.

### 2. Chi tiết thay đổi theo từng file
- **Sửa [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx):** Thêm `rounded-2xl border bg-white/60 dark:bg-zinc-900/40 p-3` cho cột trái.
- **Sửa [`FindingCard.tsx`](file:///d:/LAW_WEB/frontend/src/components/FindingCard.tsx):** Thêm `rounded-2xl` cho `Card` và `rounded-full` cho nút `Xem vị trí`.
- **Sửa [`ExpiredLawBanner.tsx`](file:///d:/LAW_WEB/frontend/src/components/ExpiredLawBanner.tsx):** Thêm `rounded-2xl` cho `Alert`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 15.90s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 40 — 2027-01-01 17:24 (Thiết kế lại `/phan-tich-hop-dong` chuẩn giao diện `emlaw.vn`)

### 1. Mục tiêu phiên
- Kiểm tra trực tiếp giao diện `https://emlaw.vn/phan-tich-hop-dong` trên Chrome và thiết kế lại toàn bộ `ReviewPage.tsx`, `FindingCard.tsx`, `PdfHighlightViewer.tsx`, `index.css` khớp chuẩn giao diện đó.

### 2. Chi tiết thay đổi theo từng file
- **Sửa [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx):**
  - Màn hình Upload tối giản: nút pill `Lịch sử` góc trên phải + khung kéo thả căn giữa (`848px × 384px`, `2px dashed`).
  - Màn hình Split-Screen 50/50: topbar cột trái (`Chia sẻ`, `Tải (.docx)`, `Lịch sử`, `Rà soát lại`, `Review hợp đồng mới`), phần phân tích cuộn mượt (`Tóm tắt & Đánh giá tổng quan`, `Hiệu lực văn bản`, `Những điểm cần lưu ý trong hợp đồng` kèm badge đếm `Cảnh báo` / `Nguy hiểm`, nút tải `.docx`), và thanh prompt/chat ghim cố định ở đáy (pill `Cơ bản`/`Nâng cao`, bộ đếm `0 / 5000`, nút gửi tròn).
- **Sửa [`FindingCard.tsx`](file:///d:/LAW_WEB/frontend/src/components/FindingCard.tsx):** Bố cục accordion mũi tên trái, tiêu đề giữa, badge mức độ & trang bên phải.
- **Sửa [`PdfHighlightViewer.tsx`](file:///d:/LAW_WEB/frontend/src/components/PdfHighlightViewer.tsx) & [`index.css`](file:///d:/LAW_WEB/frontend/src/index.css):** Thanh zoom `- 100% +` dạng pill nổi căn giữa phía trên và tiêu đề Điều màu xanh dương trong `.docx-paper`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.22s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 41 — 2027-01-01 17:27 (Làm dịu viền khung upload & khung cột trái `ReviewPage`)

### 1. Mục tiêu phiên
- Thay viền đen đậm `border-zinc-900` trên khung kéo thả hợp đồng và viền khung cột trái bằng viền xám nhẹ tinh tế hơn.

### 2. Chi tiết thay đổi
- **Sửa [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx):** Đổi viền dropzone sang `border-zinc-300 hover:border-blue-400 dark:border-zinc-700` và viền cột trái sang `border-zinc-200/80 dark:border-zinc-800`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 12.21s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 42 — 2027-01-01 17:29 (Rà soát & tinh chỉnh toàn bộ viền xám dịu mắt, cân đối UI trang Review)

### 1. Mục tiêu phiên
- Rà soát toàn bộ giao diện trang Rà soát hợp đồng (`/phan-tich-hop-dong`), loại bỏ toàn bộ viền đen đậm thay bằng viền xám nhẹ đồng bộ, cân chỉnh chiều cao tránh tràn cuộn và bỏ nút tải `.docx` bị lặp ở topbar.

### 2. Chi tiết thay đổi theo từng file
- **Sửa [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx):** Chỉnh chiều cao `h-[calc(100vh-112px)] min-h-[560px]`, bỏ nút `Tải (.docx)` trùng lặp trên topbar (giữ nút CTA chính dưới danh sách rủi ro), đồng bộ viền `border-zinc-200/80 dark:border-zinc-800` cho topbar, thanh prompt, lịch sử và link chia sẻ.
- **Sửa [`PdfHighlightViewer.tsx`](file:///d:/LAW_WEB/frontend/src/components/PdfHighlightViewer.tsx):** Đồng bộ viền xám dịu cho khung viewer và thanh zoom pill.
- **Sửa [`FindingCard.tsx`](file:///d:/LAW_WEB/frontend/src/components/FindingCard.tsx) & [`RagLogPanel.tsx`](file:///d:/LAW_WEB/frontend/src/components/RagLogPanel.tsx):** Đồng bộ viền `border-zinc-200/80 dark:border-zinc-800` cho thẻ rủi ro, khối đề xuất sửa và các dòng tra cứu căn cứ.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 12.81s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 43 — 2027-01-01 17:31 (Cân đối padding trên/dưới thẻ rủi ro `FindingCard` khi thu gọn)

### 1. Mục tiêu phiên
- Khắc phục lỗi `CardHeader` của `@mtdd/ui` có `md:pb-0` làm thẻ rủi ro khi thu gọn bị lệch padding trên/dưới.

### 2. Chi tiết thay đổi
- **Sửa [`FindingCard.tsx`](file:///d:/LAW_WEB/frontend/src/components/FindingCard.tsx):** Ghi đè padding đối xứng `!p-3.5 md:!p-4` khi thu gọn và `!px-4 !pt-3.5 !pb-2` khi mở rộng.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 16.59s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 44 — 2027-01-01 17:37 (Hiển thị `ChatTypingIndicator` & tự động cuộn khi AI trả lời hỏi đáp hợp đồng)

### 1. Mục tiêu phiên
- Khắc phục tình trạng hiển thị bong bóng chat trắng rỗng khi người dùng gửi câu hỏi tiếp trên hợp đồng và AI đang xử lý trước khi trả token đầu tiên.

### 2. Chi tiết thay đổi theo từng file
- **Sửa [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx):** Ẩn `ChatMessage` rỗng khi `chatting` và hiển thị `ChatTypingIndicator` ("AI đang đọc hợp đồng và soạn câu trả lời..."), đồng thời tự động cuộn mượt xuống `chatEndRef`.
- **Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx):** Ẩn `ChatMessage` rỗng trong lúc `streaming` để chỉ hiển thị `ChatTypingIndicator` gọn gàng.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 12.55s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 45 — 2027-01-01 17:39 (Render Markdown chuẩn cho câu trả lời AI & Tóm tắt hợp đồng)

### 1. Mục tiêu phiên
- Chuyển toàn bộ câu trả lời của AI (có chứa `**`, `###`, danh sách Markdown) từ text thô sang render HTML/React sạch đẹp bằng `react-markdown`.

### 2. Chi tiết thay đổi theo từng file
- **Cài package:** `react-markdown` trong `frontend/package.json`.
- **Tạo mới [`MarkdownContent.tsx`](file:///d:/LAW_WEB/frontend/src/components/MarkdownContent.tsx):** Component render Markdown (headings, bold, bullet/ordered lists, blockquote, inline code).
- **Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx) & [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx):** Dùng `<MarkdownContent />` cho các tin nhắn `assistant` và phần `Tóm tắt & Đánh giá tổng quan`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.04s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 46 — 2027-01-01 17:47 (Hiển thị trực tiếp tên Provider & Model thực tế trên mỗi câu trả lời AI)

### 1. Mục tiêu phiên
- Trả về tên `provider` và `model` thực tế đã thực thi từ API key trong SSE `finalResponse` và hiển thị trực tiếp trên giao diện Hỏi đáp pháp lý lẫn Rà soát hợp đồng.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`aiProviderService.js`](file:///d:/LAW_WEB/backend/src/services/aiProviderService.js): Trả thêm `provider` cùng `text`, `model` trong `generateCompletion` và `streamCompletion`.
  - Sửa [`aiReviewService.js`](file:///d:/LAW_WEB/backend/src/services/aiReviewService.js) & [`aiChatService.js`](file:///d:/LAW_WEB/backend/src/services/aiChatService.js): Đính kèm `provider` và `model` vào event `finalResponse`.
- **Frontend:**
  - Sửa [`review.ts`](file:///d:/LAW_WEB/frontend/src/types/review.ts), [`chatApi.ts`](file:///d:/LAW_WEB/frontend/src/api/chatApi.ts), [`reviewApi.ts`](file:///d:/LAW_WEB/frontend/src/api/reviewApi.ts): Bổ sung `provider` & `model`.
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx) & [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx): Hiển thị nhãn `PROVIDER · model` (VD: `GEMINI · gemini-2.5-flash`) trên từng câu trả lời AI và ở tiêu đề `Tóm tắt & Đánh giá tổng quan`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `aiProviderService.js`, `aiReviewService.js`, `aiChatService.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.71s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 47 — 2027-01-01 17:50 (Đồng bộ real-time trạng thái bật/tắt AI trên Header & Admin Dashboard)

### 1. Mục tiêu phiên
- Cập nhật ngay lập tức trạng thái `Đã tắt` / `Sẵn sàng` trên thẻ Provider và thanh Header chung khi Admin bật/tắt `Kích hoạt` hoặc lưu cấu hình AI.

### 2. Chi tiết thay đổi theo từng file
- **Sửa [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx):** Lắng nghe sự kiện `law-web-ai-status-changed`, `focus` và polling 15s gọi `/api/health`; hiển thị `AI: Đã tắt` khi `ai` là `null`.
- **Sửa [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx):** Hiển thị `StatusPill` `Đã tắt` khi `!item.is_enabled` và phát sự kiện `law-web-ai-status-changed` sau khi lưu cấu hình.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 16.43s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.

---

## Phiên 48 — 2027-01-01 17:54 (Khắc phục lỗi không trả lời / bong bóng rỗng khi đổi model hoặc có tin nhắn trùng role)

### 1. Mục tiêu phiên
- Khắc phục lỗi gửi câu hỏi tiếp theo sau khi đổi model AI bị ra bong bóng trắng rỗng do lịch sử chat chứa tin nhắn rỗng/trùng role liên tiếp hoặc lỗi từ provider không hiển thị rõ trong khung chat.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`aiReviewService.js`](file:///d:/LAW_WEB/backend/src/services/aiReviewService.js) & [`aiChatService.js`](file:///d:/LAW_WEB/backend/src/services/aiChatService.js): Lọc bỏ tin nhắn rỗng và tự động gộp các tin nhắn cùng `role` liên tiếp trước khi gửi sang Gemini/Claude/OpenAI; log chi tiết lỗi stream ra console server.
- **Frontend:**
  - Sửa [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx) & [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx): Luôn ẩn bong bóng `assistant` rỗng và hiển thị thông báo lỗi cụ thể (`⚠️ Lỗi AI: ...`) ngay trong khung chat nếu provider trả về lỗi.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `aiReviewService.js` & `aiChatService.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 16.39s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 49 — 2027-01-01 18:00 (Tạo file hợp đồng mẫu khoảng 500 trang để kiểm thử)

### 1. Mục tiêu phiên
- Tạo file hợp đồng mẫu quy mô lớn (~500 trang A4) theo chuẩn pháp lý Việt Nam kèm các tình huống rủi ro/luật hết hiệu lực để kiểm thử tải và phân tích trên hệ thống.

### 2. Chi tiết thay đổi theo từng file
- **Tạo mới [`Hop_dong_mau_500_trang.docx`](file:///d:/LAW_WEB/samples/Hop_dong_mau_500_trang.docx):** Hợp đồng Tổng thầu EPC & Cung cấp Hệ thống CNTT Tích hợp Toàn diện (Số: `02/2027/HĐEPC-CNTT`) gồm trang bìa, căn cứ pháp lý (có cài cắm `68/2014/QH13` và `43/2013/QH13` để test đối chiếu hiệu lực), 15 Chương điều khoản chi tiết (có cài cắm các điều khoản rủi ro về phạt vi phạm không trần, giữ lại 10% không thời hạn, SHTT trước thanh toán, đơn phương chấm dứt) và 12 Phụ lục chuyên sâu kèm bảng biểu.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- Sinh file bằng `docx` v9.22.0 và kiểm tra nội dung bằng `mammoth`: `952.864` ký tự, `202.328` từ (~`506` trang A4 ước tính theo mật độ 400 từ/trang, kết hợp bảng biểu và ngắt trang chương/phụ lục), kích thước file nén `87.992 bytes` (~0.08 MB).
- Đẩy file lên `origin/main`.


---

## Phiên 50 — 2027-01-01 19:50 (Hiển thị tiến trình real-time khi nạp văn bản vào Kho Luật)

### 1. Mục tiêu phiên
- Bổ sung thanh tiến trình và thông báo từng giai đoạn theo thời gian thực khi Admin nạp văn bản luật mới vào Kho Luật (upload file, trích xuất/OCR, tách & đánh chỉ mục điều khoản vào PostgreSQL).

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`lawRagService.js`](file:///d:/LAW_WEB/backend/src/services/lawRagService.js): Thêm callback `onProgress` trong `ingestLawDocument` báo tiến độ từng lô điều khoản (`60% → 95%`).
  - Sửa [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js): Hỗ trợ `?stream=1` (`text/event-stream`) trên `POST /api/admin/laws/upload` phát các sự kiện `extracting`, `indexing`, `done`, `error`.
- **Frontend:**
  - Sửa [`adminApi.ts`](file:///d:/LAW_WEB/frontend/src/api/adminApi.ts): Dùng `XMLHttpRequest` trong `uploadAdminLawApi` kết hợp `xhr.upload.onprogress` (`0% → 30%`) và đọc SSE stream từ `xhr.onprogress` (`35% → 100%`).
  - Sửa [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx): Dùng component `Progress` của `@mtdd/ui` hiển thị thanh tiến trình % và mô tả giai đoạn ngay trên form Nạp Kho Luật.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check backend/src/services/lawRagService.js` & `node --check backend/src/routes/adminRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.07s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 51 — 2027-01-01 20:03 (Thêm tính năng Đồng bộ Kho Luật trực tiếp từ Web)

### 1. Mục tiêu phiên
- Cho phép Admin đồng bộ văn bản pháp luật từ cổng công khai (`vanban.chinhphu.vn`, hỗ trợ nhận diện `vbpl.vn`) ngay trên giao diện Admin Dashboard kèm thanh tiến trình real-time.

### 2. Chi tiết thay đổi theo từng file
- **Cài package:** `cheerio` trong `backend/package.json`.
- **Backend:**
  - Tạo mới [`lawSyncService.js`](file:///d:/LAW_WEB/backend/src/services/lawSyncService.js): Hỗ trợ quét danh sách văn bản mới nhất / lọc theo từ khóa / bóc chi tiết từ URL trực tiếp trên `vanban.chinhphu.vn` (tự động tải PDF/DOCX đính kèm và trích xuất văn bản qua `extractPdfPages`/`extractDocxPages`/`ocrPdfWithGemini`), kiểm tra domain chống SSRF, và phát hiện minh bạch khi `vbpl.vn` bật lớp JS chống bot.
  - Sửa [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js): Thêm endpoint SSE `POST /api/admin/laws/sync` (validate bằng `zod`).
- **Frontend:**
  - Sửa [`adminApi.ts`](file:///d:/LAW_WEB/frontend/src/api/adminApi.ts): Thêm `syncAdminLawsApi` đọc SSE stream tiến trình đồng bộ.
  - Sửa [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx): Thêm card **Đồng bộ tự động từ Cổng Pháp luật** trong tab Kho Luật với chọn nguồn, chế độ (quét danh sách / dán link), bộ lọc và thanh `Progress`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check backend/src/services/lawSyncService.js` & `node --check backend/src/routes/adminRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 15.63s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 52 — 2027-01-01 20:11 (Tự động trích xuất Ngày ban hành `issued_on` & Ngày hiệu lực `effective_from` từ văn bản)

### 1. Mục tiêu phiên
- Khi upload file hoặc đồng bộ văn bản từ cổng công khai mà người dùng không nhập tay, tự động đọc ngày ban hành (`issued_on`) và ngày có hiệu lực (`effective_from`) trực tiếp từ nội dung văn bản thay vì rơi về ngày upload (`created_at`).

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`lawRagService.js`](file:///d:/LAW_WEB/backend/src/services/lawRagService.js): Thêm `extractIssuedOnFromText` (nhận diện dòng địa danh `Hà Nội, ngày ... tháng ... năm ...`, câu `thông qua/ban hành ngày ...` hoặc `ngày dd/mm/yyyy`) và `extractEffectiveFromText` (`có hiệu lực thi hành từ ngày ...`); lưu `issued_on` & `effective_from` vào `law_documents`.
  - Sửa [`lawSyncService.js`](file:///d:/LAW_WEB/backend/src/services/lawSyncService.js): Tách riêng `issued_on` (`Ngày ban hành`) và `effective_from` (`Ngày có hiệu lực`) từ metadata trang nguồn `vanban.chinhphu.vn`.
  - Sửa [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js): Bổ sung `issued_on` vào `lawUploadSchema`.
- **Frontend:**
  - Sửa [`adminApi.ts`](file:///d:/LAW_WEB/frontend/src/api/adminApi.ts) & [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx): Bổ sung ô `Ngày ban hành (tự lấy từ file nếu trống)` trong form Nạp Kho Luật.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `lawRagService.js`, `lawSyncService.js`, `adminRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 15.86s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 53 — 2027-01-01 20:14 (Tự động trích xuất toàn bộ metadata văn bản khi upload nếu bỏ trống)

### 1. Mục tiêu phiên
- Cho phép Admin chỉ cần kéo thả file hoặc dán nội dung văn bản luật (không bắt buộc nhập tay `ref`, số hiệu, tên văn bản, loại, cơ quan ban hành, ngày ban hành, ngày hiệu lực, văn bản thay thế); hệ thống tự động trích xuất toàn bộ thông tin từ nội dung văn bản.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`lawRagService.js`](file:///d:/LAW_WEB/backend/src/services/lawRagService.js): Thêm `extractLawMetadataFromText` (`extractNumberFromText`, `extractTypeFromText`, `extractAgencyFromText`, `extractTitleFromText`, `extractReplacesNumberFromText`, `extractIssuedOnFromText`, `extractEffectiveFromText`) và tích hợp vào `ingestLawDocument` khi các trường đầu vào bỏ trống.
  - Sửa [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js): Bỏ bắt buộc `min(2)` cho `ref`, `number`, `title`, `type`, `agency` trong `lawUploadSchema`; truyền `original_filename` vào `ingestLawDocument`.
- **Frontend:**
  - Sửa [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx): Bỏ `required` trên các ô `ref`, `number`, `title`, mặc định `lawType` là `""` (*Tự nhận diện từ văn bản*) và `lawAgency` là `""`, hiển thị số hiệu & tên văn bản vừa trích xuất được trong thông báo thành công.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `lawRagService.js` & `adminRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 17.48s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health`, test `extractLawMetadataFromText` và push lên `origin/main`.


---

## Phiên 54 — 2027-01-01 20:19 (Đưa mục Trang chủ lên đầu sidebar Admin)

### 1. Mục tiêu phiên
- Sắp xếp lại thứ tự menu sidebar ở giao diện Admin để mục **Trang chủ** nằm ở vị trí đầu tiên.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx): Đưa mục `Trang chủ` (`open-user-app`) lên đầu mảng `navItems` khi `adminMode = true` (trước `Admin Dashboard` và `Kho Luật`).

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.49s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 55 — 2027-01-01 20:25 (Thêm trang Cài đặt tài khoản cho User ngay trên nút thu gọn sidebar)

### 1. Mục tiêu phiên
- Bổ sung trang Cài đặt cá nhân (`/cai-dat`) cho phép mọi người dùng (bao gồm `user` thường) tự đổi tên hiển thị, đổi mật khẩu và chỉnh giao diện Sáng/Tối; đặt nút **Cài đặt** ngay phía trên nút **Thu gọn sidebar** ở `sidebarFooter`.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`authService.js`](file:///d:/LAW_WEB/backend/src/services/authService.js): Thêm `updateUserProfile(userId, { name, current_password, new_password })` (kiểm tra mật khẩu hiện tại bằng `bcryptjs` khi đổi mật khẩu).
  - Sửa [`authRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/authRoutes.js): Thêm route `PATCH /api/auth/me` (qua `requireAuth`, validate bằng `zod`).
- **Frontend:**
  - Sửa [`authApi.ts`](file:///d:/LAW_WEB/frontend/src/api/authApi.ts) & [`AuthContext.tsx`](file:///d:/LAW_WEB/frontend/src/contexts/AuthContext.tsx): Thêm `updateMeApi` và `updateUser`.
  - Tạo mới [`SettingsPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/SettingsPage.tsx): Giao diện đổi tên hiển thị, đổi mật khẩu (có nút hiện/ẩn) và chuyển chế độ Sáng/Tối.
  - Sửa [`App.tsx`](file:///d:/LAW_WEB/frontend/src/App.tsx) & [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx): Đăng ký route `/cai-dat` (cho cả User và Admin) và thêm nút **Cài đặt** ngay phía trên nút **Thu gọn sidebar** trong `sidebarFooter`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `authService.js` & `authRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 16.22s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 56 — 2027-01-01 20:32 (Khôi phục Căn cứ được trích dẫn & log tra cứu khi mở lại lịch sử Hỏi đáp AI)

### 1. Mục tiêu phiên
- Khắc phục lỗi khi refresh trang và mở lại cuộc trò chuyện trong Lịch sử Hỏi đáp AI, phần **Căn cứ được trích dẫn** và log tra cứu bị mất do `setCitations([])` và `setRagSteps([])`.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx): Trong `handleLoadConversation`, khôi phục `ragSteps` từ `rag_log` của tin nhắn `assistant` gần nhất và gọi lại `resolveCitationsApi(...)` từ nội dung các câu trả lời `assistant` để hiển thị đầy đủ danh sách **Căn cứ được trích dẫn**.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.78s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 57 — 2027-01-01 20:40 (Hỗ trợ đọc trực tiếp file `.doc` cũ không cần LibreOffice)

### 1. Mục tiêu phiên
- Khắc phục lỗi `Định dạng .doc cũ cần LibreOffice để đọc` khi nạp các văn bản pháp luật đuôi `.doc` (Word 97-2003 hoặc HTML/XML/DOCX đổi đuôi `.doc` tải từ cổng pháp luật).

### 2. Chi tiết thay đổi theo từng file
- **Cài package:** `word-extractor` trong `backend/package.json`.
- **Backend:**
  - Sửa [`documentService.js`](file:///d:/LAW_WEB/backend/src/services/documentService.js): Thêm hàm `extractDocText` tự động xử lý cả 4 trường hợp của file `.doc`: (1) DOCX đổi đuôi (qua `mammoth`), (2) HTML/MHTML/XML lưu đuôi `.doc` (qua `cheerio`), (3) Word 97-2003 binary OLE2 (qua `word-extractor` thuần JS), và (4) fallback LibreOffice nếu cần.
  - Sửa [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js): Dùng `extractDocText` thay cho `convertDocToPdf` khi nạp file `.doc` vào Kho Luật.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `documentService.js` & `adminRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.79s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 58 — 2027-01-01 20:42 (Căn thẳng hàng các ô Trạng thái / Ngày ban hành / Ngày có hiệu lực trên form Nạp Kho Luật)

### 1. Mục tiêu phiên
- Khắc phục lỗi nhãn `Ngày ban hành (tự lấy từ file nếu trống)` bị xuống 2 dòng làm ô chọn ngày bị tụt lệch so với 2 cột bên cạnh.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx): Rút gọn label về 1 dòng (`Ngày ban hành`, `Ngày có hiệu lực`) và chuyển phần chú thích xuống `hint="Tự trích xuất nếu để trống"` để cả 3 ô thẳng hàng nhau.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 22.00s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 59 — 2027-01-01 20:50 (Tự động cuộn xuống dưới cùng ở toàn bộ các khung hỏi đáp AI)

### 1. Mục tiêu phiên
- Đảm bảo tất cả các giao diện hỏi đáp AI đều tự động cuộn xuống dưới cùng khi có tin nhắn mới, khi AI đang stream câu trả lời hoặc khi mở lại từ Lịch sử.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx): Thêm `chatScrollRef` và `useEffect` tự động cuộn khung hội thoại xuống đáy theo `[messages, streaming, progressLabel]`.
  - Sửa [`ReviewChatPanel.tsx`](file:///d:/LAW_WEB/frontend/src/components/ReviewChatPanel.tsx): Thêm `scrollRef` và `useEffect` tự động cuộn khung chat xuống đáy theo `[messages, streaming]`.
  - (Kiểm tra [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx) đã có sẵn `chatEndRef.current?.scrollIntoView` hoạt động ổn định.)

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 16.92s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 60 — 2027-01-01 21:08 (Tích hợp thêm nguồn đồng bộ `congbao.chinhphu.vn`)

### 1. Mục tiêu phiên
- Tích hợp thêm Cổng Công báo điện tử Chính phủ (`congbao.chinhphu.vn`) vào tính năng Đồng bộ Kho Luật tự động trên Admin Dashboard.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`lawSyncService.js`](file:///d:/LAW_WEB/backend/src/services/lawSyncService.js): Thêm `congbao.chinhphu.vn` & `congbaocdn.chinhphu.vn` vào `ALLOWED_HOSTS`, bổ sung `fetchCongBaoList` (lấy danh sách `/van-ban/...`) và `parseCongBaoDetail` (ưu tiên tải PDF chính thức từ `congbaocdn.chinhphu.vn` hoặc đọc toàn văn HTML `.content.show_tab`).
  - Sửa [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js): Mở rộng `lawSyncSchema` chấp nhận `source: 'congbao'`.
- **Frontend:**
  - Sửa [`adminApi.ts`](file:///d:/LAW_WEB/frontend/src/api/adminApi.ts) & [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx): Thêm lựa chọn `congbao.chinhphu.vn (Công báo)` trong dropdown Nguồn văn bản.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `lawSyncService.js` & `adminRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.77s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 61 — 2027-01-01 21:15 (Bỏ giới hạn 60.000 ký tự — Rà soát & Hỏi đáp hợp đồng dài không giới hạn trang)

### 1. Mục tiêu phiên
- Loại bỏ giới hạn cắt ngắn `60.000` ký tự khi rà soát hợp đồng và `25.000` ký tự khi hỏi đáp tiếp về hợp đồng, hỗ trợ phân tích toàn bộ hợp đồng dài tới 500+ trang.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`aiReviewService.js`](file:///d:/LAW_WEB/backend/src/services/aiReviewService.js):
    - Thêm `splitContractIntoChunks(pages, extractedText, 45000)` chia hợp đồng dài thành từng phần theo ranh giới trang (`--- TRANG X ---`), giữ nguyên tốc độ 1 lượt với hợp đồng ngắn và chạy tuần tự từng phần kèm tiến trình `Phần i/N (Trang X–Y)` với hợp đồng dài, stream từng rủi ro ngay khi phát hiện và tổng hợp tóm tắt toàn hợp đồng.
    - Thêm `selectRelevantContractContext(session, prompt, 45000)` trong `streamContractChat` để tự động tìm các trang khớp từ khóa câu hỏi trên toàn bộ hợp đồng (kể cả trang 300–500) thay vì chỉ cắt 25.000 ký tự đầu.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check backend/src/services/aiReviewService.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.20s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 62 — 2027-01-01 21:28 (Tích hợp Phản biện đa AI cho cả Thẻ rủi ro Hợp đồng & Phòng tranh biện Hỏi đáp)

### 1. Mục tiêu phiên
- Xây dựng cơ chế **Phản biện đa AI (3 vai: Luật sư Đề xuất / Phân tích ↔ Luật sư Phản biện đối lập → Trọng tài AI Chốt kết luận)** cho cả 2 nơi: từng thẻ rủi ro khi Rà soát hợp đồng và Phòng tranh biện trong Hỏi đáp Pháp lý.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Tạo mới [`aiDebateService.js`](file:///d:/LAW_WEB/backend/src/services/aiDebateService.js): Thêm `getDebateParticipants` (tự ghép từ các AI Provider đang bật trong Admin Dashboard; nếu chỉ có 1 provider vẫn chạy được với 2 persona đối lập + model nâng cao làm Trọng tài) và `streamMultiAiDebate` phát SSE `debate_stage`, `debate_delta`, `debate_done`.
  - Sửa [`reviewRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/reviewRoutes.js): Thêm `POST /api/review/:conversationId/findings/:findingIndex/debate` (kiểm tra quyền sở hữu phiên chống IDOR).
  - Sửa [`chatRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/chatRoutes.js): Thêm `POST /api/chat/debate`.
- **Frontend:**
  - Tạo mới [`debateApi.ts`](file:///d:/LAW_WEB/frontend/src/api/debateApi.ts): Helper SSE dùng chung `streamFindingDebateApi` và `streamChatDebateApi`.
  - Sửa [`FindingCard.tsx`](file:///d:/LAW_WEB/frontend/src/components/FindingCard.tsx) & [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx): Thêm nút **Phản biện đa AI** ngay trong từng thẻ rủi ro và hiển thị 3 khung lập luận (*Phân tích* / *Phản biện* / *Trọng tài chốt*) theo thời gian thực.
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx): Thêm nút bật/tắt **Phòng tranh biện AI** trên thanh tùy chọn để 3 vai AI tranh luận trực tiếp trong khung chat và trích dẫn căn cứ luật.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `aiDebateService.js`, `reviewRoutes.js`, `chatRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.97s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 63 — 2027-01-01 21:35 (Trang Lưu trữ & Phân tích Token AI trên Admin Dashboard)

### 1. Mục tiêu phiên
- Tự động ghi nhận lượng token thực tế (`prompt_tokens`, `completion_tokens`, `total_tokens`) từ `usageMetadata` của Gemini / Claude / OpenAI sau mỗi lượt gọi AI và tạo trang thống kê trực quan **Phân tích Token** trong Admin Dashboard.

### 2. Chi tiết thay đổi theo từng file
- **Database:**
  - Tạo mới [`004_add_ai_usage_logs.sql`](file:///d:/LAW_WEB/backend/migrations/004_add_ai_usage_logs.sql): Bảng `ai_usage_logs` kèm các index theo ngày, provider/model và chức năng; đã chạy `npm run db:migrate`.
- **Backend:**
  - Tạo mới [`aiUsageService.js`](file:///d:/LAW_WEB/backend/src/services/aiUsageService.js): `recordAiUsage` và `getAiUsageAnalytics` (tổng hợp hôm nay, theo ngày, theo model, theo chức năng và nhật ký chi tiết có phân trang).
  - Sửa [`aiProviderService.js`](file:///d:/LAW_WEB/backend/src/services/aiProviderService.js): Đọc `usageMetadata` từ `streamGemini`, `streamClaude` (`message_start`/`message_delta`), `streamOpenAI` (`stream_options: { include_usage: true }`) và tự động ghi log trong `streamCompletion`.
  - Sửa [`aiChatService.js`](file:///d:/LAW_WEB/backend/src/services/aiChatService.js), [`aiReviewService.js`](file:///d:/LAW_WEB/backend/src/services/aiReviewService.js), [`aiDebateService.js`](file:///d:/LAW_WEB/backend/src/services/aiDebateService.js): Truyền `usageMeta` (`userId`, `feature`, `quality`).
  - Sửa [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js), [`reviewRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/reviewRoutes.js), [`chatRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/chatRoutes.js): Thêm `GET /api/admin/ai-usage` và truyền `userId`.
- **Frontend:**
  - Sửa [`adminApi.ts`](file:///d:/LAW_WEB/frontend/src/api/adminApi.ts): Thêm `getAiUsageAnalyticsApi` & kiểu `AiUsageAnalytics`.
  - Tạo mới [`TokenUsagePage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/TokenUsagePage.tsx): 4 `StatCard` tổng quan, biểu đồ tiêu thụ theo ngày, phân tích theo Model & Chức năng, và bảng nhật ký chi tiết có phân trang + bộ lọc thời gian/AI.
  - Sửa [`App.tsx`](file:///d:/LAW_WEB/frontend/src/App.tsx) & [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx): Đăng ký route `/token-usage` và thêm mục **Phân tích Token** vào sidebar Admin.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm --prefix backend run db:migrate` → `[Migrate] Applied 004_add_ai_usage_logs.sql`.
- `node --check` cho `aiUsageService.js`, `aiProviderService.js`, `adminRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.84s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 64 — 2027-01-01 21:40 (Chuyển Admin Dashboard sang sidebar, bỏ badge quyền ở header & nâng cấp Profile chi tiết)

### 1. Mục tiêu phiên
- Chuyển nút **Admin Dashboard** từ header xuống sidebar (đặt ngay phía trên nút **Cài đặt**).
- Bỏ hiển thị badge quyền (`SUPER`/`ADMIN`/`USER`) sau tên user trên thanh header.
- Bổ sung hồ sơ chi tiết cho người dùng (`phone`, `company`, `position`, `bio`, avatar, ngày tham gia, trạng thái).

### 2. Chi tiết thay đổi theo từng file
- **Database:**
  - Tạo mới [`005_add_user_profile_fields.sql`](file:///d:/LAW_WEB/backend/migrations/005_add_user_profile_fields.sql): Thêm `phone`, `company`, `position`, `bio` vào bảng `users`; đã chạy `npm run db:migrate`.
- **Backend:**
  - Sửa [`auth.js`](file:///d:/LAW_WEB/backend/src/middlewares/auth.js), [`authService.js`](file:///d:/LAW_WEB/backend/src/services/authService.js), [`authRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/authRoutes.js): Trả về và cho phép cập nhật đầy đủ các trường profile chi tiết qua `PATCH /api/auth/me`.
- **Frontend:**
  - Sửa [`auth.ts`](file:///d:/LAW_WEB/frontend/src/types/auth.ts) & [`authApi.ts`](file:///d:/LAW_WEB/frontend/src/api/authApi.ts): Bổ sung `phone`, `company`, `position`, `bio`.
  - Sửa [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx): Chuyển nút **Admin Dashboard** xuống `sidebarFooter` ngay trên nút **Cài đặt**; bỏ badge quyền ở `topbarRight` và cho phép bấm tên user để mở trang Hồ sơ & Cài đặt.
  - Sửa [`SettingsPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/SettingsPage.tsx): Bổ sung thẻ tổng quan Profile (Avatar, Email, Quyền, Trạng thái, Ngày tham gia, Đơn vị/Chức vụ) và form cập nhật Số điện thoại, Công ty, Chức vụ, Giới thiệu bản thân.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm --prefix backend run db:migrate` → `[Migrate] Applied 005_add_user_profile_fields.sql`.
- `node --check` cho `auth.js`, `authService.js`, `authRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 18.49s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 65 — 2027-01-01 21:42 (Đổi màu nút Lưu hồ sơ sang xanh)

### 1. Mục tiêu phiên
- Chuyển nút **Lưu hồ sơ** trên trang Hồ sơ & Cài đặt tài khoản sang màu xanh dương nổi bật.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`SettingsPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/SettingsPage.tsx): Thêm class `!bg-blue-600 hover:!bg-blue-700 !text-white !border-blue-600` cho nút `Lưu hồ sơ`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 12.17s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 66 — 2027-01-01 21:44 (Khắc phục lỗi SQL `could not determine data type of parameter $1` ở trang Phân tích Token)

### 1. Mục tiêu phiên
- Sửa lỗi truy vấn PostgreSQL ở `getAiUsageAnalytics` khi tải trang **Phân tích Token**.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`aiUsageService.js`](file:///d:/LAW_WEB/backend/src/services/aiUsageService.js): Thay `($1 || ' days')::INTERVAL` bằng `MAKE_INTERVAL(days => $1::int)` và tách riêng tham số `$1::text` cho truy vấn `todayRes` khi lọc theo `provider`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- Test trực tiếp `getAiUsageAnalytics({ days: 30, provider: 'all' })` và `{ days: 7, provider: 'gemini' }` trên PostgreSQL → pass sạch lỗi.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.08s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 67 — 2027-01-01 21:48 (Bổ sung upload ảnh đại diện cá nhân cho Profile người dùng)

### 1. Mục tiêu phiên
- Cho phép mọi người dùng tự tải lên ảnh đại diện (`.png`, `.jpg`, `.jpeg`, `.webp`, tối đa 5 MB) ở trang Hồ sơ & Cài đặt và hiển thị đồng bộ trên thanh Header.

### 2. Chi tiết thay đổi theo từng file
- **Database:**
  - Tạo mới [`006_add_user_avatar.sql`](file:///d:/LAW_WEB/backend/migrations/006_add_user_avatar.sql): Thêm cột `avatar_url` vào bảng `users`; đã chạy `npm run db:migrate`.
- **Backend:**
  - Sửa [`upload.js`](file:///d:/LAW_WEB/backend/src/middlewares/upload.js): Thêm `avatarsDir` và `uploadAvatar` (giới hạn 5 MB, chỉ nhận `.png`, `.jpg`, `.jpeg`, `.webp`).
  - Sửa [`auth.js`](file:///d:/LAW_WEB/backend/src/middlewares/auth.js), [`authService.js`](file:///d:/LAW_WEB/backend/src/services/authService.js), [`authRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/authRoutes.js): Thêm `updateUserAvatar`, `POST /api/auth/avatar` (tự xóa ảnh cũ trên đĩa) và `GET /api/auth/avatar/:filename`.
- **Frontend:**
  - Sửa [`auth.ts`](file:///d:/LAW_WEB/frontend/src/types/auth.ts) & [`authApi.ts`](file:///d:/LAW_WEB/frontend/src/api/authApi.ts): Thêm `avatar_url` và `uploadAvatarApi`.
  - Sửa [`SettingsPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/SettingsPage.tsx) & [`MainLayout.tsx`](file:///d:/LAW_WEB/frontend/src/components/MainLayout.tsx): Thêm nút **Đổi ảnh** trên thẻ tổng quan Profile và hiển thị `Avatar` cạnh tên người dùng trên Header.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm --prefix backend run db:migrate` → `[Migrate] Applied 006_add_user_avatar.sql`.
- `node --check` cho `upload.js`, `auth.js`, `authService.js`, `authRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.69s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 68 — 2027-01-01 21:54 (Tối ưu tốc độ Trọng tài AI Chốt kết luận)

### 1. Mục tiêu phiên
- Khắc phục tình trạng bước **Trọng tài AI Chốt kết luận** đứng ở trạng thái `Đang lập luận...` lâu trước khi bắt đầu trả chữ (do `gemini-2.5-pro` thinking nội bộ dài).

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`aiDebateService.js`](file:///d:/LAW_WEB/backend/src/services/aiDebateService.js): Chuyển Trọng tài AI sang dùng model nhanh (`quality: 'basic'` — `gemini-2.5-flash`) và tinh gọn ngữ cảnh `contextText` xuống tối đa `4.500` ký tự để Trọng tài bắt đầu stream kết luận chỉ sau 1–2 giây.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check backend/src/services/aiDebateService.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 16.78s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 69 — 2027-01-01 22:01 (Cho phép tài khoản Super xem toàn bộ thông tin Profile của tất cả tài khoản)

### 1. Mục tiêu phiên
- Cho phép tài khoản `super` xem đầy đủ thông tin hồ sơ chi tiết (`avatar_url`, `phone`, `company`, `position`, `bio`, `created_at`, trạng thái...) của mọi tài khoản trong trang Quản lý tài khoản; tài khoản `admin` dưới cấp vẫn chỉ thấy thông tin cơ bản.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`adminService.js`](file:///d:/LAW_WEB/backend/src/services/adminService.js) & [`adminRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/adminRoutes.js): Cập nhật `listUsers(actorUser)` chỉ trả thêm `phone, company, position, bio, avatar_url` khi `actorUser.role === 'super'`.
- **Frontend:**
  - Sửa [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx): Với tài khoản `super`, hiển thị Avatar + thông tin tóm tắt công tác ở danh sách tài khoản và thêm nút **Xem Profile** mở Dialog hiển thị toàn bộ thông tin hồ sơ chi tiết.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `adminService.js` & `adminRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.40s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 70 — 2027-01-01 22:04 (Thêm thanh cuộn cho phần Tóm tắt & Đánh giá tổng quan ở trang Rà soát hợp đồng)

### 1. Mục tiêu phiên
- Giới hạn chiều cao và thêm thanh cuộn riêng cho khối **Tóm tắt & Đánh giá tổng quan** trên trang Rà soát hợp đồng để phần **Những điểm cần lưu ý trong hợp đồng** hiển thị ngay phía dưới mà không bị đẩy trôi quá xa.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx): Bọc `<MarkdownContent content={session.summary} />` trong khung `max-h-48 overflow-y-auto rounded-xl border p-3` có thanh cuộn riêng.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 16.71s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 71 — 2027-01-01 22:10 (Tối ưu hiệu năng cuộn mượt cho danh sách Những điểm cần lưu ý trong hợp đồng)

### 1. Mục tiêu phiên
- Khắc phục tình trạng lag/giật khi cuộn danh sách thẻ rủi ro (`FindingCard`) nhiều mục mà vẫn giữ nguyên toàn bộ nội dung và tính năng highlight.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`FindingCard.tsx`](file:///d:/LAW_WEB/frontend/src/components/FindingCard.tsx): Bọc `React.memo`, bỏ `onMouseEnter` ở vỏ thẻ ngoài (tránh re-render toàn bộ trình xem văn bản `PdfHighlightViewer` liên tục khi rê chuột cuộn), vẫn giữ click thẻ / nút `Tr.X` / đề xuất sửa để highlight chính xác.
  - Sửa [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx): Dùng `useCallback` cho `handleSaveProposal`, `handleLocateFinding`, `handleSelectSnippet` để không tạo lại hàm mỗi lần render.
  - Sửa [`index.css`](file:///d:/LAW_WEB/frontend/src/index.css): Thêm `.finding-card-opt` với `content-visibility: auto; contain-intrinsic-size: auto 76px;` để trình duyệt chỉ paint các thẻ nằm trong khung nhìn.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 12.98s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 72 — 2027-01-01 22:14 (Tối ưu tốc độ mở thẻ rủi ro & highlight tài liệu bên phải)

### 1. Mục tiêu phiên
- Khắc phục tình trạng chậm/khựng khi bấm mở một thẻ rủi ro để xem chi tiết và highlight bên tài liệu hợp đồng (đặc biệt với hợp đồng Word dài nhiều trang).

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`PdfHighlightViewer.tsx`](file:///d:/LAW_WEB/frontend/src/components/PdfHighlightViewer.tsx): Tách phần render HTML Word thành `RichDocPaper = memo(...)` và bọc `PdfHighlightViewer` bằng `React.memo` để không re-render lại toàn bộ DOM HTML khi đổi điểm highlight; chạy tìm kiếm & highlight bất đồng bộ qua `requestAnimationFrame` và dừng ngay sau khi khớp khối đầu tiên (`break`).
  - Sửa [`FindingCard.tsx`](file:///d:/LAW_WEB/frontend/src/components/FindingCard.tsx): Chỉ gọi `onLocate` khi **mở** thẻ (không chạy lại khi thu gọn thẻ) và bỏ `onMouseEnter` trên khối đề xuất sửa.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.75s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 73 — 2027-01-01 22:18 (Đổi nhãn hiển thị `Cảnh báo` / `Nguy hiểm` sang `Cần lưu ý` / `Rủi ro cao`)

### 1. Mục tiêu phiên
- Đổi nhãn hiển thị trên giao diện Rà soát hợp đồng cho chuyên nghiệp, chuẩn văn phong pháp lý hơn (`Cảnh báo` → `Cần lưu ý`, `Nguy hiểm` → `Rủi ro cao`) mà vẫn giữ nguyên giá trị lưu trữ trong DB để tương thích toàn bộ dữ liệu lịch sử.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`review.ts`](file:///d:/LAW_WEB/frontend/src/types/review.ts): Thêm mapping `RISK_LEVEL_LABELS` (`'Cảnh báo': 'Cần lưu ý'`, `'Nguy hiểm': 'Rủi ro cao'`).
  - Sửa [`FindingCard.tsx`](file:///d:/LAW_WEB/frontend/src/components/FindingCard.tsx) & [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx): Hiển thị nhãn từ `RISK_LEVEL_LABELS` ở badge thẻ rủi ro và badge đếm tổng số lượng.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.58s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 74 — 2027-01-01 22:24 (Thêm nút Ghim cuộc trò chuyện & phiên rà soát trong Lịch sử)

### 1. Mục tiêu phiên
- Cho phép ghim / bỏ ghim các cuộc trò chuyện trong Lịch sử Hỏi đáp Pháp lý và các phiên rà soát trong Lịch sử Rà soát Hợp đồng để luôn nổi lên đầu danh sách.

### 2. Chi tiết thay đổi theo từng file
- **Database:**
  - Tạo mới [`007_add_is_pinned_history.sql`](file:///d:/LAW_WEB/backend/migrations/007_add_is_pinned_history.sql): Thêm cột `is_pinned` vào `chat_conversations` và `review_sessions`; đã chạy `npm run db:migrate`.
- **Backend:**
  - Sửa [`aiChatService.js`](file:///d:/LAW_WEB/backend/src/services/aiChatService.js) & [`chatRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/chatRoutes.js): Thêm `toggleChatConversationPin`, `PATCH /api/chat/:id/pin`, sắp xếp `is_pinned DESC, updated_at DESC`.
  - Sửa [`reviewRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/reviewRoutes.js): Thêm `PATCH /api/review/:conversationId/pin`, sắp xếp `is_pinned DESC, created_at DESC`.
- **Frontend:**
  - Sửa [`review.ts`](file:///d:/LAW_WEB/frontend/src/types/review.ts), [`chatApi.ts`](file:///d:/LAW_WEB/frontend/src/api/chatApi.ts), [`reviewApi.ts`](file:///d:/LAW_WEB/frontend/src/api/reviewApi.ts): Bổ sung `is_pinned`, `toggleChatPinApi`, `toggleReviewPinApi`.
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx) & [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx): Thêm nút Ghim (`Pin`) trong Drawer Lịch sử và đưa mục đã ghim lên đầu danh sách.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm --prefix backend run db:migrate` → `[Migrate] Applied 007_add_is_pinned_history.sql`.
- `node --check` cho `aiChatService.js`, `chatRoutes.js`, `reviewRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.86s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 75 — 2027-01-01 22:37 (Menu dấu 3 chấm `...` với Ghim, Đổi tên, Xóa cho toàn bộ Lịch sử)

### 1. Mục tiêu phiên
- Gom các thao tác Lịch sử thành menu dấu 3 chấm (`...`) gồm **Ghim / Bỏ ghim**, **Đổi tên**, **Xóa** ở cả **Lịch sử Hỏi đáp Pháp lý** (`ChatPage`) và **Lịch sử Rà soát Hợp đồng** (`ReviewPage`), đồng thời bổ sung tính năng **Xóa** cho Lịch sử Hỏi đáp Pháp lý.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`aiChatService.js`](file:///d:/LAW_WEB/backend/src/services/aiChatService.js) & [`chatRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/chatRoutes.js): Thêm `renameChatConversation` (`PATCH /api/chat/:id/title`) và `deleteChatConversation` (`DELETE /api/chat/:id`).
  - Sửa [`reviewRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/reviewRoutes.js): Thêm `PATCH /api/review/:conversationId/title` đổi tên phiên rà soát.
- **Frontend:**
  - Sửa [`chatApi.ts`](file:///d:/LAW_WEB/frontend/src/api/chatApi.ts) & [`reviewApi.ts`](file:///d:/LAW_WEB/frontend/src/api/reviewApi.ts): Thêm `renameChatApi`, `deleteChatApi`, `renameReviewApi`.
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx) & [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx): Dùng `Dropdown` của `@mtdd/ui` với nút 3 chấm (`MoreVertical`) chứa **Ghim / Bỏ ghim**, **Đổi tên** (`Dialog`) và **Xóa** (`ConfirmDialog`).

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `aiChatService.js`, `chatRoutes.js`, `reviewRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 14.92s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 76 — 2027-01-01 22:40 (Thêm ô tìm kiếm trong Lịch sử Hỏi đáp Pháp lý)

### 1. Mục tiêu phiên
- Bổ sung thanh tìm kiếm theo tên cuộc trò chuyện trong Drawer **Lịch sử hỏi đáp pháp lý** (`ChatPage`).

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx): Thêm `SearchInput` và `historyQuery` lọc danh sách cuộc trò chuyện trong Drawer Lịch sử.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 15.38s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 77 — 2027-01-01 22:44 (Nhận diện câu chào hỏi ngắn trong Phòng tranh biện AI)

### 1. Mục tiêu phiên
- Tránh việc người dùng chỉ gõ lời chào xã giao ngắn (`Xin chào`, `Hello`, `Cảm ơn`...) khi bật **Phòng tranh biện AI** nhưng cả 3 vai AI vẫn chạy tranh luận pháp lý dài dòng tốn token.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`aiDebateService.js`](file:///d:/LAW_WEB/backend/src/services/aiDebateService.js): Thêm `isCasualGreeting(topic)` cho `mode === 'chat'` để trả lời chào lại ngắn gọn 1 lượt và mời người dùng nhập tình huống pháp lý cụ thể.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check backend/src/services/aiDebateService.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 16.77s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 78 — 2027-01-01 22:47 (Đảm bảo khung chat cuộn ngay xuống đáy khi mở cuộc trò chuyện từ Lịch sử)

### 1. Mục tiêu phiên
- Khắc phục tình trạng khi mở một cuộc trò chuyện từ Lịch sử Hỏi đáp, thanh cuộn không xuống tận đáy ngay sau khi đóng Drawer hoặc sau khi load xong dữ liệu.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx): Dùng `requestAnimationFrame` trong `useEffect` (theo dõi cả `conversationId`) và cuộn xuống `scrollHeight` ngay sau khi `handleLoadConversation` tải xong.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 16.17s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 79 — 2027-01-01 22:48 (Khắc phục thanh cuộn ngoài của trang Hỏi đáp Pháp lý khi có trích dẫn/RAG log)

### 1. Mục tiêu phiên
- Loại bỏ thanh cuộn dọc ngoài cùng của trình duyệt khi cuộc trò chuyện có hiển thị thêm **Căn cứ được trích dẫn** hoặc **Cách tìm căn cứ pháp lý** (`RagLogPanel`), giữ nguyên 1 thanh cuộn duy nhất bên trong khung hội thoại.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx): Chuyển container trang sang `h-[calc(100vh-112px)] min-h-[520px] flex flex-col gap-3` và khung chat sang `flex-1 min-h-0 overflow-y-auto` để tự co giãn vừa khít viewport dù có thêm badge trích dẫn ở dưới.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.08s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 80 — 2027-01-01 22:52 (Hiển thị trực tiếp toàn bộ danh sách cuộc trò chuyện bên cạnh khung Hỏi đáp Pháp lý)

### 1. Mục tiêu phiên
- Hiển thị luôn toàn bộ danh sách cuộc trò chuyện ngay trên giao diện **Hỏi đáp Pháp lý AI** thay vì ẩn trong ngăn kéo Lịch sử.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx): Chia bố cục 2 cột trên màn hình lớn (`290px` bên trái hiển thị toàn bộ danh sách cuộc trò chuyện kèm ô tìm kiếm, highlight mục đang chọn và menu 3 chấm Ghim/Đổi tên/Xóa; cột phải là thanh tùy chọn và khung hội thoại). Trên màn hình nhỏ vẫn giữ nút mở Drawer dùng chung danh sách.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.32s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 81 — 2027-01-01 22:55 (Chuyển icon ghim sang màu trung tính)

### 1. Mục tiêu phiên
- Bỏ màu vàng trên biểu tượng ghim (`Pin`) ở danh sách cuộc trò chuyện và phiên rà soát, đổi sang nét trung tính đồng bộ với giao diện.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx) & [`ReviewPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ReviewPage.tsx): Đổi `text-amber-500 fill-amber-500` sang `text-zinc-500 dark:text-zinc-400`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 19.35s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 82 — 2027-01-01 22:57 (Thu gọn khoảng cách trên dưới các mục cuộc trò chuyện ở ChatPage)

### 1. Mục tiêu phiên
- Giảm khoảng trống trên/dưới và khoảng cách giữa các mục trong danh sách cuộc trò chuyện bên trái trang Hỏi đáp Pháp lý cho gọn mắt hơn.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx): Đổi `space-y-1.5` sang `space-y-1`, đổi `p-2.5` sang `px-2.5 py-1.5` và thu nhỏ nút 3 chấm về `!h-6 !w-6 !min-h-0 !p-0`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.80s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 83 — 2027-01-01 23:00 (Thu gọn tối đa danh sách cuộc trò chuyện & ô tìm kiếm trên ChatPage)

### 1. Mục tiêu phiên
- Làm gọn thanh tìm kiếm và chuyển các mục cuộc trò chuyện sang dạng danh sách phẳng gọn gàng (bỏ viền card từng dòng) để hiển thị được nhiều cuộc trò chuyện hơn.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx): Thu nhỏ chiều cao `SearchInput` (`!h-8 !py-1 !text-xs`), bỏ viền card trên từng dòng cuộc trò chuyện, đổi sang `rounded-md px-2 py-1` và `space-y-0.5`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 11.91s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 84 — 2027-01-01 23:05 (Căn thẳng hàng nút Dừng & tự động lưu cuộc trò chuyện Phòng tranh biện AI)

### 1. Mục tiêu phiên
- Căn thẳng hàng nút **Dừng** ngang với ô nhập liệu `ChatComposer`.
- Tự động lưu toàn bộ cuộc trò chuyện ở chế độ **Phòng tranh biện AI** vào `chat_conversations` / `chat_messages` để hiển thị ngay trong danh sách cuộc trò chuyện và xem lại được sau khi refresh.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`aiDebateService.js`](file:///d:/LAW_WEB/backend/src/services/aiDebateService.js) & [`chatRoutes.js`](file:///d:/LAW_WEB/backend/src/routes/chatRoutes.js): Tạo/gắn `conversationId` vào `chat_conversations`, lưu tin nhắn `user` và các lượt trả lời của các phe vào `chat_messages`, phát sự kiện `debate_conversation` và trả `conversation_id` trong `debate_done`.
- **Frontend:**
  - Sửa [`debateApi.ts`](file:///d:/LAW_WEB/frontend/src/api/debateApi.ts): Hỗ trợ `conversation_id`, `anonymous_id` và callback `onConversation`.
  - Sửa [`ChatPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/ChatPage.tsx): Đổi `items-end` sang `items-center` + `h-10 shrink-0` cho nút `Dừng`; gọi `refreshHistory(anonId)` sau khi Phòng tranh biện hoàn thành.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check` cho `aiDebateService.js` & `chatRoutes.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 15.61s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 85 — 2027-01-01 23:08 (Nâng cấp bộ lọc ý định & kiểm thử thực tế Phòng tranh biện AI)

### 1. Mục tiêu phiên
- Khắc phục tình trạng Phòng tranh biện AI tự bịa tình huống tranh luận khi người dùng mới chào hỏi hoặc nói câu chung chung chưa có nội dung pháp lý.

### 2. Chi tiết thay đổi theo từng file
- **Backend:**
  - Sửa [`aiDebateService.js`](file:///d:/LAW_WEB/backend/src/services/aiDebateService.js): Thay `isCasualGreeting` bằng `needsClarificationInsteadOfDebate(text)` kiểm tra chào hỏi/câu ngắn mơ hồ không chứa tín hiệu pháp lý để trả lời ngắn gọn, mời người dùng nêu tình huống cụ thể thay vì tự bịa tranh biện; bổ sung chỉ dẫn cấm bịa tình huống vào `prompt1`.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `node --check backend/src/services/aiDebateService.js` → pass.
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 13.93s`).
- Test thực tế `POST /api/chat/debate`:
  - `"Chào bạn nhé, mình chuẩn bị hỏi"` → `rounds: 1` (`judge`), chào lại tự nhiên, không bịa tranh biện.
  - `"Hợp đồng dịch vụ phạt chậm tiến độ 0,5%/ngày không giới hạn mức tối đa có hợp pháp không?"` → `rounds: 3` (`proponent`, `opponent`, `judge`), tranh luận sắc bén và lưu `conversation_id`.
- Đã push lên `origin/main`.


---

## Phiên 86 — 2027-01-02 15:29 (Kéo giãn khung Danh sách văn bản lấp đầy khoảng trắng bên dưới ở Admin Dashboard)

### 1. Mục tiêu phiên
- Loại bỏ khoảng trắng trống phía dưới phần phân trang trong thẻ **Danh sách văn bản** ở tab Kho Luật (`AdminDashboardPage`) để lấp đầy toàn bộ chiều cao cột.

### 2. Chi tiết thay đổi theo từng file
- **Frontend:**
  - Sửa [`AdminDashboardPage.tsx`](file:///d:/LAW_WEB/frontend/src/pages/AdminDashboardPage.tsx): Đặt `flex flex-col h-full` cho Card, `flex-1 flex flex-col gap-3 min-h-0` cho `CardContent` và `flex-1 min-h-[520px] max-h-[820px] overflow-y-auto` cho danh sách văn bản để phân trang neo sát đáy Card.

### 3. Kết quả kiểm thử / Lệnh đã chạy
- `npm run build` (`tsc --noEmit && vite build`) → pass sạch lỗi (`✓ built in 19.18s`).
- Khởi động lại server `npm start` tại `http://localhost:4000`, kiểm tra `/api/health` và push lên `origin/main`.


---

## Phiên 87 — 2027-01-02 15:32
- **Mục tiêu / Phạm vi:** Chuyển danh sách quản lý tài khoản trong Admin Dashboard từ dạng thẻ có viền đen sang dạng bảng chuẩn `@mtdd/ui` (`Table`).
- **Chi tiết thay đổi:**
  - `frontend/src/pages/AdminDashboardPage.tsx`:
    - Import thêm `Table`, `TableHead`, `TableBody`, `TableRow`, `TableTh`, `TableTd`, `TableEmpty` từ `@mtdd/ui`.
    - Thay thế danh sách thẻ `rounded-lg border p-3` ở tab `users` bằng bảng `<Table>` gồm 4 cột (`Tài khoản`, `Vai trò`, `Trạng thái`, `Thao tác`), hiển thị Avatar, tên, email, thông tin phụ (với Super), badge vai trò/trạng thái và các nút thao tác (`Xem Profile`, `Select` đổi quyền, nút `Khóa`/`Mở khóa`), loại bỏ hoàn toàn viền đen.
- **Kết quả kiểm thử:**
  - `npm run build` (`tsc --noEmit && vite build`): Thành công (`✓ built in 14.33s`).
  - Khởi động lại server tại `http://localhost:4000` và kiểm tra `/api/health`.
- **Tồn đọng / Bước tiếp theo:** Không có.


---

## Phiên 88 — 2027-01-02 15:49
- **Mục tiêu / Phạm vi:** Thêm tính năng cho phép Admin/Super đặt lại mật khẩu (reset password) cho tài khoản người dùng trong mục Quản lý tài khoản.
- **Chi tiết thay đổi:**
  - `backend/src/services/adminService.js`: Thêm hàm `resetUserPasswordByAdmin(targetUserId, newPassword, actorUser)` kiểm tra tồn tại user, chặn Admin thường đặt lại mật khẩu tài khoản `super`, băm mật khẩu mới bằng `bcryptjs` và cập nhật `password_hash`.
  - `backend/src/routes/adminRoutes.js`: Thêm `userResetPasswordSchema` (zod, `new_password` 6-100 ký tự) và route `POST /api/admin/users/:id/reset-password`.
  - `frontend/src/api/adminApi.ts`: Thêm `resetAdminUserPasswordApi(id, newPassword)`.
  - `frontend/src/pages/AdminDashboardPage.tsx`: Thêm nút `Đặt lại MK` ở cột Thao tác trong bảng tài khoản và hộp thoại `Dialog` nhập mật khẩu mới để xác nhận đặt lại.
- **Kết quả kiểm thử:**
  - `node --check` (`adminService.js`, `adminRoutes.js`): Hợp lệ.
  - `npm run build` (`tsc --noEmit && vite build`): Thành công (`✓ built in 16.28s`).
  - Khởi động lại server tại `http://localhost:4000` và kiểm tra `/api/health`.
- **Tồn đọng / Bước tiếp theo:** Không có.


---

## Phiên 89 — 2027-01-02 15:59
- **Mục tiêu / Phạm vi:** Đưa nút `Admin Dashboard` và `Đăng xuất` vào menu `Dropdown` khi click vào Avatar / Tên người dùng ở góc trên bên phải (`MainLayout.tsx`).
- **Chi tiết thay đổi:**
  - `frontend/src/components/MainLayout.tsx`:
    - Import `Dropdown`, `type DropdownItem` từ `@mtdd/ui` và các icon `ChevronDown`, `LogOut`, `User` từ `lucide-react`.
    - Bỏ nút `Admin Dashboard` khỏi `sidebarFooter` và bỏ nút `Đăng xuất` đứng riêng ở `topbarRight`.
    - Bọc Avatar + Tên người dùng ở `topbarRight` bằng `<Dropdown align="right">` gồm các mục: `Hồ sơ & Cài đặt`, `Admin Dashboard` (hiển thị với tài khoản Admin/Super khi ở trang chính), và `Đăng xuất` (`danger: true`).
- **Kết quả kiểm thử:**
  - `npm run build` (`tsc --noEmit && vite build`): Thành công (`✓ built in 14.34s`).
  - Khởi động lại server tại `http://localhost:4000` và kiểm tra `/api/health`.
- **Tồn đọng / Bước tiếp theo:** Không có.


---

## Phiên 90 — 2027-01-02 16:02
- **Mục tiêu / Phạm vi:** Đổi nhãn hiển thị `Admin Dashboard` thành `Trang quản lí`.
- **Chi tiết thay đổi:**
  - `frontend/src/components/MainLayout.tsx`: Đổi `label: 'Admin Dashboard'` thành `label: 'Trang quản lí'` ở cả `navItems` (subdomain admin) và menu `Dropdown` người dùng ở góc trên bên phải.
  - `frontend/src/pages/AdminDashboardPage.tsx`: Đổi `PageHeader` `title="Admin Dashboard"` thành `title="Trang quản lí"`.
- **Kết quả kiểm thử:**
  - `npm run build` (`tsc --noEmit && vite build`): Thành công (`✓ built in 16.91s`).
  - Khởi động lại server tại `http://localhost:4000` và kiểm tra `/api/health`.
- **Tồn đọng / Bước tiếp theo:** Không có.
