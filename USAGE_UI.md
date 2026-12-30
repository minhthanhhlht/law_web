# Hướng dẫn sử dụng chi tiết `@mtdd/ui` (`v1.0.0`)

> **Repository GitHub:** `https://github.com/minhthanhhlht/mtdd-ui.git` (Tag hiện tại: `v1.0.0`)  
> **Gói cài Offline:** `D:\AI\MTDD\mtdd-ui\mtdd-ui-1.0.0.tgz` & thư mục `D:\AI\MTDD\mtdd-ui\dist\`  
> **Đã tích hợp sẵn:** **52 component React**, **52 Web Components (`<mtdd-*>`)**, **CSS thuần (`.mtdd-*`)**, **18 file font Be Vietnam Pro** và **2 Theme Presets (`clean-saas` & `mtddkit-blue`)**.

---

## Mục lục
1. [Trọn bộ cho HTML thuần, PHP / Laravel, WordPress](#1-html-thuần-php--laravel-wordpress)
2. [Trọn bộ cho React / Next.js / Vite](#2-react--nextjs--vite)
3. [Trọn bộ cho Vue / Nuxt](#3-vue--nuxt)
4. [Chuyển đổi 2 Theme Presets & Light/Dark Mode](#4-chuyển-đổi-2-theme-presets--lightdark-mode)
5. [Bảng tra cứu 52 Web Components (`<mtdd-*>`) & Imperative API](#5-bảng-tra-cứu-52-web-components--imperative-api)
6. [Bộ Class CSS thuần (`.mtdd-*`) không cần JS](#6-bộ-class-css-thuần-mtdd--không-cần-js)
7. [Quy trình ra bản mới tại `mtdd-ui` & Cài AI Skill](#7-quy-trình-ra-bản-mới--cài-ai-skill)

---

## 1. HTML thuần, PHP / Laravel, WordPress

### A. Cài đặt (Chọn Online hoặc Offline)
* **Cách 1 — Online qua CDN jsDelivr (khi repo GitHub để Public):**
  Dán trực tiếp vào `<head>` và cuối `<body>` (không cần tải file):
  ```html
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/minhthanhhlht/mtdd-ui@v1.0.0/dist/mtdd-ui.css" />
  <!-- Tuỳ chọn: thêm nếu dùng preset mtddkit-blue -->
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/minhthanhhlht/mtdd-ui@v1.0.0/dist/themes/mtddkit-blue.css" />

  <script src="https://cdn.jsdelivr.net/gh/minhthanhhlht/mtdd-ui@v1.0.0/dist/mtdd-wc.global.js"></script>
  ```
* **Cách 2 — Offline 100% / Repo Private / Mạng LAN:**
  1. Copy nguyên thư mục `D:\AI\MTDD\mtdd-ui\dist\` vào thư mục tĩnh của web (ví dụ `public/mtdd-ui/`).  
     *(Nếu dùng chung máy Windows, có thể tạo Junction để tự ăn bản mới mà không cần copy: `mklink /J "D:\DuAnKhac\public\mtdd-ui" "D:\AI\MTDD\mtdd-ui\dist"`).*
     > **Lưu ý:** Phải giữ nguyên thư mục con `fonts/` và `themes/` bên trong để font `Be Vietnam Pro` hoạt động offline.
  2. Nhúng bằng đường dẫn nội bộ:
     ```html
     <link rel="stylesheet" href="/mtdd-ui/mtdd-ui.css" />
     <link rel="stylesheet" href="/mtdd-ui/themes/mtddkit-blue.css" />
     <script src="/mtdd-ui/mtdd-wc.global.js"></script>
     ```

### B. Cách dùng
```html
<!-- 1. Dùng bằng thẻ HTML chuẩn -->
<mtdd-theme-toggle></mtdd-theme-toggle>
<mtdd-status-pill tone="green" pulse label="Running"></mtdd-status-pill>
<mtdd-env-tag env="prod"></mtdd-env-tag>
<mtdd-stat-card label="Active Nodes" value="12" delta="+2 node" delta-tone="positive"></mtdd-stat-card>
<mtdd-button id="btn-save" variant="primary" label="Lưu lại"></mtdd-button>

