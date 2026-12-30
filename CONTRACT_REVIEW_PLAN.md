# PLAN: Xây dựng Web Hỏi Đáp Pháp Lý & Review Hợp Đồng bằng AI (Fullstack)

> **Mục tiêu:** Xây dựng nền tảng trợ lý pháp lý AI gồm 3 phân hệ cốt lõi giống `emlaw.vn`:
> 1. **Hỏi đáp pháp lý AI (`/`):** Chat tư vấn luật có RAG tra cứu văn bản theo thời gian thực (`progress` / `ragLog`), chọn chế độ trả lời (`fast` / `auto` / `detailed`), chọn luật áp dụng (`focus_laws`) và gắn link điều luật tự động.
> 2. **Review Hợp Đồng (`/phan-tich-hop-dong`):** Chia đôi màn hình (Danh sách rủi ro + Chat AI bên trái, PDF Viewer highlight trực tiếp điều khoản bên phải), sửa đề xuất inline và xuất file Word (`.docx`) đã rà soát.
> 3. **Tra cứu văn bản pháp luật (`/tra-cuu-van-ban`):** Tìm kiếm, lọc văn bản mới/sắp có hiệu lực, xem toàn văn, văn bản hợp nhất, lược đồ quan hệ sửa đổi/thay thế/hướng dẫn và biểu mẫu đi kèm từ kho PostgreSQL.
>
> **Vị trí lưu file:** `D:\LAW_WEB\CONTRACT_REVIEW_PLAN.md`

---

## 1. Kiến trúc tổng thể & Tech Stack

```mermaid
flowchart LR
    FE["Frontend (React 19 + Vite + TS + Tailwind v4)"] -->|"Multipart Upload / SSE / REST"| API["Backend API (Node.js ESM + Express 5)"]
    API -->|"Convert .docx -> .pdf"| LO["LibreOffice Headless / Doc Parser"]
    API -->|"Trích text theo trang + Export .docx"| DOC["pdf-parse / pdfjs + docx (Track Changes)"]
    API -->|"Prompt + RAG + Structured Output"| AI["LLM API (Gemini / OpenAI)"]
    API -->|"Tra cứu điều luật & hiệu lực"| DB["PostgreSQL (+ pgvector / Full-text)"]
    API -->|"Lưu file gốc & PDF"| S3["Local Storage / MinIO / S3"]
```

### Tech Stack đề xuất (đồng bộ với hệ sinh thái MTDD)
- **Frontend:** React 19, TypeScript (strict), Vite, Tailwind CSS v4, `@mtdd/ui` (cài từ `github:minhthanhhlht/mtdd-ui#v1.0.0`), `pdfjs-dist` (render & highlight PDF), `fetch` ReadableStream cho SSE POST.
- **Backend:** Node.js ESM + Express 5, `multer` (upload tối đa 100 MB), `pg` (PostgreSQL, cô lập schema `law_web`), `bcryptjs` + `jsonwebtoken` (Auth & RBAC `super > admin > user`), `zod`, `docx`, `pdfjs-dist` + `mammoth`, LibreOffice CLI (tùy chọn qua `LIBREOFFICE_PATH`).
- **AI Engine (Multi-Provider):** Hỗ trợ **Gemini**, **Claude (Anthropic)** và **OpenAI** qua `aiProviderService.js`, cấu hình động tại **Admin Dashboard** trên subdomain `admin.*`.
- **Database:** PostgreSQL (`tsvector` Full-text search mặc định, tùy chọn `pgvector`).

---

## 2. Cấu trúc thư mục dự án đề xuất

