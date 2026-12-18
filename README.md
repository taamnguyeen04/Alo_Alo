# Alo Alo — Personal English Speaking Coach

**Alo Alo** là web app luyện nói tiếng Anh bằng giọng nói với AI, dành riêng cho cá nhân, chạy local trên Windows (`http://localhost:3000`). Mọi dữ liệu buổi học, điểm số, sổ từ vựng và file ghi âm (nếu bật) đều lưu trên máy trong SQLite (`data/alo.db`).

## 3 phòng luyện nói

| Phòng | Route | Mục đích |
|---|---|---|
| **Chill Room** | `/dashboard/chill` | Nói chuyện phiếm rảnh tay (hands-free VAD), hỗ trợ cửa sổ nổi **Document Picture-in-Picture** luôn ở trên cùng khi bạn làm việc khác, chế độ **I'm busy** tắt mic thật, tự tóm tắt cuối buổi và rút từ mới. |
| **Interview Room** | `/dashboard/interview` | Phỏng vấn kiến thức **AI/ML bằng tiếng Anh** theo chủ đề, cấp độ (Junior / Mid / Senior), độ gắt, JD/CV/ghi chú (hỗ trợ upload `.pdf` / `.txt` / `.md`), bộ preset có thể lưu & tái dùng, các nút điều khiển nhanh (`Repeat`, `Slower`, `Hint`, `Skip`, `Hold to think`), báo cáo chấm điểm kỹ thuật + tiếng Anh từng câu và nút luyện lại câu yếu. |
| **IELTS Room** | `/dashboard/ielts` | Thi thử **IELTS Speaking** chuẩn cấu trúc (Full Test / Part 1 / Part 2 / Part 3), Cue Card + đồng hồ chuẩn bị 1 phút và long-turn 2 phút, chấm band 4 tiêu chí (FC / LR / GRA / PR) theo chuẩn làm tròn 0.5 kèm sửa lỗi trực tiếp trên transcript. |

Ngoài ra còn có:
- **Overview** (`/dashboard/overview`): KPI luyện tập thật (phút nói tuần này, chuỗi ngày streak, band IELTS gần nhất, điểm phỏng vấn trung bình, chi phí tháng này), biểu đồ 14 ngày / xu hướng IELTS / điểm theo chủ đề AI, và Top 5 lỗi hay lặp lại.
- **History** (`/dashboard/history`): Bảng lịch sử có lọc theo phòng & ngày, xem lại toàn bộ transcript, nghe lại bản ghi âm và mở lại báo cáo đánh giá.
- **Vocabulary** (`/dashboard/vocab`): Sổ từ vựng tự gom từ các buổi học + chế độ **Spoken Practice** (nói một câu tiếng Anh dùng từ cần ôn để AI chấm) + nút **Push to Anki** (kèm audio MP3 TTS).
- **Anki Study Sprint** (`/dashboard/anki` & `/anki-sprint`): Liên kết 2 chiều với **Anki Desktop** qua add-on **AnkiConnect** (`2055492159`). Hỗ trợ tự động bật cửa sổ nổi Tauri theo chu kỳ (mặc định **15 phút / 30 thẻ**), chấm `1–4` đồng bộ thẳng về Anki, tuỳ chọn nói câu kiểm tra phản xạ ngay trên thẻ và chế độ **Strict Focus Mode**.
- **Settings** (`/dashboard/settings/*`): Hồ sơ người học (`content/profile.md`), chọn model OpenRouter + giọng TTS & chấm phát âm, chọn micro + **Calibrate** 5 giây, cấu hình **Anki & Auto Study Sprint**, ngôn ngữ nhận xét / sao lưu JSON / xoá dữ liệu 2 bước, và chọn giao diện (Appearance).

## Kiến trúc giọng nói & stack

`Mic → Silero VAD v5 (@ricky0123/vad-react, chạy hoàn toàn trên trình duyệt) → POST /api/voice/stt → OpenRouter STT → Room Controller → OpenRouter LLM → Sentence Stream + TTS Prefetch / Cache → POST /api/voice/tts → Phát audio (hỗ trợ barge-in khi bật Headphones mode)`

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui (`base-nova`).
- **AI Layer:** OpenRouter (`@openrouter/ai-sdk-provider` + Vercel AI SDK v7) — toàn bộ lời gọi nằm trong `src/lib/ai/`, API key chỉ đọc ở server.
- **Database:** SQLite local qua Drizzle ORM + `@libsql/client` (`data/alo.db`, tự động chạy migration khi khởi động).

## Cài đặt & chạy trên Windows (PowerShell)

### 1. Yêu cầu môi trường
- Windows 10/11 với Chrome hoặc Edge (bản >= 116 để dùng Document Picture-in-Picture).
- **Node.js >= 22**, **Git**, và **Bun**:
  ```powershell
  powershell -c "irm bun.sh/install.ps1 | iex"
  ```

