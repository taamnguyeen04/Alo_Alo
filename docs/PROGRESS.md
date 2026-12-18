# PROGRESS — Alo_Alo

> Agent cập nhật file này **cuối mỗi giai đoạn**: tick việc đã xong, ghi ngày, ghi quyết định quan trọng và nợ kỹ thuật.
> Chi tiết từng giai đoạn: [ALO_ALO_PLAN.md](../ALO_ALO_PLAN.md).

## Trạng thái

| GĐ | Tên | Trạng thái | Ngày xong |
|---|---|---|---|
| — | Khởi tạo repo + template Kiranism (đã dọn Clerk/Sentry/demo) + plan | ✅ Xong | 2026-12-18 |
| 0 | Chuẩn bị máy và chạy template | ✅ Xong | 2026-12-18 |
| 1 | Đổi thương hiệu, điều hướng, khung route | ✅ Xong | 2026-12-18 |
| 2 | Lớp AI server (OpenRouter) + Voice Lab | ✅ Xong | 2026-12-18 |
| 3 | Dữ liệu SQLite + Drizzle, settings, profile | ✅ Xong | 2026-12-18 |
| 4 | Voice Engine client | ✅ Xong | 2026-12-18 |
| 5 | Chill Room + PiP | ✅ Xong | 2026-12-18 |
| 6 | Interview Room | ✅ Xong | 2026-12-18 |
| 7 | IELTS Room | ✅ Xong | 2026-12-18 |
| 8 | Lịch sử, tiến bộ, từ vựng | ✅ Xong | 2026-12-18 |
| 9 | Hoàn thiện | ✅ Xong | 2026-12-18 |
| 10 | (tuỳ chọn) Chấm phát âm | ✅ Xong | 2026-12-18 |
| 11 | (tuỳ chọn) Tauri | ✅ Xong | 2026-12-18 |
| 12 | (mở rộng) Liên kết Anki & Auto Study Sprint | ✅ Xong | 2026-12-18 |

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

### GĐ 1 — Đổi thương hiệu, điều hướng, khung route (2026-12-18)
- Đã làm:
  - Đổi tên app thành **Alo Alo** (`package.json`, metadata ở `layout.tsx`/`dashboard/layout.tsx`, `src/app/icon.svg`, brand header trên `app-sidebar.tsx`, avatar `"Me"` trên header/footer).
  - Thêm bộ icon speaking/voice vào registry `src/components/icons.tsx` (`mic`, `micOff`, `headphones`, `coffee`, `briefcase`, `school`, `history`, `book`, `pip`, `player`, `pause`, `stop`, `flask`...).
  - Cấu trúc lại `src/config/nav-config.ts` (Practice: Chill/Interview/IELTS, Progress: Overview/History/Vocabulary, Settings + Voice Lab dev-only) kèm phím tắt kbar (`c c`, `i i`, `e e`, `d d`, `h h`, `v v`, `s s`).
  - Redirect `/` và `/dashboard` về `/dashboard/chill`; tạo trang placeholder cho Chill, Interview, IELTS, History, Vocabulary, Voice Lab (dev-only) và Settings (`profile`, `ai`, `voice`, giữ `appearance`).
  - Xoá `maintenance`, `FUNDING.yml`, `cta-github.tsx`, `settings/account`, `settings/notifications`, `scripts/cleanup*`, Docker/Vercel files, `docs/deployment.md`, và `Alo_Alo.bundle`.
  - Xác minh `typecheck`, `lint` (0 errors), `build` (23 routes) pass.
- Quyết định:
  - Giữ lại route demo `product`, `users`, `ai-chat` (ẩn khỏi nav) đến GĐ 8 để tham khảo pattern data table.
- Nợ kỹ thuật / để sau:
  - Các trang phòng và settings mới hiện là placeholder, sẽ triển khai dần từ GĐ 2 → GĐ 9.