```text
contract-review-app/
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   ├── client.ts              # Fetch/Axios wrapper (Bearer token, credentials, 401 refresh)
│   │   │   ├── chatApi.ts             # streamLegalChat, stopStream, getAnonymousId, resolveCitations
│   │   │   ├── lawApi.ts              # searchLaws, getLawFilters, getLawRelations, getLawHtml, getConsolidated
│   │   │   └── reviewApi.ts           # processDocument, streamReview, streamChat, patchFinding, exportDocx
│   │   ├── components/
│   │   │   ├── DropzoneUpload.tsx     # Kéo thả .doc/.docx/.pdf (<= 50MB)
│   │   │   ├── PreAnalysisModal.tsx   # Hướng phân tích, Chọn luật (focus_laws), Chế độ (basic/advanced)
│   │   │   ├── FocusLawModal.tsx      # Tìm kiếm & chọn luật áp dụng (dùng chung cho Chat & Review)
│   │   │   ├── LawDetailDialog.tsx    # Popup xem toàn văn điều luật khi click vào trích dẫn
│   │   │   ├── PdfHighlightViewer.tsx # Render PDF, zoom 50%-200%, highlight theo location[{text, page}]
│   │   │   ├── FindingCard.tsx        # Thẻ rủi ro (An toàn/Cảnh báo/Nguy hiểm), diff đỏ/xanh, sửa/xóa inline
│   │   │   ├── ExpiredLawBanner.tsx   # Cảnh báo văn bản pháp luật hết hiệu lực
│   │   │   ├── RagLogPanel.tsx        # Hiển thị các bước AI tra cứu căn cứ
│   │   │   └── ReviewChatPanel.tsx    # Chat hỏi đáp tiếp trên hợp đồng (SSE)
│   │   ├── pages/
│   │   │   ├── ChatPage.tsx           # Trang Hỏi đáp pháp lý AI (/)
│   │   │   ├── ReviewPage.tsx         # Split-screen (2/5 trái, 3/5 phải) + Lịch sử + Chia sẻ
│   │   │   ├── SharedReviewPage.tsx   # Xem bản chia sẻ chỉ đọc (/shared/:shareId)
│   │   │   ├── LawSearchPage.tsx      # Trang Tra cứu văn bản pháp luật mới (/tra-cuu-van-ban)
│   │   │   └── LawDetailPage.tsx      # Trang chi tiết văn bản (Toàn văn, Hợp nhất, Lược đồ, Biểu mẫu)
│   │   ├── types/
│   │   │   └── review.ts              # ReviewSession, FindingItem, ProposedEdit, ExpiredLawNotice
│   │   └── utils/
│   │       └── vn-text-match.ts       # Khớp chuỗi không phân biệt dấu tiếng Việt để highlight PDF
│   └── package.json
└── backend/
    ├── src/
    │   ├── config/
    │   │   ├── env.js
    │   │   └── db.js                  # PostgreSQL pool
    │   ├── middlewares/
    │   │   ├── auth.js                # JWT Bearer + anonymous_id fallback
    │   │   └── upload.js              # Multer filter (.doc, .docx, .pdf <= 50MB)
    │   ├── services/
    │   │   ├── documentService.js     # LibreOffice convert -> PDF, trích text từng trang
    │   │   ├── lawRagService.js       # Tìm điều luật liên quan & kiểm tra văn bản hết hiệu lực
    │   │   ├── aiChatService.js       # AI Hỏi đáp pháp lý + Tool Calling + SSE (progress/content)
    │   │   ├── aiReviewService.js     # Điều phối LLM + Tool Calling + phát SSE events cho Review
    │   │   └── docxExportService.js   # Sinh file .docx có chèn nhận xét & đề xuất sửa (redline)
    │   ├── routes/
    │   │   ├── chatRoutes.js          # /api/chat/stream, /api/chat/stop, /api/users/anonymous-id
    │   │   ├── reviewRoutes.js        # Toàn bộ /api/review/*
    │   │   └── lawRoutes.js           # /api/law/search, /api/law/citations, /api/law-tracking/*
    │   └── server.js
    ├── migrations/
    │   └── 001_init_review_schema.sql
    └── package.json
```

---

## 3. Thiết kế Database (PostgreSQL)

