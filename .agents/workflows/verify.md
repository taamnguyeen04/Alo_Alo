---
description: Chạy toàn bộ kiểm tra chất lượng trước khi báo xong một việc
---

Chạy lần lượt trong PowerShell tại `D:\Alo_Alo`, dừng và sửa ngay khi có lỗi:

1. `bun run typecheck`
2. `bun run lint`. Chỉ chấp nhận các warning có sẵn từ template (`calendar.tsx`, `kbar/render-result.tsx`). Không thêm warning mới.
3. `bun run test` (bỏ qua nếu vitest chưa được cài, tức trước GĐ 2).
4. `bun run build`
5. Khởi động `bun dev`, mở các route liên quan tới thay đổi (dùng browser của Antigravity nếu có), kiểm tra:
   - Không có lỗi đỏ trong console.
   - Không có request nào gửi `OPENROUTER_API_KEY` ra client (xem tab Network: request chỉ đi tới `/api/*` của localhost).
6. `git status`: không có `.env*`, `data/`, `references/`, `public/vad/`, `content/profile.md`, file `.wav/.mp3` bị staged.
7. Tóm tắt kết quả từng bước (pass/fail + lỗi nếu có).
