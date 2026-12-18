# PROGRESS — Alo_Alo

> Agent cập nhật file này **cuối mỗi giai đoạn**: tick việc đã xong, ghi ngày, ghi quyết định quan trọng và nợ kỹ thuật.
> Chi tiết từng giai đoạn: [ALO_ALO_PLAN.md](../ALO_ALO_PLAN.md).

## Trạng thái

| GĐ | Tên | Trạng thái | Ngày xong |
|---|---|---|---|
| — | Khởi tạo repo + template Kiranism (đã dọn Clerk/Sentry/demo) + plan | ✅ Xong | 2026-12-18 |
| 0 | Chuẩn bị máy và chạy template | ✅ Xong | 2026-12-18 |
| 1 | Đổi thương hiệu, điều hướng, khung route | ⬜ Chưa | |
| 2 | Lớp AI server (OpenRouter) + Voice Lab | ⬜ Chưa | |
| 3 | Dữ liệu SQLite + Drizzle, settings, profile | ⬜ Chưa | |
| 4 | Voice Engine client | ⬜ Chưa | |
| 5 | Chill Room + PiP | ⬜ Chưa | |
| 6 | Interview Room | ⬜ Chưa | |
| 7 | IELTS Room | ⬜ Chưa | |
| 8 | Lịch sử, tiến bộ, từ vựng | ⬜ Chưa | |
| 9 | Hoàn thiện | ⬜ Chưa | |
| 10 | (tuỳ chọn) Chấm phát âm | ⬜ Chưa | |
| 11 | (tuỳ chọn) Tauri | ⬜ Chưa | |

Ký hiệu: ⬜ Chưa · 🟡 Đang làm · ✅ Xong · ⏭️ Bỏ qua

## Đã làm sẵn khi khởi tạo (18/12/2026)

- Import `Kiranism/next-shadcn-dashboard-starter` (MIT) @ `80255d8` làm nền UI.
- Chạy `node scripts/cleanup.js clerk sentry kanban chat notifications examples`:
  - Đã bỏ: Clerk (auth/org/billing), Sentry, Kanban, Chat demo, Notifications, Examples.
  - Còn giữ (để tham khảo, sẽ xoá ở GĐ 8): `ai-chat` demo (useChat + message components), `products`, `users` (pattern data table).
- `bun run typecheck` pass. `bun run lint` chỉ còn warning cũ của template.
- `bun run build` chưa kiểm được trong môi trường khởi tạo (không tải được Google Fonts). **Cần kiểm lại ở GĐ 0 trên máy Windows.**
- `AGENTS.md`, `CLAUDE.md` gốc của template chuyển sang `docs/template/`. AGENTS.md mới là luật của dự án.

## Nhật ký giai đoạn

### GĐ 0 — Chuẩn bị máy và chạy template (2026-12-18)
- Đã làm:
  - Giải nén `Alo_Alo.bundle` vào nhánh `main` tại `D:\Alo_Alo` (4 commit khởi tạo).
  - Kiểm tra công cụ: Node `v24.11.1`, Git `2.51.1.windows.1`, cài đặt Bun `1.4.5` và chạy `bun install` (242 packages).
  - Tạo `.env.local` từ `env.example.txt` (chưa điền `OPENROUTER_API_KEY` — chờ người dùng tự điền).
  - Chạy `scripts\setup-references.ps1` clone đầy đủ 10 repo tham khảo vào `references/` (gitignored).
  - Thêm `"references"` vào `exclude` của `tsconfig.json` để `tsc` và `next build` không quét thư mục tham khảo.
  - Xác minh `bun run typecheck` (pass), `bun run lint` (0 errors, 9 warnings có sẵn của template), `bun run build` (pass, 17 routes), và mở `bun dev` kiểm tra dashboard + chuyển theme sáng/tối trên trình duyệt (không lỗi console).
- Quyết định:
  - Giữ lại block `nextjs-agent-rules` do `next dev` tự thêm vào `AGENTS.md` để giữ working tree sạch.
  - Giữ nguyên file `Alo_Alo.bundle` (chưa xóa, không commit) chờ người dùng quyết định xóa hoặc di chuyển.
- Nợ kỹ thuật / để sau:
  - Người dùng cần điền `OPENROUTER_API_KEY` (có đặt credit limit) vào `.env.local` trước khi vào GĐ 2.
  - Kiểm tra lại `bun run prepare` (husky) trong terminal mới khi `bun` đã có sẵn trong PATH.
- Cách test thủ công:
  - Chạy `bun dev`, mở `http://localhost:3000`, kiểm tra chuyển hướng sang `/dashboard/overview` và bấm nút đổi theme sáng/tối.

<!-- Mẫu cho mỗi giai đoạn:
### GĐ N — Tên (YYYY-MM-DD)
- Đã làm: …
- Quyết định: … (ví dụ: chọn model X vì …)
- Nợ kỹ thuật / để sau: …
- Cách test thủ công: …
-->

## Model đang dùng

| Vai trò | Model slug | Ghi chú/giá |
|---|---|---|
| Chat (hội thoại) | _chưa chọn_ | |
| Eval (chấm điểm) | _chưa chọn_ | |
| STT | `openai/whisper-1` (dự kiến) | |
| TTS + voice | `openai/gpt-4o-mini-tts-2025-12-15` / `alloy` (dự kiến) | |