<!-- 2. Component nhận mảng/object (Table, Select, Tabs, Accordion, Kanban...) -->
<mtdd-select id="env-select" placeholder="Chọn môi trường..." searchable></mtdd-select>
<mtdd-table id="srv-table"></mtdd-table>

<script>
  const sel = document.getElementById("env-select");
  sel.options = [
    { value: "prod", label: "Production" },
    { value: "staging", label: "Staging" }
  ];
  sel.addEventListener("mtdd-change", (e) => console.log("Đã chọn:", e.detail.value));

  const tbl = document.getElementById("srv-table");
  tbl.columns = [
    { key: "name", label: "Hostname" },
    { key: "ip", label: "IP", numeric: true }
  ];
  tbl.rows = [{ id: "1", name: "mtdd-api-01", ip: "192.168.20.28" }];

  document.getElementById("btn-save").addEventListener("mtdd-click", () => {
    MtddUI.toast.success("Thành công", "Đã lưu cấu hình!");
  });
</script>
```

### C. Cập nhật khi có version mới
* **Nếu dùng CDN:** Đổi `@v1.0.0` → `@v1.0.1` trong thẻ `<link>` và `<script>`.
* **Nếu dùng Offline:** Copy đè lại thư mục `dist/` mới (nếu đã dùng Junction `mklink /J` thì không cần làm gì thêm).

---

## 2. React / Next.js / Vite

### A. Cài đặt (Chọn Online hoặc Offline)
* **Online qua GitHub (`minhthanhhlht/mtdd-ui`):**
  ```bash
  npm install github:minhthanhhlht/mtdd-ui#v1.0.0
  ```
* **Offline (cài từ file `.tgz` hoặc thư mục local):**
  ```bash
  npm install D:\AI\MTDD\mtdd-ui\mtdd-ui-1.0.0.tgz
  # hoặc cùng máy: npm install D:\AI\MTDD\mtdd-ui
  ```

### B. Cách dùng
1. Import CSS trong `src/index.css` (nếu dự án dùng **Tailwind CSS v4**):
   ```css
   @import "tailwindcss";
   @import "@mtdd/ui/styles.css";
   @import "@mtdd/ui/tailwind.css";
   @import "@mtdd/ui/themes/mtddkit-blue.css"; /* Tuỳ chọn nếu dùng preset mtddkit-blue */

   @source "../node_modules/@mtdd/ui/dist";
   ```
   *(Nếu dự án React **không dùng Tailwind CSS**, thay `@import "@mtdd/ui/styles.css";` bằng `@import "@mtdd/ui/css";`.)*
2. Import component & hook:
   ```tsx
   import {
     ToastProvider,
     useToast,
     useTheme,
     ThemeToggle,
     Button,
     StatusPill,
     EnvTag,
     Table,
     Pagination,
     Dialog,
   } from "@mtdd/ui";

   export function App() {
     return (
       <ToastProvider>
         <ThemeToggle onThemeChange={(m) => console.log("Theme:", m)} />
         <StatusPill tone="green" pulse>Running</StatusPill>
         <EnvTag env="prod" />
         <Button>Triển khai</Button>
       </ToastProvider>
     );
   }
   ```

### C. Cập nhật khi có version mới
* **Đang cài GitHub theo tag:** `npm install github:minhthanhhlht/mtdd-ui#v1.0.1`
* **Đang cài GitHub theo nhánh `main`:** `npm update @mtdd/ui`
* **Đang cài Offline `.tgz`:** `npm install D:\AI\MTDD\mtdd-ui\mtdd-ui-1.0.1.tgz`

---

## 3. Vue / Nuxt

### A. Cài đặt (Chọn Online hoặc Offline)
```bash
# Online qua GitHub:
npm install github:minhthanhhlht/mtdd-ui#v1.0.0

# Offline qua file .tgz:
npm install D:\AI\MTDD\mtdd-ui\mtdd-ui-1.0.0.tgz
```

### B. Cách dùng
1. Trong `src/main.ts`:
   ```ts
   import "@mtdd/ui/css";
   import "@mtdd/ui/themes/mtddkit-blue.css"; // tuỳ chọn
   import "@mtdd/ui/wc";
   ```
