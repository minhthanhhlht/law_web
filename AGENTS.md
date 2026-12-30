# Project Rules — LAW_WEB (AI Contract Review)

Tài liệu này quy định các nguyên tắc bắt buộc khi phát triển dự án tại `d:\LAW_WEB`.

---

## 1. Ghi nhật ký chi tiết sau mỗi phiên (`SESSION_HISTORY.md`) [BẮT BUỘC]
- Sau mỗi phiên làm việc có thêm, sửa, hoặc xóa file, **bắt buộc** phải ghi bổ sung một mục mới vào `SESSION_HISTORY.md` trước khi kết thúc phản hồi.
- Mỗi entry trong `SESSION_HISTORY.md` phải ghi rõ:
  - **Mã phiên & Thời gian** (VD: `Phiên 02 — YYYY-MM-DD HH:mm`).
  - **Mục tiêu / Phạm vi phiên.**
  - **Chi tiết thay đổi theo từng file** (Tạo mới / Sửa / Xóa, nêu rõ module, hàm, endpoint hoặc component đã chạm tới).
  - **Kết quả kiểm thử / Lệnh đã chạy** (`npm run build`, `tsc --noEmit`, migration, curl/test...) — chỉ ghi kết quả thực tế đã chạy.
  - **Tồn đọng / Bước tiếp theo.**

## 2. Bám sát Kiến trúc & Kế hoạch (`CONTRACT_REVIEW_PLAN.md`)
- Mọi thiết kế DB, API contract, phân quyền (`admin` / `user`), và luồng SSE phải tuân thủ `CONTRACT_REVIEW_PLAN.md`.
- Nếu phát sinh thay đổi kiến trúc hoặc schema trong quá trình code, phải cập nhật đồng bộ lại `CONTRACT_REVIEW_PLAN.md` ngay trong phiên đó.

## 3. Chuẩn Giao diện `@mtdd/ui` (`USAGE_UI.md`)
- Frontend (React 19 + TypeScript strict + Tailwind CSS v4) ưu tiên dùng các component và theme preset (`clean-saas`, `mtddkit-blue`) của `@mtdd/ui` theo đúng hướng dẫn trong `USAGE_UI.md`.
- Không tự code lại các component đã có sẵn trong `@mtdd/ui` (như `AppShell`, `Button`, `Dialog`, `Drawer`, `Table`, `Pagination`, `FileUpload`, `Select`, `ToastProvider`, `ChatMessage`, `ChatComposer`, `SystemBanner`, `ConfirmDialog`).

## 4. Bảo mật, Phân quyền & Bí mật hệ thống
- **Không hardcode secrets/API keys** trong source code; mọi cấu hình nhạy cảm đọc từ `.env` hoặc lưu DB ở dạng mã hóa `AES-256-GCM` (`ai_provider_configs`).
- **Phân quyền & Chống IDOR:**
  - Mọi route `/api/admin/*` bắt buộc đi qua `requireAuth` + `requireAdmin`.
  - Mọi route `/api/review/*` đọc/sửa/xuất file/stream PDF bắt buộc kiểm tra `user_id === req.user.id` (trừ `/api/review/shared/:shareId` công khai).
- Validate toàn bộ input đầu vào ở Backend bằng `zod` và giới hạn upload tối đa 100 MB (`.doc`, `.docx`, `.pdf`).

## 5. Chất lượng Code & Kiểm chứng trước khi hoàn thành
- Backend dùng **Node.js ESM**, tách rõ `routes/` → `services/` → `config/db.js`; không nhồi logic nghiệp vụ vào route handler.
- Frontend dùng **TypeScript strict**, không dùng `any` bừa bãi; tách API client (`src/api/`), types (`src/types/`), components (`src/components/`), pages (`src/pages/`).
- Chỉ được báo hoàn thành sau khi đã chạy kiểm tra thực tế (`tsc --noEmit`, `vite build`, hoặc test endpoint/syntax) sau lần chỉnh sửa cuối cùng và không còn lỗi.
- **Tự động Build & Restart Server:** Sau mỗi phiên có chỉnh sửa source code (`frontend/` hoặc `backend/`), **bắt buộc** tự động chạy `npm run build`, khởi động lại server duy nhất (`npm start` tại `http://localhost:4000`), và kiểm tra `/api/health` hoạt động trước khi kết thúc phản hồi.
- **Tự động Commit & Push Git (`origin`):** Sau bất kỳ chỉnh sửa nào (và sau khi đã ghi `SESSION_HISTORY.md`), **bắt buộc** chạy `git add -A`, `git commit -m "..."` và `git push origin main` lên `https://github.com/minhthanhhlht/law_web.git` (đảm bảo `.env`, `node_modules`, `dist`, `backend/storage` luôn được ignore trong `.gitignore`).

## 6. Quy ước Ngôn ngữ & Tài liệu
- Giao tiếp, giải thích và ghi `SESSION_HISTORY.md` bằng **tiếng Việt**.
- Tên file, hàm, biến, API route, và comment kỹ thuật dùng **tiếng Anh** (hoặc giữ nguyên các key JSON nghiệp vụ đã chốt trong `CONTRACT_REVIEW_PLAN.md` như `tieu_de`, `muc_do`, `de_xuat_sua`, `van_ban_goc`, `van_ban_moi`).