1. **`users`**: `id (uuid PK)`, `email (text unique)`, `password_hash (text)`, `name (text)`, `role (varchar: 'super' | 'admin' | 'user')`, `is_active (bool)`, `is_premium (bool)`, `balance_xu (numeric)`, `created_at`.
2. **`ai_provider_configs`**: `id (uuid PK)`, `provider ('gemini' | 'claude' | 'openai')`, `is_default (bool)`, `is_enabled (bool)`, `model_basic`, `model_advanced`, `api_key_encrypted` *(AES-256-GCM)*, `temperature`, `max_tokens`.
3. **`review_sessions`**:
   - `id (uuid PK)`, `user_id (uuid FK -> users)`, `anonymous_id (uuid)`, `title (text)`
   - `original_filename`, `original_file_path`, `pdf_file_path`
   - `extracted_text (text)`, `pages_json (jsonb)` *(lưu text theo từng trang `{ page, text }` để map vị trí)*
   - `expired_laws (jsonb)` *(danh sách văn bản hết hiệu lực phát hiện được)*
   - `summary (text)`, `quality (varchar: basic | advanced)`, `focus_laws (jsonb)`, `share_id (uuid unique)`
   - `created_at`, `updated_at`.
3. **`review_findings`**:
   - `id (uuid PK)`, `session_id (uuid FK -> review_sessions)`, `item_index (int)`
   - `tieu_de (text)`, `muc_do (varchar: 'An toàn' | 'Cảnh báo' | 'Nguy hiểm')`, `bo_phan (text)`
   - `noi_dung_phan_tich (text)`
   - `location (jsonb)` *(`[{ text, page }]`)*
   - `de_xuat_sua (jsonb)` *(`[{ van_ban_goc, van_ban_moi, ly_do }]` — cập nhật khi user sửa/xóa)*
4. **`review_messages`**:
   - `id (uuid PK)`, `session_id (uuid FK -> review_sessions)`, `role ('user' | 'assistant')`, `content (text)`, `rag_log (jsonb)`, `created_at`.
5. **`chat_conversations` & `chat_messages`** *(Cho phân hệ Hỏi đáp pháp lý `/`)*:
   - `chat_conversations`: `id (uuid PK)`, `user_id (uuid FK -> users)`, `anonymous_id (uuid)`, `title (text)`, `answer_model_type (int)`, `created_at`.
   - `chat_messages`: `id (uuid PK)`, `conversation_id (uuid FK -> chat_conversations)`, `role ('user' | 'assistant')`, `content (text)`, `reasoning (text)`, `rag_log (jsonb)`, `law_search_ids (jsonb)`, `file_message_id_list (jsonb)`, `created_at`.
6. **`law_documents`** (Metadata văn bản pháp luật):
   - `id (uuid PK)`, `ref (text unique)`, `number (text)`, `title (text)`, `type (text)`, `agency (text)`, `signer (text)`
   - `eff_status (int: 1=còn hiệu lực, 0=hết hiệu lực, 2=sắp có hiệu lực)`, `effective_from (date)`, `issued_on (date)`
   - `html_content (text)`, `consolidated_html (text)` *(văn bản hợp nhất)*, `has_lines (bool)`.

### 3.2. Thiết kế Kho Dữ Liệu Pháp Luật & RAG (mô hình Knowledge Graph như `emlaw.vn`)

Để AI có thể tra cứu chính xác tới từng **Điều / Khoản**, phát hiện **văn bản hết hiệu lực** và hiển thị **quan hệ sửa đổi / hướng dẫn**, cần tổ chức thêm 3 bảng sau trong PostgreSQL:

1. **`law_units`** *(Bóc tách từng Điều/Khoản/Mục để RAG & đối chiếu từng dòng)*:
   - `id (uuid PK)`, `document_id (uuid FK -> law_documents)`
   - `unit_index (int)`, `article_no (text)` *(VD: `"8"`, `"301"`)*, `clause_no (text)`, `heading (text)`
   - `content_text (text)`, `marks (jsonb)` *(đánh dấu đoạn bị sửa/bãi bỏ inline)*
   - `search_tsv (tsvector)` *(Full-text search tiếng Việt)*, `embedding (vector(768) | vector(1536))` *(768 cho Gemini `text-embedding-004` hoặc 1536 cho OpenAI; khuyến nghị dùng `halfvec` để giảm 50% RAM/Disk)*.
2. **`law_relations`** *(Đồ thị quan hệ hiệu lực giữa các văn bản)*:
   - `id (uuid PK)`, `source_doc_id (uuid FK -> law_documents)`, `target_doc_id (uuid FK -> law_documents)`
   - `kind (varchar: 'replaces' | 'amends' | 'guides')`
   - `whole (bool)` *(thay thế toàn bộ hay một phần)*, `places (jsonb)` *(vị trí điều/khoản bị tác động)*, `effective_from (date)`.