2. Trong `vite.config.ts` của Vue, thêm để Vue nhận diện thẻ `<mtdd-*>`:
   ```ts
   vue({
     template: {
       compilerOptions: {
         isCustomElement: (tag) => tag.startsWith("mtdd-"),
       },
     },
   })
   ```
3. Dùng thẳng `<mtdd-button>`, `<mtdd-table :rows="rows" :columns="cols">`, `<mtdd-drawer>` trong `<template>`.

### C. Cập nhật khi có version mới
* **GitHub tag:** `npm install github:minhthanhhlht/mtdd-ui#v1.0.1`
* **GitHub nhánh `main`:** `npm update @mtdd/ui`
* **Offline `.tgz`:** `npm install D:\AI\MTDD\mtdd-ui\mtdd-ui-1.0.1.tgz`

---

## 4. Chuyển đổi 2 Theme Presets & Light/Dark Mode

| Preset | Phong cách | Mặc định | Cách bật |
| :--- | :--- | :--- | :--- |
| **`clean-saas`** *(mặc định)* | SaaS sáng sạch (`#f4f7fc`, primary `#1b49ff`) | Light-first | Không cần thuộc tính gì thêm |
| **`mtddkit-blue`** | Infra Console (`#0a0b0e`, primary `#3b82f6`) | Dark-first | Thêm `data-preset="mtddkit-blue"` vào `<html>` |

* **Bằng HTML / JS thuần:**
  ```js
  MtddUI.setPreset("mtddkit-blue"); // hoặc "clean-saas"
  MtddUI.setTheme("dark");          // "light" | "dark" | "system"
  ```
* **Bằng React:**
  ```tsx
  const { preset, setPreset, mode, setMode } = useTheme();
  ```
* **Nền lưới kỹ thuật 40px:** Thêm class `mtdd-grid-bg` vào `<body>` hoặc vùng main content.

---

## 5. Bảng tra cứu 52 Web Components (`<mtdd-*>`) & Imperative API

### Imperative JS API (`window.MtddUI`)
```js
MtddUI.toast.success("Thành công", "Đã lưu thay đổi.");
MtddUI.toast.info("Thông tin", "Đang đồng bộ dữ liệu...");
MtddUI.toast.warning("Cảnh báo", "Dung lượng đĩa sắp đầy.");
MtddUI.toast.error("Lỗi", "Không thể kết nối máy chủ.");

MtddUI.setPreset("mtddkit-blue");
MtddUI.setTheme("dark");
```

### Nhóm 1: Điều khiển & Nhập liệu (Controls)
| Thẻ HTML | Attributes / Properties chính | Sự kiện (`CustomEvent`) |
| :--- | :--- | :--- |
| `<mtdd-button>` | `variant` (`primary\|secondary\|soft\|ghost\|danger`), `size` (`sm\|md\|lg\|icon`), `label`, `disabled`, `loading` | `mtdd-click` |
| `<mtdd-input>` | `value`, `placeholder`, `type`, `disabled`, `invalid` | `mtdd-change` (`{ value }`) |
| `<mtdd-textarea>` | `value`, `placeholder`, `rows`, `disabled`, `invalid` | `mtdd-change` (`{ value }`) |
| `<mtdd-search-input>` | `value`, `placeholder`, `shortcut`, `disabled` | `mtdd-change` (`{ value }`) |
| `<mtdd-select>` | `value`, `options` (JSON/prop), `placeholder`, `searchable`, `disabled`, `invalid` | `mtdd-change` (`{ value }`) |
| `<mtdd-date-picker>` | `value` (`YYYY-MM-DD`), `placeholder`, `min`, `max`, `disabled` | `mtdd-change` (`{ value }`) |
| `<mtdd-file-upload>` | `accept`, `multiple`, `max-size-mb`, `label`, `hint`, `disabled` | `mtdd-change` (`{ files }`) |
| `<mtdd-filter-bar>` | `options`, `selected`, `multiple`, `show-clear` | `mtdd-change` (`{ selected }`) |
| `<mtdd-switch>` | `checked`, `label`, `description`, `size` (`sm\|md`), `disabled` | `mtdd-change` (`{ checked }`) |
| `<mtdd-checkbox>` | `checked`, `label`, `description`, `disabled` | `mtdd-change` (`{ checked }`) |
| `<mtdd-radio-group>` | `value`, `options`, `variant` (`list\|card`), `orientation` | `mtdd-change` (`{ value }`) |
| `<mtdd-segmented-control>` | `value`, `options`, `size` (`sm\|md`) | `mtdd-change` (`{ value }`) |
| `<mtdd-copy-button>` | `value`, `label`, `copied-label` | `mtdd-copied` |
| `<mtdd-theme-toggle>` | *(tự đồng bộ Light/Dark)* | `mtdd-theme-change` (`{ mode }`) |