### GĐ 2 — Lớp AI phía server (OpenRouter) + Voice Lab (2026-12-18)
- Đã làm:
  - Cài `@openrouter/ai-sdk-provider@3.1.0`, `server-only`, `vitest@5.1.2` + `vitest.config.ts` + script `test`.
  - Xây dựng toàn bộ module `src/lib/ai/*` (`env`, `errors`, `openrouter`, `models`, `stt`, `tts`, `llm`, `index`) đều có `import 'server-only'`, API key tuyệt đối chỉ ở server.
  - Tạo 5 route handler (`runtime = 'nodejs'`): `/api/voice/stt`, `/api/voice/tts`, `/api/ai/models`, `/api/ai/health`, `/api/rooms/echo/reply` (dùng API không deprecated của AI SDK v7: `instructions`, `createTextStreamResponse`, `toTextStream`, `Output.object`, `finalStep.providerMetadata`).
  - Viết bộ mã hóa WAV 16 kHz mono phía client (`src/features/voice/lib/wav.ts`) và giao diện Voice Lab (`/dashboard/dev/voice-lab`) test Health, STT, TTS, Echo Stream.
  - Viết 4 file unit test (`wav`, `env`, `models`, `stt-tts` — 8/8 tests pass), xác minh `typecheck`, `lint`, `test`, `build` (28 routes) đều pass.
- Quyết định:
  - Chốt stack mặc định 100% miễn phí (`$0`) đã benchmark thực tế: Chat `nvidia/nemotron-3.5-super-vl:free` (tắt `reasoning` để đạt ~1.1 s), Eval `nvidia/nemotron-3-ultra-550b-a55b:free`, STT `fish-audio/transcribe-2-pro:free` (hỗ trợ `verbose_json` word timestamps, tự lọc `<|speaker:N|>`), TTS `fish-audio/s3-pro:free` (`voice: alloy`, MP3 ~540 ms).
  - `generateStructured` hỗ trợ fallback 2 bước (`Output.object` → JSON-only + `schema.parse`) để ổn định với cả model miễn phí.

### GĐ 3 — Lớp dữ liệu (SQLite + Drizzle), settings, profile (2026-12-18)
- Đã làm:
  - Cài `drizzle-orm@0.45.4`, `@libsql/client@0.18.0`, `drizzle-kit@0.31.11`, thêm `drizzle.config.ts` và script `db:generate`/`db:studio`.
  - Định nghĩa đủ 7 bảng SQLite (`sessions`, `turns`, `evaluations`, `vocab`, `presets`, `settings`, `usage_daily`) trong `src/lib/db/schema.ts`, sinh migration `src/lib/db/migrations/0000_*.sql`, tự tạo `data/` và tự migrate 1 lần qua singleton `getDb()` trong `src/lib/db/client.ts`.
  - Xây lớp Settings (`src/features/settings/api/{types,data,service,queries}.ts` + `/api/settings`) với Zod schema đầy đủ, tự động ghi đè cấu hình env trong `getAiConfig()`.
  - Xây lớp Learner Profile (`src/features/profile/api/*` + `/api/profile`, cache mtime, tự tạo `content/profile.md` từ `profile.example.md`) và kích hoạt trình sửa Markdown trực tiếp ở `/dashboard/settings/profile`.
  - Xây theo dõi sử dụng theo ngày (`src/lib/usage.ts` theo giờ `Asia/Ho_Chi_Minh` + `/api/usage`).
  - Viết unit test tự migrate SQLite + settings + Vietnam date key (5 files / 11 tests pass), xác minh `typecheck`, `lint`, `test`, `build` (31 routes) pass.

### GĐ 4 — Voice Engine phía client (2026-12-18)
- Đã làm:
  - Cài `@ricky0123/vad-react@0.0.37`, `@ricky0123/vad-web@0.0.31`, `onnxruntime-web@1.31.1`; tạo `scripts/copy-vad-assets.mjs` gắn vào `postinstall` copy 5 file VAD + 8 file ONNX WASM vào `public/vad/` (gitignored).
  - Xây state machine thuần (`src/features/voice/engine/{types,machine}.ts`) hỗ trợ lọc ảo giác STT, pause VAD khi không đeo tai nghe, barge-in 300ms khi bật headphones, và gom đoạn `long-turn`.
  - Xây bộ hooks dùng chung (`use-audio-player.ts` có hàng đợi prefetch + AnalyserNode + `stop()` tức thì, `use-mic-level.ts`, `use-vad.ts`, `use-voice-session.ts` hỗ trợ TTS tách câu theo stream, fallback nhập text, đếm ngược timer và HUD độ trễ).
  - Xây bộ UI voice (`voice-orb`, `state-badge`, `live-caption`, `transcript-view`, `mic-button`, `session-toolbar`, `dev-latency-hud`) và tích hợp tab `Conversation (VAD)` với `EchoController` vào Voice Lab.
  - Viết unit tests (`machine`, `metrics`, `sentence-split` — 8 files / 19 tests pass), xác minh `typecheck`, `lint`, `test`, `build` pass.