3. **`law_forms`** *(Biểu mẫu/phụ lục đi kèm văn bản)*:
   - `id (uuid PK)`, `document_id (uuid FK -> law_documents)`, `form_key (text)`, `code (text)`, `title (text)`, `file_url (text)`.

#### Quy trình ETL & Nạp dữ liệu vào Kho Luật (3 cấp độ dùng chung hàm `ingestLawDocument()`)
1. **Cách 1 — CLI Import từ thư mục (Giai đoạn MVP):** Tải các bộ luật cốt lõi (`.docx`/`.pdf`/`.html`) vào `backend/data/laws/` và chạy `npm run law:import -- ./data/laws/`.
2. **Cách 2 — Trang Admin Upload (`/admin/laws`):** Giao diện quản trị kéo thả file luật mới, nhập số hiệu, ngày hiệu lực, văn bản bị thay thế để nạp trực tiếp trên web.
3. **Cách 3 — Worker / Cronjob tự động (Mở rộng):** Chạy lịch định kỳ quét văn bản mới/sửa đổi từ `vbpl.vn`, `vanban.chinhphu.vn`, `congbao.chinhphu.vn`.

**Các bước xử lý bên trong `ingestLawDocument()`:**
1. **Chuẩn hóa & Tách cấu trúc (Parse):** Làm sạch HTML lưu vào `law_documents.html_content`; dùng parser tách theo cấu trúc `Chương → Mục → Điều → Khoản` vào `law_units`.
2. **Xây đồ thị quan hệ (Graph Linking):** Trích xuất các quan hệ *"thay thế"*, *"sửa đổi, bổ sung"*, *"hướng dẫn thi hành"* để ghi vào `law_relations` và cập nhật `eff_status` cho văn bản cũ.
3. **Đánh chỉ mục Hybrid RAG:** Sinh `search_tsv` (BM25/Full-text) + `embedding` (`pgvector`) cho từng `law_units` để `lawRagService.js` kết hợp tìm chính xác theo số hiệu/điều luật và tìm ngữ nghĩa.

---

## 4. Thiết kế chi tiết Backend & API Contracts

### 4.1. `POST /api/review/process` — Tải lên & Tiền xử lý tài liệu
- **Input (`multipart/form-data`):** `file` (`.doc`, `.docx`, `.pdf`, `<= 100MB`), `quality`, `keep_original`.
- **Xử lý:**
  1. Lưu file gốc vào storage.
  2. Nếu là `.doc`/`.docx`: gọi LibreOffice headless (`soffice --headless -env:UserInstallation=file:///tmp/lo_<uuid> --convert-to pdf`) tạo bản PDF hiển thị (`pdf_file_path`) — cần cô lập profile hoặc chạy qua queue để tránh xung đột khi nhiều request đồng thời.
  3. Trích xuất text theo từng trang (`[{ page: 1, text: "..." }, ...]`) lưu vào `pages_json`. Nếu mật độ chữ quá thấp (`< 50` ký tự/trang — PDF scan), tự động fallback sang **OCR** (Gemini Multimodal / Tesseract).
  4. Quét nhanh số hiệu văn bản (regex số hiệu VBQPPL VN như `\d+/\d{4}/[A-Z0-9-]+`) đối chiếu bảng `law_documents` để tạo danh sách `het_hieu_luc`.
- **Output (`200 JSON`):** `{ id, conversation_id, title, contract, display_contract_url, can_export_docx, het_hieu_luc }`.