### Nhóm 2: Hiển thị & Bố cục (Display & Layout)
| Thẻ HTML | Attributes / Properties chính | Sự kiện (`CustomEvent`) |
| :--- | :--- | :--- |
| `<mtdd-badge>` | `tone`, `dot`, `label` | — |
| `<mtdd-status-pill>` | `tone` (`green\|amber\|red\|cyan\|primary\|neutral`), `pulse`, `label` | — |
| `<mtdd-env-tag>` | `env` (`prod\|staging\|dev`), `label` | — |
| `<mtdd-state-chip>` | `tone` (`green\|amber\|red\|cyan\|primary\|neutral`), `label` | — |
| `<mtdd-avatar>` | `src`, `name`, `size` (`xs\|sm\|md\|lg\|xl`), `status` (`online\|busy\|away\|offline`) | — |
| `<mtdd-avatar-group>` | `items` (`[{name, src}]`), `max`, `size` | — |
| `<mtdd-progress>` | `value`, `max`, `tone`, `size`, `label`, `show-value` | — |
| `<mtdd-skeleton>` | `class` (ví dụ `"h-4 w-40"`) | — |
| `<mtdd-empty-state>` | `title`, `description` | — |
| `<mtdd-alert>` | `tone` (`info\|success\|warning\|danger`), `title`, `description` | — |
| `<mtdd-system-banner>` | `open`, `tone`, `message` | — |
| `<mtdd-stat-card>` | `label`, `value`, `delta`, `delta-tone` (`positive\|negative\|neutral`) | — |
| `<mtdd-card>` | `title`, `description`, `content` | — |
| `<mtdd-kbd>` | `label` | — |
| `<mtdd-separator>` | `orientation` (`horizontal\|vertical`), `label` | — |
| `<mtdd-breadcrumb>` | `items` (`[{label, href}]`) | — |
| `<mtdd-pagination>` | `page`, `total-pages`, `total-items`, `page-size` | `mtdd-change` (`{ page }`), `mtdd-page-size-change` |
| `<mtdd-tabs>` | `value`, `items` (`[{value, label, badge}]`), `variant` (`pill\|underline`) | `mtdd-change` (`{ value }`) |
| `<mtdd-accordion>` | `items` (`[{id, title, content}]`), `multiple`, `default-open-ids` | — |
| `<mtdd-table>` | `columns`, `rows`, `empty-text` | `mtdd-row-click` (`{ row, index }`) |
| `<mtdd-bulk-action-bar>` | `selected-count`, `selected-label`, `clear-label` | `mtdd-clear` |