- Quyết định:
  - Dùng `VoiceOrb` dựa trên theme tokens CSS mượt 60fps (không phụ thuộc Three.js/WebGL) để tránh xung đột React 19 và đảm bảo render ổn định cả khi portal sang cửa sổ nổi Document PiP ở GĐ 5.

### GĐ 5 — Chill Room + cửa sổ nổi Document PiP (2026-12-18)
- Đã làm:
  - Tạo bộ 40 chủ đề Chill Room (`content/chill/topics.json`), `ChillSummarySchema` (Phụ lục C.1) và prompt Chill/Summary (Phụ lục B.1, chèn `<learner_profile>`).
  - Xây API quản lý phiên dùng chung: `/api/sessions` (GET/POST), `/api/sessions/[id]` (GET/PATCH/DELETE), `/api/sessions/[id]/turns` (lưu turn, tùy chọn lưu WAV, cộng `speakingMs` + `usage_daily`), và `/api/recordings/[sessionId]/[file]`.
  - Xây API phòng Chill: `/api/rooms/chill/reply` (kiểm tra giới hạn phút/ngày, stream text) và `/api/rooms/chill/summary` (chấm tóm tắt cuối buổi theo `ChillSummarySchema`, lưu `evaluations`, tự thêm `newWords` vào bảng `vocab`).
  - Xây `ChillController`, hook `useDocumentPip` (portal UI sang cửa sổ nổi 340×220, copy stylesheet + theme class, fallback trình duyệt không hỗ trợ), `ChillMini`, `TopicPicker` ("Surprise me"), `BusyToggle` (tắt hẳn track micro), `ChillSummaryView`, phím tắt `M`/`P`/`Ctrl+Shift+P`, tự kết thúc sau 5 phút im lặng, và hỗ trợ `?mini=1`.
  - Xác minh `typecheck`, `lint` (0 errors, 9 warnings cũ), `test` (19/19 pass), `build` (34 routes) pass.

### GĐ 6 — Interview Room (phỏng vấn kiến thức AI) (2026-12-18)
- Đã làm:
  - Cài `unpdf@3.0.0`, tạo route `/api/uploads/extract-text` trích text CV dạng PDF/TXT/MD (tối đa 15k ký tự, không lưu file gốc).
  - Tạo ngân hàng 8 chủ đề AI/ML (`content/interview/topics.json`) và 3 preset mẫu (`content/interview/presets.json`), cùng API `/api/presets` (+ `[id]`) tự seed.
  - Xây schema Zod (`InterviewConfigSchema`, `QuestionPlanSchema`, `TurnDecisionSchema`, `InterviewReportSchema`), prompts (Phụ lục B.2/C.2) và 3 route `/api/rooms/interview/{plan,turn,evaluate}`.
  - Xây `InterviewController` (giới hạn follow-up theo strictness, lệnh Hint/Skip/Repeat/Slower + nút `"I'm thinking..."`), form cấu hình dùng `useAppForm` (`/dashboard/interview`), phòng phỏng vấn (`/dashboard/interview/session/[id]`), và báo cáo 2 trục Kỹ thuật & Tiếng Anh (`/dashboard/interview/report/[id]`) kèm nút luyện lại câu điểm < 6.
  - Xác minh `typecheck`, `lint` (0 errors, 9 warnings cũ), `test` (19/19 pass), `build` (39 routes) pass.