### 4.2. `POST /api/review/generate` — AI Rà soát rủi ro (SSE Stream)
- **Input (`application/json`):** `{ conversation_id, prompt, contract, quality, focus_laws }`.
- **Xử lý SSE (`Content-Type: text/event-stream`):**
  1. Gửi `event: reviewed_contract` chứa `{ id, conversation_id, title }`.
  2. Gọi LLM (kèm tool `search_law_by_number` / `search_law_semantic` để tra bảng `law_documents`):
     - Mỗi lần gọi tool, phát `event: ragLog` (`{ steps, meta }`) và `event: reasoning` để UI hiển thị tiến trình *"Cách tìm căn cứ"*.
  3. Yêu cầu LLM xuất kết quả theo cấu trúc:
     - **Phần 1 — Tóm tắt tổng quan:** stream từng chunk qua `event: streamingReviewSummary`.
     - **Phần 2 — Từng thẻ rủi ro:** mỗi khi hoàn thành 1 object finding, lưu DB và phát `event: streamingReviewFinding` (`{ item_index, item }`).
  4. Kết thúc stream bằng `event: finalResponse` chứa `{ summary, finding_list }`.

### 4.3. `POST /api/review/stream` — Chat hỏi đáp tiếp trên hợp đồng (SSE)
- **Input (`multipart/form-data`):** `conversation_id`, `prompt`, `quality`, `files` (tùy chọn).
- **Xử lý:** Đưa ngữ cảnh hợp đồng + lịch sử `review_messages` + `review_findings` vào LLM, stream các event `tokenCount`, `ragLog`, `reasoning`, `content` (text delta), `finalResponse`.

### 4.4. Chỉnh sửa đề xuất, Xuất Word, Lịch sử & Chia sẻ
- `PATCH /api/review/findings/:conversationId` — Nhận `{ item_index, de_xuat_sua }`, cập nhật JSONB trong `review_findings`.
- `GET /api/review/export-docx/:conversationId` — Dùng thư viện `docx` đọc `review_sessions` + `review_findings`, tạo file `.docx` gồm:
  - Bảng tổng hợp rủi ro (Mức độ, Điều khoản, Phân tích, Căn cứ pháp lý).
  - Nội dung hợp đồng kèm đoạn đánh dấu sửa đổi (chữ đỏ gạch ngang cho `van_ban_goc`, chữ xanh cho `van_ban_moi`, kèm chú thích `ly_do`).
  - Trả về `application/vnd.openxmlformats-officedocument.wordprocessingml.document`.
- `GET /api/review/history?skip=0&limit=20` — Danh sách phiên đã rà soát.
- `GET /api/review/:conversationId` — Tải lại phiên cũ (`findings`, `messages`, `display_contract_url`, `het_hieu_luc`).
- `POST /api/review/share/:conversationId` & `GET /api/review/shared/:shareId` — Tạo và xem link chia sẻ chỉ đọc.
- `POST /api/chat/stop` — Hủy request LLM đang chạy theo `stream_id` (`AbortController`).

### 4.5. Nhóm API Hỏi đáp pháp lý tổng quát (`/api/chat/*` & `/api/law/citations`)
- **`GET /api/users/anonymous-id`:** Cấp UUID phiên khách vãng lai (cho phép hỏi thử miễn phí trước khi đăng nhập).
- **`POST /api/chat/stream` (`multipart/form-data`):**
  - **Input:** `prompt`, `stream_id`, `answer_mode` (`"fast"` | `"auto"` | `"detailed"`), `quality` (`"basic"` | `"advanced"`), `anonymous_id`, `conversation_id`, `focus_laws`, `web_search`, `deep`, `recent_law`, `files`.
  - **SSE Stream trả về (`text/event-stream`):**
    1. `event: conversation` (`{ id, answer_model_type, request_model_type }`)
    2. `event: user_message_id`, `event: assistant_message_id`, `event: message`
    3. `event: tokenCount` (`{ tokens }`)
    4. `event: progress` — hiển thị từng bước AI gọi tool tìm luật (`{ kind: "call" | "result", id, label, query, count, unit }`)
    5. `event: reasoning` & `event: ragLog` (`{ steps, meta }`)
    6. `event: content` — stream từng token Markdown (`{ content }`)
    7. `event: title` & `event: finalResponse`
- **`POST /api/law/citations` (`application/json`):** Nhận `{ texts: string[] }` (tối đa 50 chuỗi/lần), đối chiếu bảng `law_documents`/`law_units` để trả về metadata điều luật (`doc.id`, `ref`, `number`, `title`, `articles`, `clause`, `eff_status`) gắn link bấm xem trực tiếp.