### Nhóm 3: Overlays & Workspace Widgets
| Thẻ HTML | Attributes / Properties chính | Sự kiện (`CustomEvent`) |
| :--- | :--- | :--- |
| `<mtdd-dialog>` | `open`, `title`, `description`, `content`, `size` (`sm\|md\|lg\|xl`) | `mtdd-close` |
| `<mtdd-confirm-dialog>` | `open`, `title`, `description`, `confirm-label`, `cancel-label`, `tone` (`primary\|danger`), `loading` | `mtdd-confirm`, `mtdd-close` |
| `<mtdd-drawer>` | `open`, `title`, `description`, `content`, `size` (`sm\|md\|lg`) | `mtdd-close` |
| `<mtdd-dropdown>` | `label`, `items`, `align` (`left\|right`) | `mtdd-select` (`{ item }`) |
| `<mtdd-popover>` | `label`, `content`, `align` (`left\|center\|right`) | — |
| `<mtdd-tooltip>` | `content`, `label`, `side` (`top\|bottom\|left\|right`) | — |
| `<mtdd-command-palette>` | `open`, `items`, `placeholder`, `empty-text` | `mtdd-select`, `mtdd-open-change` |
| `<mtdd-media-viewer>` | `open`, `items` (`[{url, title, type}]`), `index` | `mtdd-close`, `mtdd-index-change` |
| `<mtdd-spotlight>` | `open`, `steps` (`[{targetSelector, title, description}]`) | `mtdd-close` |
| `<mtdd-floating-assistant>` | `open`, `title`, `subtitle`, `content`, `unread-count` | `mtdd-open-change` (`{ open }`) |
| `<mtdd-network-banner>` | `offline-text` | `mtdd-reconnect` |
| `<mtdd-page-header>` | `title`, `description` | — |
| `<mtdd-app-shell>` | `brand`, `nav-items`, `wide`, `collapsed`, `content` | `mtdd-nav-click` (`{ item }`) |
| `<mtdd-kanban-board>` | `columns` | `mtdd-move-card`, `mtdd-card-click`, `mtdd-add-card` |
| `<mtdd-calendar-view>` | `year`, `month`, `events` | `mtdd-month-change`, `mtdd-event-click`, `mtdd-day-click` |
| `<mtdd-chat-message>` | `role` (`user\|assistant`), `content`, `timestamp`, `highlight` | — |
| `<mtdd-chat-composer>` | `value`, `placeholder`, `disabled`, `loading` | `mtdd-change`, `mtdd-send` |

---

## 6. Bộ Class CSS thuần (`.mtdd-*`) không cần JS

* **Nút bấm:** `.mtdd-btn`, `.mtdd-btn--primary`, `.mtdd-btn--secondary`, `.mtdd-btn--soft`, `.mtdd-btn--ghost`, `.mtdd-btn--danger`, `.mtdd-btn--sm`, `.mtdd-btn--lg`
* **Card:** `.mtdd-card`, `.mtdd-card__header`, `.mtdd-card__title`, `.mtdd-card__desc`, `.mtdd-card__body`, `.mtdd-card__footer`
* **Form chống đè icon 3 tầng:** `.mtdd-field`, `.mtdd-label`, `.mtdd-label__req`, `.mtdd-input-wrap`, `.mtdd-input-icon--left`, `.mtdd-input-icon--right`, `.mtdd-input` (`.has-icon-left` / `.has-icon-right`), `.mtdd-select`, `.mtdd-textarea`, `.mtdd-help-text`
* **Nhãn & Trạng thái:** `.mtdd-badge--primary|success|warning|danger|info`, `.mtdd-pill--green|amber|red|cyan`, `.mtdd-state--green|amber|red|cyan|primary`, `.mtdd-tag--prod|staging|dev`
* **Khác:** `.mtdd-alert--info|success|warning|danger`, `.mtdd-table-wrap`, `.mtdd-table`, `.mtdd-seg`, `.mtdd-kpi`, `.mtdd-bulkbar`

---

## 7. Quy trình ra bản mới & Cài AI Skill

### A. Ra bản cập nhật mới tại `D:\AI\MTDD\mtdd-ui`
```bash
npm run typecheck                  # 1. Kiểm tra TypeScript
npm run build                      # 2. Build lại toàn bộ dist/
git add .
git commit -m "feat: cập nhật UI"  # 3. Commit code + dist/ mới
npm version patch                  # 4. Tăng version (patch | minor | major) & tạo tag Git
git push origin main --follow-tags # 5. Đẩy lên GitHub
```
*(Nếu phân phối offline bằng `.tgz`, chạy thêm `npm pack`.)*

### B. Cài hoặc cập nhật AI Skill cho dự án
```bash
npx mtdd-ui init-skill
```
*(Hoặc copy tay thư mục `D:\AI\MTDD\mtdd-ui\skills\mtdd-ui\` vào `.agents/skills/mtdd-ui/` nếu máy hoàn toàn offline.)*