### GĐ 7 — IELTS Room (2026-12-18)
- Đã làm:
  - Biên soạn mới hoàn toàn ngân hàng đề gốc: 22 chủ đề Part 1 (`content/ielts/part1.json`), 16 cue card Part 2 + câu hỏi Part 3 (`content/ielts/part23.json`) và bộ câu thoại giám khảo trung tính (`content/ielts/examiner.json`).
  - Xây `band.ts` (làm tròn band `.25 → .5`, `.75 → +1`), `test-script.ts` (sinh kịch bản thuần không lặp cue card trong 10 buổi gần nhất), `bank.ts`, prompts Phụ lục B.3/B.4 và schema Phụ lục C.3.
  - Xây 3 API route (`/api/rooms/ielts/{start,turn,evaluate}`): chấm 4 tiêu chí kèm metric khách quan (WPM, pauses ≥ 1s, Part 2 duration), gắn nhãn low-confidence cho Pronunciation, tính band tổng trong `band.ts`, tự lưu `usefulExpressions` vào bảng `vocab`.
  - Xây `IeltsController` (Part 1 giới hạn 5 phút, Part 2 chuẩn bị 60s có ghi chú + nói `long-turn` 2:00 cảnh báo khi còn 15s + rounding-off, Part 3 có follow-up trung tính), lobby chọn Full Mock/Part 1/2/3, phòng thi và báo cáo band chi tiết.
  - Viết unit test `band-and-script.test.ts` (9 files / 22 tests pass), xác minh `typecheck`, `lint` (0 errors, 9 warnings cũ), `test`, `build` (42 routes) pass.

### GĐ 8 — Lịch sử, tiến bộ, sổ từ vựng + xoá code demo (2026-12-18)
- Đã làm:
  - Xây trang **History** (`/dashboard/history`) dùng TanStack Table v9 + `nuqs` + React Query (lọc theo phòng, tiêu đề, khoảng ngày, sắp xếp, phân trang, giữ URL state) và **Session Detail** (`/dashboard/history/[id]`) tái dùng báo cáo Chill/Interview/IELTS kèm phát lại audio ghi âm và nút xoá.
  - Thay toàn bộ **Overview** (`/dashboard/overview`) bằng số liệu SQLite thật (`src/features/progress/api/data.ts`): 5 KPI cards (phút nói tuần này, streak, IELTS band gần nhất, điểm Interview TB, chi phí tháng), 3 biểu đồ Recharts (phút nói 14 ngày theo phòng, đường band IELTS, điểm Interview theo chủ đề) và Top 5 lỗi lặp lại.
  - Xây **Vocabulary** (`/dashboard/vocab` + `/api/vocab`, `/api/vocab/[id]`, `/api/vocab/review`): thêm/sửa/xoá/tìm kiếm từ mới và **chế độ ôn nói câu bằng giọng nói** (thu âm → STT → LLM chấm & gợi ý câu tự nhiên → tăng `reviewCount`).
  - Xoá toàn bộ code demo của template (`products`, `users`, `ai-chat`, `overview` demo, `constants/mock-api*`, `@faker-js/faker`).
  - Xác minh `typecheck`, `lint` (0 errors, 9 warnings cũ), `test` (22/22 pass), `build` (39 routes) pass.