### 4.6. Nhóm API Tra cứu văn bản pháp luật (`/api/law-tracking/*`)
Lấy dữ liệu trực tiếp từ 4 bảng `law_documents`, `law_units`, `law_relations`, `law_forms` trong PostgreSQL:
- **`GET /api/law-tracking/`:** Danh sách, tìm kiếm & sắp xếp văn bản.
  - Query: `q`, `suggest=true` (autocomplete), `sort` (`newest` | `most_amenders` | `effective`), `order` (`desc` | `asc`), `type`, `status` (`affecting`), `upcoming=true`, `page`, `page_size`.
- **`GET /api/law-tracking/filters/`:** Trả về số lượng thống kê theo loại văn bản (`types`), năm ban hành (`years`) và tổng số (`total`).
- **`GET /api/law-tracking/:idOrSlug/relations/`:** Trả về metadata văn bản (`agency`, `signer`, `eff_status`) và danh sách quan hệ `outgoing`/`incoming` (`replaces`, `amends`, `guides`).
- **`GET /api/law-tracking/:id/html/`** & **`/consolidated/`:** Trả về toàn văn HTML gốc và văn bản hợp nhất (`consolidated_html`).
- **`GET /api/law-tracking/:id/amends/`**, **`/marks/`**, **`/guidances/`**, **`/forms/`:** Trả về chi tiết sửa đổi từng dòng (`law_units`), đánh dấu inline (`marks`), văn bản hướng dẫn và biểu mẫu đính kèm (`law_forms`).

---

## 5. Thiết kế chi tiết Frontend

0. **Trang Hỏi đáp pháp lý (`ChatPage.tsx` — `/`):**
   - Khung nhập câu hỏi kèm bộ chọn chế độ (`Nhanh / Tự động / Chi tiết`), công tắc `Cơ bản / Nâng cao`, `Tìm kiếm web`, `Luật mới`, nút mở `FocusLawModal` chọn luật áp dụng.
   - Hiển thị real-time tiến trình AI tìm luật (`event: progress` — *"Mở văn bản theo số hiệu..."*), khối suy luận (`reasoning`), nội dung Markdown trả lời, và tự động gắn link điều luật (click mở `LawDetailDialog`).

1. **Màn hình Upload & Tùy chọn (`DropzoneUpload` + `PreAnalysisModal`):**
   - Kiểm tra định dạng `.doc`, `.docx`, `.pdf` và dung lượng `<= 100 MB` ngay ở client.
   - Modal trước khi chạy cho phép nhập *Hướng phân tích* (VD: "Bảo vệ quyền lợi Bên A"), chọn *Luật áp dụng* (`focus_laws`), chọn *Cơ bản / Nâng cao*.
2. **Bố cục Split-Screen (`ReviewPage`):**
   - **Cột trái (2/5 chiều rộng):**
     - Banner `ExpiredLawBanner` nếu `het_hieu_luc.length > 0`.
     - Tab/vùng Tóm tắt + Danh sách `FindingCard` (lọc bỏ `"An toàn"`, nhóm/tô màu `"Cảnh báo"` vàng và `"Nguy hiểm"` đỏ).
     - Mỗi `FindingCard` có nút **"Xem vị trí"**, khối diff `van_ban_goc` (đỏ gạch ngang) → `van_ban_moi` (xanh), nút Sửa/Xóa đề xuất (`PATCH`), và nút *"Cách tìm căn cứ"* (`RagLogPanel`).
     - Khung `ReviewChatPanel` ở dưới để hỏi đáp tiếp và nút **Tải bản rà soát (.docx)**.
   - **Cột phải (3/5 chiều rộng) — `PdfHighlightViewer`:**
     - Thanh công cụ: Chuyển trang, Zoom (`50%`–`200%`), nút Chia sẻ, nút Lịch sử.
     - Dùng `pdfjs-dist` lấy text layer từng trang; khi bấm *"Xem vị trí"*, chuẩn hóa chuỗi bằng `vn-text-match.ts` (bỏ dấu tiếng Việt, gộp khoảng trắng), cuộn tới `page` và vẽ overlay highlight theo màu mức độ rủi ro.
