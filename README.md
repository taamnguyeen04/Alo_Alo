# Alo_Alo

**Alo Alo** là web app luyện nói tiếng Anh với AI, dùng riêng cho cá nhân, chạy local trên Windows.

| Phòng | Dùng để |
|---|---|
| ☕ **Chill Room** | Nói chuyện phiếm rảnh tay trong cửa sổ nổi khi đang làm việc khác, để luyện phản xạ |
| 💼 **Interview Room** | Phỏng vấn kiến thức AI/ML bằng tiếng Anh, nội dung tuỳ chỉnh (chủ đề, cấp độ, JD/CV) |
| 🎓 **IELTS Room** | Thi thử IELTS Speaking Part 1/2/3, chấm band 4 tiêu chí |

Giọng nói: VAD trong trình duyệt → OpenRouter (Speech-to-Text, LLM, Text-to-Speech). Dữ liệu lưu trong SQLite trên máy.

> 🚧 **Đang xây dựng theo từng giai đoạn.** Hiện repo là template dashboard đã được dọn sẵn, kèm kế hoạch chi tiết cho AI agent.

## Bắt đầu nhanh (Windows / PowerShell)

```powershell
# 1. Công cụ: Node >= 22, Git, Bun
powershell -c "irm bun.sh/install.ps1 | iex"

# 2. Lấy code
cd D:\
git clone https://github.com/taamnguyeen04/Alo_Alo.git Alo_Alo
cd D:\Alo_Alo

# 3. Cài và chạy
bun install
copy env.example.txt .env.local      # rồi điền OPENROUTER_API_KEY
bun dev                               # http://localhost:3000

# 4. (Tuỳ chọn) Clone các repo tham khảo vào references/
powershell -ExecutionPolicy Bypass -File scripts\setup-references.ps1
```

## Làm việc với AI agent (Antigravity)

1. Mở thư mục `D:\Alo_Alo` trong Antigravity. Agent tự đọc **[AGENTS.md](./AGENTS.md)**.
2. Conversation đầu tiên: dán "Prompt mở đầu" ở mục 0.3 của **[ALO_ALO_PLAN.md](./ALO_ALO_PLAN.md)**.
3. Mỗi giai đoạn sau đó: mở conversation mới và gõ `/next-phase`, hoặc dán prompt của giai đoạn đó.
4. Theo dõi tiến độ ở **[docs/PROGRESS.md](./docs/PROGRESS.md)**.

## Tài liệu

- [ALO_ALO_PLAN.md](./ALO_ALO_PLAN.md): kế hoạch đầy đủ (kiến trúc, 12 giai đoạn, prompt mẫu, schema, xử lý sự cố)
- [AGENTS.md](./AGENTS.md): luật cho AI agent
- [docs/PROGRESS.md](./docs/PROGRESS.md): tiến độ
- [docs/template/](./docs/template/): tài liệu gốc của template

## Credits

- UI nền: [Kiranism/next-shadcn-dashboard-starter](https://github.com/Kiranism/next-shadcn-dashboard-starter) (MIT). Xem [LICENSE](./LICENSE).
- VAD: [ricky0123/vad](https://github.com/ricky0123/vad) · Component voice: [ElevenLabs UI](https://ui.elevenlabs.io) (MIT) · Model: [OpenRouter](https://openrouter.ai).