### GĐ 9 — Hoàn thiện: Settings UI, tối ưu độ trễ, phím tắt, tài liệu & launcher (2026-12-18)
- Đã làm:
  - Hoàn thiện đầy đủ 3 trang Settings còn lại:
    - **Models & Voice** (`/dashboard/settings/ai`): chọn model Chat / Eval / STT / TTS từ `/api/ai/models` có tìm kiếm và hiển thị giá (`FREE ($0)` hoặc giá theo 1M token), chọn voice TTS động theo model + nút `Test Voice`, thanh tốc độ nói.
    - **Mic & VAD** (`/dashboard/settings/voice`): liệt kê micro (`enumerateDevices`), thanh đo âm lượng trực tiếp, nút **Calibrate (5s)** đo độ ồn nền phòng và gợi ý ngưỡng VAD, bật/tắt Headphones Barge-in, chỉnh ngưỡng `positiveSpeechThreshold` và `redemptionMs` riêng cho Chill / Interview / IELTS.
    - **General & Data** (`/dashboard/settings/general`): ngôn ngữ nhận xét (`vi`/`en`), giới hạn phút/ngày, tự bắt chuyện Chill Room, bật/tắt lưu file ghi âm WAV (`recordings.keep` nối thẳng vào cả 3 room controllers), nút **Export JSON Backup** (`/api/data/export`), và **Danger Zone** xoá toàn bộ dữ liệu xác nhận 2 bước (`/api/data/reset`).
  - Tối ưu độ trễ & độ ổn định:
    - Nâng cấp `/api/voice/tts` lưu cache đĩa (`data/tts-cache/<sha256>.mp3`) cho các câu thoại cố định của examiner (`X-Alo-Tts-Cache: HIT|MISS`) kết hợp streaming tách câu + prefetch hàng đợi trong `useVoiceSession` / `useAudioPlayer`.
    - Thêm retry backoff cho HTTP `429`/`5xx` trong `src/lib/ai/{stt,tts}.ts` và thông báo lỗi thân thiện bằng tiếng Việt cho mất mạng, micro bị chiếm dụng (`NotReadableError`), không tìm thấy micro (`NotFoundError`), hết credit (`402`), và rate limit (`429`).
  - Phím tắt & Command Palette:
    - Tạo hook dùng chung `useRoomShortcuts` (`M` tắt tiếng AI, `P` tạm dừng/tiếp tục, `Esc` kết thúc có xác nhận, `Ctrl+Shift+P` PiP ở Chill Room) gắn vào cả 3 phòng.
    - Bổ sung nhóm `Quick Actions` vào `kbar` (`Ctrl+K`): Start Chill Room, New AI Technical Interview, Start IELTS Speaking Mock, Review Vocabulary, Configure AI Models & Voice, Calibrate Mic & VAD.
  - Dọn dẹp & tài liệu: xoá helper settings thừa của template, đánh dấu ghi chú lịch sử ở `docs/template/TEMPLATE_AGENTS.md`, viết lại `README.md` cho người dùng cuối, tạo launcher Windows `scripts/start-alo.ps1`.
  - Sửa lỗi SSR hydration của `useDocumentPip` bằng `useSyncExternalStore` phát hiện khi kiểm thử live trên trình duyệt.
  - Xác minh E2E trực tiếp trên trình duyệt qua toàn bộ 11 route + `Ctrl+K` + `/api/ai/health` (0 lỗi console, 0 HTTP error >= 400, không lộ `OPENROUTER_API_KEY` ra client), cùng `typecheck`, `lint`, `test` (22/22 pass), `build` (42 routes) đều pass.
- Nợ kỹ thuật / tuỳ chọn sau này:
  - GĐ 10 (chấm phát âm chuyên sâu bằng audio-capable model / Azure Pronunciation Assessment) và GĐ 11 (vỏ desktop Tauri) để mở khi có nhu cầu.
- Cách test thủ công:
  - Double-click hoặc chạy `powershell -ExecutionPolicy Bypass -File .\scripts\start-alo.ps1`.
  - Vào `/dashboard/settings/ai` bấm `Test Voice`, vào `/dashboard/settings/voice` bấm `Calibrate (5s)`.
  - Thử nói chuyện ở Chill Room (mở `Float PiP`), Interview Room (`Repeat`/`Hint`/`Skip`), và IELTS Room (`Part 2` prep + long-turn).

