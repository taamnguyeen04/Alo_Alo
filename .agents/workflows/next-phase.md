---
description: Làm giai đoạn tiếp theo chưa xong trong docs/PROGRESS.md theo ALO_ALO_PLAN.md
---

1. Đọc `AGENTS.md` và `docs/PROGRESS.md`. Xác định **giai đoạn đầu tiên chưa ✅**. Nói rõ cho người dùng đó là GĐ mấy.
2. Đọc **toàn bộ mục giai đoạn đó** trong `ALO_ALO_PLAN.md`, cùng các phụ lục được nhắc tới (A, B, C, D, E).
3. Chạy `git status` (phải sạch; nếu không thì hỏi người dùng) và `git pull`.
4. Viết **Implementation Plan** ngắn gồm:
   - Danh sách file tạo/sửa/xoá.
   - Package cần cài.
   - Các bước theo thứ tự.
   - Rủi ro và điểm cần người dùng quyết định (model, chi phí…).
   **Dừng lại chờ người dùng duyệt.**
5. Thực hiện từng bước. Commit nhỏ sau mỗi nhóm thay đổi có ý nghĩa (Conventional Commits).
6. Chạy workflow `/verify`. Sửa đến khi pass.
7. Cập nhật `docs/PROGRESS.md`:
   - Đổi trạng thái giai đoạn thành ✅ và ghi ngày.
   - Thêm nhật ký: đã làm gì, quyết định nào, nợ kỹ thuật, cách test thủ công.
8. `git add -A`, kiểm tra không có `.env*`, `data/`, `references/`, `content/profile.md` trong staged. Commit `docs: complete phase N`, rồi `git push`.
9. Báo cáo cho người dùng bằng tiếng Việt:
   - Đã làm gì.
   - Checklist nghiệm thu để họ tự test.
   - Giai đoạn kế tiếp.