3. **Trang Tra cứu văn bản pháp luật (`LawSearchPage.tsx` & `LawDetailPage.tsx` — `/tra-cuu-van-ban`):**
   - Thanh tìm kiếm có gợi ý nhanh (`suggest=true`), bộ lọc bên trái theo loại văn bản, năm ban hành, tình trạng hiệu lực và tab *"Mới ban hành / Sắp có hiệu lực"*.
   - Trang chi tiết hiển thị 4 tab: **Toàn văn** (`html_content`), **Văn bản hợp nhất** (`consolidated_html`), **Lược đồ quan hệ** (`law_relations` + sửa đổi từng dòng `amends`), và **Biểu mẫu** (`law_forms`).

---

## 6. Lộ trình triển khai (5 Giai đoạn)

| Giai đoạn | Hạng mục chính | Tiêu chí hoàn thành (DoD) |
|---|---|---|
| **Phase 1: Khung Backend & DB** | Khởi tạo Express 5 + PostgreSQL migrations, upload `multer` (50MB), tích hợp LibreOffice convert `.docx -> .pdf` & trích text theo trang. | Upload được `.docx`/`.pdf`, lưu DB và trả về được PDF URL + text từng trang. |
| **Phase 2: AI Pipeline & SSE (Chat + Review)** | Tích hợp LLM (Gemini/OpenAI), xây dựng stream SSE cho cả `/api/chat/stream` (`progress`, `content`, `reasoning`) và `/api/review/generate` (`streamingReviewSummary`, `streamingReviewFinding`, `ragLog`). | Gửi câu hỏi pháp lý & hợp đồng thật, backend stream được nội dung + thẻ finding đúng schema JSON về client. |
| **Phase 3: Frontend Chat & Split-Screen PDF** | Xây `ChatPage` (`FocusLawModal`, `LawDetailDialog`) và trang Review (`DropzoneUpload`, `PreAnalysisModal`, `FindingCard`, `PdfHighlightViewer`). | Hỏi đáp AI chạy mượt trên `/`; bấm *"Xem vị trí"* trên thẻ finding tự cuộn đúng trang và highlight chính xác trên PDF. |
| **Phase 4: Chỉnh sửa, Export `.docx`, RAG & Tra cứu Luật** | Làm `PATCH /findings`, sinh file `.docx` redline (`docx`), nạp bảng `law_documents`/`law_units`/`law_relations` và hoàn thiện bộ API + UI `/tra-cuu-van-ban`. | Sửa đề xuất → tải `.docx` hợp lệ; tra cứu/lọc văn bản mới, xem toàn văn & lược đồ quan hệ chạy mượt từ DB. |
| **Phase 5: Lịch sử, Chia sẻ & Kiểm thử** | Hoàn thiện lịch sử, link `/shared/:shareId`, nút Stop stream, kiểm tra auth/quota và test end-to-end trên trình duyệt (Chrome DevTools / Playwright). | `0` lỗi console/API, build production (`tsc && vite build`) sạch lỗi. |

---

## 7. Lưu ý kỹ thuật & Bảo mật khi triển khai (Checklist)

- **Bảo mật dữ liệu hợp đồng (Chống IDOR):** Mọi endpoint đọc/sửa/xuất file (`GET /api/review/:id`, `PATCH /findings/:id`, `GET /export-docx/:id`, và route stream file PDF `display_contract_url`) **bắt buộc kiểm tra `user_id === req.user.id`** (trừ `share_id` công khai). Không lưu PDF trong thư mục static public dễ đoán URL.
- **Cấu hình Nginx cho SSE:** Bắt buộc bật `proxy_buffering off;` và `X-Accel-Buffering: no` cho `/api/review/generate` và `/api/review/stream` để dữ liệu stream mượt theo thời gian thực.
- **Độ chính xác Highlight PDF:** Prompt AI phải yêu cầu trích **nguyên văn (`exact substring`)** từ `pages_json`; `vn-text-match.ts` dùng thuật toán **token-window matching** (bỏ dấu tiếng Việt + bỏ qua khác biệt xuống dòng/khoảng trắng) để không bị trượt vị trí.