### GĐ 10 — Chấm phát âm chuyên sâu (2026-12-18)
- Đã làm:
  - Xây interface `PronunciationProvider` + Zod schema `PronunciationResultSchema` (`src/lib/ai/pronunciation/types.ts`) cùng 2 provider server-only:
    - `OpenRouterAudioPronunciationProvider` (`openrouter-audio.ts`): gửi WAV `input_audio` base64 + transcript tới model omni miễn phí mặc định `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` (\$0), chấm từ sai, âm cuối, trọng âm, ngữ điệu.
    - `AzureSpeechPronunciationProvider` (`azure-speech.ts`): cài `microsoft-cognitiveservices-speech-sdk@1.53.0` (`serverExternalPackages` trong `next.config.ts`), hỗ trợ chế độ **unscripted** (IELTS Part 2) và **scripted** (`en-US`, IPA phonemes + prosody) khi cấu hình `AZURE_SPEECH_KEY` + `AZURE_SPEECH_REGION`.
  - Mở rộng `/api/ai/models?kind=audio`, `/api/ai/health` (`azureSpeechConfigured`), `POST /api/voice/pronunciation` (nhận WAV trực tiếp cho Voice Lab hoặc `{ sessionId }` chấm lại báo cáo IELTS).
  - Tích hợp chấm phát âm vào `/api/rooms/ielts/evaluate` (tự chọn WAV lượt nói dài nhất ưu tiên Part 2, nâng `criteria.pronunciation.confidence` từ `low` lên `medium`/`high`, tính lại `overallBand` qua `applyPronunciationToIeltsReport`, tự dọn WAV tạm nếu `recordings.keep = false`).
  - Bổ sung tab **Pronunciation** trong `IeltsReportView` (và `History Detail`): highlight các từ phát âm sai, bấm vào từng từ nghe phát âm chuẩn qua TTS (cache đĩa), hiển thị điểm Accuracy/Fluency/Prosody + Ending Sounds / Word Stress / Intonation; thêm mục **Pronunciation Assessment** ở **Settings → Models & Voice** và nút **Assess Pronunciation** ở **Voice Lab**.
  - Viết 5 unit tests mới (`src/lib/ai/__tests__/pronunciation.test.ts` — tổng 10 files / 27 tests pass), xác minh `typecheck`, `lint` (0 errors, chỉ còn 9 warnings gốc của template), `test`, `build` (43 routes), và kiểm thử live trên trình duyệt (0 lỗi console, 0 HTTP error).
- Cách test thủ công:
  - Vào `/dashboard/dev/voice-lab` → tab `Manual STT / TTS / Stream` → ghi âm 1 câu tiếng Anh → bấm **Assess Pronunciation** → bấm vào các từ được highlight để nghe phát âm chuẩn.
  - Làm 1 bài IELTS `Part 2 Cue Card Drill` → mở tab **Pronunciation** trong báo cáo kết quả.

### GĐ 11 — Vỏ desktop Tauri v2 trên Windows (2026-12-18)
- Đã làm:
  - Tạo route không sidebar/header `/mini` (`src/app/mini/page.tsx`), chuyển hướng `/dashboard/chill?mini=1` → `/mini`, và nâng cấp `ChillMini` có nút `Start Speaking` khi `idle` + thanh kéo cửa sổ `data-tauri-drag-region` + gợi ý `Ctrl+Alt+Space` khi chạy trong Tauri.
  - Tạo cầu nối `useTauriBridge` (`src/features/voice/hooks/use-tauri-bridge.ts`, chỉ kích hoạt khi `'__TAURI_INTERNALS__' in window`, hoàn toàn không ảnh hưởng trình duyệt thường) nhận event `alo:toggle-listen` để tự `start` / `resume` / `pause`, kèm unit test (`tauri-bridge.test.ts` — tổng 11 files / 29 tests pass).
  - Khởi tạo dự án Tauri v2 mỏng tại `desktop/src-tauri/` (`Cargo.toml`, `tauri.conf.json`, `capabilities/default.json` cấp quyền tối thiểu cho `http://localhost:3000/*`, `lib.rs` + `main.rs`, trang chờ kết nối `desktop/dist/index.html`) tích hợp đủ 4 plugin:
    - `tauri-plugin-global-shortcut` (`Ctrl+Alt+Space` toàn hệ thống Windows)
    - System Tray (`Show / Hide`, `Toggle Listening`, `Open Full Dashboard`, `Autostart with Windows`, `Quit`; đóng `X` thu gọn xuống khay)
    - `tauri-plugin-autostart` + `tauri-plugin-window-state` + `tauri-plugin-opener`
  - Viết script `scripts/generate-desktop-icons.mjs` tạo bộ icon PNG/ICO nhận diện Alo Alo và launcher một cú nhấp `scripts/start-alo-desktop.ps1`.
  - Biên dịch thành công bản release Windows `desktop/src-tauri/target/release/alo-alo-desktop.exe` bằng `cargo build --release` (0 lỗi, 0 warning), xác minh đầy đủ `typecheck`, `lint`, `test` (29/29 pass), `build` (44 routes) và kiểm thử `/mini` trên trình duyệt.
- Cách test thủ công:
  - Chạy `powershell -ExecutionPolicy Bypass -File .\scripts\start-alo-desktop.ps1` → cửa sổ nổi Alo Alo hiện trên cùng góc màn hình, thử bấm `Ctrl+Alt+Space` từ VS Code/Chrome và chuột phải biểu tượng trên System Tray.

