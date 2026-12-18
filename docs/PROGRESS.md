# PROGRESS — Alo_Alo

> Agent cập nhật file này **cuối mỗi giai đoạn**: tick việc đã xong, ghi ngày, ghi quyết định quan trọng và nợ kỹ thuật.
> Chi tiết từng giai đoạn: [ALO_ALO_PLAN.md](../ALO_ALO_PLAN.md).

## Trạng thái

| GĐ | Tên | Trạng thái | Ngày xong |
|---|---|---|---|
| — | Khởi tạo repo + template Kiranism (đã dọn Clerk/Sentry/demo) + plan | ✅ Xong | 2026-12-18 |
| 0 | Chuẩn bị máy và chạy template | ⬜ Chưa | |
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