### 2. Cài đặt phụ thuộc & cấu hình OpenRouter
```powershell
cd D:\Alo_Alo
bun install
Copy-Item env.example.txt .env.local
```

Mở `.env.local` và điền `OPENROUTER_API_KEY`. Bạn có thể dùng bộ model **miễn phí 100% ($0)** đã được kiểm chứng trên OpenRouter (hoặc đổi bất kỳ lúc nào trong **Settings → Models & Voice**):

```env
OPENROUTER_API_KEY=sk-or-v1-...
OPENROUTER_CHAT_MODEL=nvidia/nemotron-3.5-super-vl:free
OPENROUTER_EVAL_MODEL=nvidia/nemotron-3-ultra-550b-a55b:free
OPENROUTER_STT_MODEL=fish-audio/transcribe-2-pro:free
OPENROUTER_TTS_MODEL=fish-audio/s3-pro:free
OPENROUTER_TTS_VOICE=alloy
OPENROUTER_PRONUNCIATION_MODEL=nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free
# Tuỳ chọn (nếu muốn chấm phát âm theo âm vị chuẩn en-US của Azure Speech):
# AZURE_SPEECH_KEY=
# AZURE_SPEECH_REGION=
```

> **Lưu ý:** `bun install` tự động chạy `scripts/copy-vad-assets.mjs` để copy file ONNX/WASM của Silero VAD vào `public/vad/` (được gitignore).

### 3. Chạy app

**Chế độ phát triển (có thêm Dev Voice Lab & Latency HUD):**
```powershell
bun dev
```
Mở `http://localhost:3000` (tự chuyển vào `/dashboard/chill`).

**Chạy hằng ngày bằng script một cú nhấp (`scripts/start-alo.ps1`):**
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-alo.ps1
```
Tham số tuỳ chọn:
- `-Rebuild`: chạy lại `bun run build` trước khi khởi động (dùng sau khi kéo code mới).
- `-Port 3005`: đổi cổng server.

**Chạy cửa sổ nổi Desktop (Tauri v2 — always-on-top + khay hệ thống + `Ctrl+Alt+Space`):**
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-alo-desktop.ps1
```
*(Thêm `-Build` để build lại cả Next.js lẫn file thực thi `desktop\src-tauri\target\release\alo-alo-desktop.exe`. Khi đóng nút `X`, app thu gọn xuống System Tray; bấm `Ctrl+Alt+Space` ở bất kỳ phần mềm Windows nào để hiện cửa sổ và bật/tắt nghe.)*

### 4. Tạo shortcut ngoài Desktop Windows
1. Chuột phải ngoài **Desktop → New → Shortcut**.
2. Dán lệnh sau vào ô location:
   ```text
   powershell.exe -ExecutionPolicy Bypass -File "D:\Alo_Alo\scripts\start-alo.ps1"
   ```
3. Đặt tên là **Alo Alo** → Finish. Lần sau chỉ cần double-click shortcut là app tự khởi động và mở thẳng Chill Room.

## Phím tắt

| Phím tắt | Phạm vi | Chức năng |
|---|---|---|
| `Ctrl + K` (hoặc `⌘K`) | Toàn app | Mở Command Palette (chuyển phòng nhanh, tạo Interview, mở IELTS Mock, cấu hình AI/Mic) |
| `Ctrl + B` | Toàn app | Thu gọn / mở rộng thanh Sidebar |
| `M` | Trong 3 phòng luyện nói | Tắt / bật tiếng giọng AI (Mute AI) |
| `P` | Trong 3 phòng luyện nói | Tạm dừng / tiếp tục nghe (Pause / Resume) |
| `Esc` | Trong 3 phòng luyện nói | Kết thúc phiên nói và tạo báo cáo (có hộp xác nhận) |
| `Ctrl + Shift + P` | Chill Room | Mở / đóng cửa sổ nổi Picture-in-Picture |
| `Ctrl + Alt + Space` | Toàn hệ thống Windows (Tauri Desktop) | Hiện cửa sổ nổi và bật / tắt nghe ngay lập tức |

## Kiểm tra chất lượng (Dev)

```powershell
bun run typecheck
bun run lint
bun run test
bun run build
```

## Tài liệu tham khảo

- [ALO_ALO_PLAN.md](./ALO_ALO_PLAN.md): Kế hoạch thiết kế và kiến trúc chi tiết
- [AGENTS.md](./AGENTS.md): Quy tắc phát triển cho AI agent
- [docs/PROGRESS.md](./docs/PROGRESS.md): Lịch sử hoàn thành từng giai đoạn

## Credits

- Giao diện nền: [Kiranism/next-shadcn-dashboard-starter](https://github.com/Kiranism/next-shadcn-dashboard-starter) (MIT) — xem [LICENSE](./LICENSE).
- Voice Activity Detection: [ricky0123/vad](https://github.com/ricky0123/vad) · AI Gateway: [OpenRouter](https://openrouter.ai).