### GĐ 12 — Liên kết Anki & Auto Study Sprint (15 phút / 30 thẻ) (2026-12-18)
- Đã làm:
  - Xây client AnkiConnect v6 ở server (`src/lib/anki/client.ts` + `scheduler.ts`) cùng 5 route handler (`runtime = 'nodejs'`): `/api/anki/{status,sprint,answer,media,push-vocab}` (gọi cục bộ `http://127.0.0.1:8765`, không lỗi CORS, hỗ trợ phát lại audio `[sound:...]` gốc trong thẻ Anki hoặc fallback sang TTS cache).
  - Mở rộng `AppSettingsSchema` thêm nhóm `anki.*` (`enabled`, `url`, `deck`, `filter`, `intervalMinutes` mặc định 15, `cardsPerSprint` mặc định 30, `strictMode`, `autoPlayAudio`, `activeHoursStart/End`, `pushModel/Front/Back`) và trang **Settings → Anki** (`/dashboard/settings/anki`) kèm hướng dẫn 3 bước cài AnkiConnect (`2055492159`).
  - Xây giao diện **Anki Study Sprint** (`anki-sprint-runner.tsx`) chạy ở cả `/dashboard/anki` lẫn route không sidebar `/anki-sprint`: phím tắt nhanh `Space` lật thẻ, `1/2/3/4` đồng bộ trực tiếp `answerCards` về Anki (`Again` tự lặp lại cuối đợt), `R` nghe lại phát âm, nút **Speak** nói câu dùng từ đó để AI chấm ngay trên thẻ, nút **Snooze 5m** (ẩn khi bật **Strict Mode**).
  - Bổ sung nút **Push to Anki** (kèm file MP3 TTS nhúng qua `storeMediaFile`) trong **Vocabulary** (`/dashboard/vocab`) và tab **Pronunciation** của báo cáo IELTS.
  - Bổ sung bộ hẹn giờ tự động cả trên **Web** (`AnkiWebScheduler`) lẫn **Tauri v2 Desktop** (`desktop/src-tauri/src/lib.rs`: thread nền tự đọc cài đặt mỗi 20s, tới chu kỳ tự mở rộng cửa sổ `480×580` `alwaysOnTop` vào `/anki-sprint`, hoàn thành tự thu về Mini/Tray; thêm menu `Start Anki Sprint Now` và `Pause Anki Auto-Sprint` trên System Tray).
  - Cập nhật `scripts/start-alo-desktop.ps1` tự đóng phiên bản desktop cũ khi chạy `-Build` để build lại `.exe` không bị Windows khoá file.
  - Viết 6 unit tests mới (`src/lib/anki/__tests__/anki.test.ts` — tổng 12 files / 35 tests pass), `cargo check --release` (0 lỗi, 0 warning), `typecheck`, `lint`, `build` (52 routes) đều pass.
- Cách test thủ công:
  - Chạy `powershell -ExecutionPolicy Bypass -File .\scripts\start-alo-desktop.ps1 -Build` để cập nhật binary desktop mới.
  - Mở Anki Desktop (đã cài AnkiConnect `2055492159`) → vào **Settings → Anki** chọn Deck, bật **Auto Study Sprint** (15m / 30 cards) → thử bấm **Start Anki Sprint Now** từ System Tray hoặc `/dashboard/anki`.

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
| Chat (hội thoại) | `nvidia/nemotron-3.5-super-vl:free` | \$0, ~1.17s khi tắt reasoning, 1M context |
| Eval (chấm điểm) | `nvidia/nemotron-3-ultra-550b-a55b:free` | \$0, 550B MoE, nhận xét tiếng Việt chặt chẽ |
| STT | `fish-audio/transcribe-2-pro:free` | \$0, hỗ trợ `verbose_json` word timestamps |
| TTS + voice | `fish-audio/s3-pro:free` / `alloy` | \$0, trả MP3 trực tiếp (~540ms) |
| Pronunciation (Audio) | `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free` | \$0, nhận WAV `input_audio` (hoặc tự chuyển sang Azure Speech nếu cấu hình key) |
