# ALO_ALO_PLAN.md — Kế hoạch xây dựng Alo_Alo từ đầu tới cuối

> **Dành cho:** Antigravity Agent (và bất kỳ coding agent nào), cùng chủ dự án.
> **Repo:** https://github.com/taamnguyeen04/Alo_Alo, thư mục local `D:\Alo_Alo` (Windows).
> **Luật bắt buộc:** [AGENTS.md](./AGENTS.md). **Tiến độ:** [docs/PROGRESS.md](./docs/PROGRESS.md).
> **Phiên bản plan:** 1.0 (18/12/2026)

---

## Mục lục

- [0. Cách dùng file này với Antigravity](#0-cách-dùng-file-này-với-antigravity)
- [1. Sản phẩm](#1-sản-phẩm)
- [2. Kiến trúc](#2-kiến-trúc)
- [3. Lộ trình tổng quan](#3-lộ-trình-tổng-quan)
- [GĐ 0 — Chuẩn bị máy và chạy template](#gđ-0--chuẩn-bị-máy-và-chạy-template)
- [GĐ 1 — Đổi thương hiệu, điều hướng, khung route](#gđ-1--đổi-thương-hiệu-điều-hướng-khung-route)
- [GĐ 2 — Lớp AI phía server (OpenRouter) + Voice Lab](#gđ-2--lớp-ai-phía-server-openrouter--voice-lab)
- [GĐ 3 — Lớp dữ liệu (SQLite + Drizzle), settings, profile](#gđ-3--lớp-dữ-liệu-sqlite--drizzle-settings-profile)
- [GĐ 4 — Voice Engine phía client](#gđ-4--voice-engine-phía-client)
- [GĐ 5 — Chill Room + cửa sổ nổi PiP](#gđ-5--chill-room--cửa-sổ-nổi-pip)
- [GĐ 6 — Interview Room (phỏng vấn kiến thức AI)](#gđ-6--interview-room-phỏng-vấn-kiến-thức-ai)
- [GĐ 7 — IELTS Room](#gđ-7--ielts-room)
- [GĐ 8 — Lịch sử, tiến bộ, sổ từ vựng](#gđ-8--lịch-sử-tiến-bộ-sổ-từ-vựng)
- [GĐ 9 — Hoàn thiện: settings UI, độ trễ, phím tắt, dọn template](#gđ-9--hoàn-thiện-settings-ui-độ-trễ-phím-tắt-dọn-template)
- [GĐ 10 (tuỳ chọn) — Chấm phát âm](#gđ-10-tuỳ-chọn--chấm-phát-âm)
- [GĐ 11 (tuỳ chọn) — Vỏ desktop Tauri](#gđ-11-tuỳ-chọn--vỏ-desktop-tauri)
- [Phụ lục A — OpenRouter API cheat sheet](#phụ-lục-a--openrouter-api-cheat-sheet)
- [Phụ lục B — System prompt mẫu](#phụ-lục-b--system-prompt-mẫu)
- [Phụ lục C — Zod schema đánh giá](#phụ-lục-c--zod-schema-đánh-giá)
- [Phụ lục D — Repo tham khảo: lấy gì ở đâu](#phụ-lục-d--repo-tham-khảo-lấy-gì-ở-đâu)
- [Phụ lục E — Xử lý sự cố thường gặp](#phụ-lục-e--xử-lý-sự-cố-thường-gặp)

---

## 0. Cách dùng file này với Antigravity

### 0.1 Mở dự án

1. Clone repo về `D:\Alo_Alo` (xem GĐ 0).
2. Trong Antigravity: **Open Folder → `D:\Alo_Alo`**.
3. Antigravity tự nạp `AGENTS.md` ở gốc workspace làm rule. Workflow nằm trong `.agents/workflows/`:
   - `/next-phase`: làm giai đoạn tiếp theo chưa xong trong `docs/PROGRESS.md`.
   - `/verify`: chạy toàn bộ kiểm tra chất lượng.
4. Thư mục `.agents/skills/` là skill có sẵn của template (Next.js best practices, TanStack Query/Form, web design guidelines). Cứ để nguyên, agent sẽ tự dùng khi phù hợp.

### 0.2 Quy trình mỗi giai đoạn

1. Mở **conversation mới** trong Agent Manager. Mỗi giai đoạn một conversation để context sạch.
2. Chọn chế độ **Planning** (không dùng Fast) cho các giai đoạn lớn.
3. Dán **prompt của giai đoạn** (cuối mỗi mục GĐ có khối "Prompt cho Antigravity"), hoặc gõ `/next-phase`.
4. Đọc Implementation Plan agent đưa ra. Sửa nếu cần, rồi **Approve**.
5. Khi agent báo xong: tự test theo **Checklist nghiệm thu** của giai đoạn.
6. Agent cập nhật `docs/PROGRESS.md`, commit, `git push`.

> Mẹo: bật chế độ yêu cầu xác nhận trước khi agent chạy lệnh terminal có tính phá huỷ (xoá file, `git reset`, `git push --force`).

### 0.3 Prompt mở đầu (dán ở conversation đầu tiên, một lần)

```text
Bạn là kỹ sư full-stack senior làm dự án cá nhân "Alo_Alo" — web app luyện nói tiếng Anh
chạy local trên Windows (D:\Alo_Alo). Trước khi làm bất cứ điều gì:
1) Đọc AGENTS.md (luật bắt buộc), ALO_ALO_PLAN.md (kế hoạch), docs/PROGRESS.md (tiến độ).
2) Đọc lướt docs/template/TEMPLATE_AGENTS.md để hiểu quy ước của template Next.js/shadcn.
3) Tóm tắt lại cho tôi bằng tiếng Việt: kiến trúc, 3 phòng, các giai đoạn, và giai đoạn kế tiếp cần làm.
Chưa viết code ở bước này. Sau khi tôi xác nhận, ta bắt đầu GĐ 0.
```

---

## 1. Sản phẩm

### 1.1 Người dùng và mục tiêu

- **Một người dùng duy nhất**: chủ repo, người Việt, đang học AI/ML, muốn:
  1. Đạt band IELTS Speaking mục tiêu.
  2. Trả lời phỏng vấn kỹ thuật AI bằng tiếng Anh trôi chảy.
  3. Có phản xạ nói hằng ngày mà không cần "ngồi học".
- **Chạy local**: `bun dev` hoặc `bun run start` ở `http://localhost:3000`. Không đăng nhập, không deploy public.
- **Chi phí do người dùng tự trả** qua OpenRouter, nên phải có giới hạn phút/ngày và hiển thị chi phí ước tính.

### 1.2 Ba phòng

#### Phòng 1 — IELTS Room (`/dashboard/ielts`)

- **Mock test đầy đủ**:
  - Part 1: 4–5 phút, khoảng 3 chủ đề quen thuộc.
  - Part 2: cue card, **1 phút chuẩn bị** (có ô ghi chú), nói **tối đa 2 phút**, sau đó 1–2 câu hỏi kết.
  - Part 3: 4–5 phút thảo luận, liên quan chủ đề Part 2.
- **Luyện từng Part** riêng lẻ.
- Giám khảo AI trung tính: **không nhận xét trong lúc thi**, giữ đúng thời lượng.
- Kết thúc bài: báo cáo band 4 tiêu chí (Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, Pronunciation), trích dẫn bằng chứng từ transcript, transcript đã sửa lỗi, gợi ý nâng band, từ vựng nên học. Ghi rõ đây là **ước lượng của AI**.

#### Phòng 2 — Interview Room (`/dashboard/interview`): phỏng vấn kiến thức AI

- **Màn hình cấu hình** (lưu thành preset):
  - Chủ đề (chọn nhiều): ML fundamentals, Deep Learning, NLP & LLMs, RAG & Agents, Computer Vision, MLOps & Deployment, Python & Math for ML, Data Engineering for ML.
  - Cấp độ: Intern / Junior / Mid / Senior.
  - Kiểu câu hỏi: concept (lý thuyết) / practical (tình huống) / system design / behavioral (kinh nghiệm dự án).
  - Số câu (3–15), thời lượng mục tiêu.
  - Độ khắt khe: `friendly` (gợi ý khi bí) / `standard` / `strict` (hỏi vặn liên tục).
  - Nội dung riêng: dán JD, upload CV (PDF/TXT/MD), dán ghi chú đang học. AI hỏi xoáy vào đó.
  - Ngôn ngữ nhận xét: Tiếng Việt / English.
- **Trong phòng**:
  - AI hỏi rồi **hỏi đào sâu** dựa trên câu trả lời.
  - Nút: Gợi ý, Bỏ qua, Nhắc lại câu hỏi, Nói chậm lại.
- **Báo cáo** chấm **2 trục riêng**:
  - Kiến thức: đúng/thiếu ý chính, câu trả lời mẫu.
  - Tiếng Anh: trôi chảy, thuật ngữ, câu diễn đạt tự nhiên hơn.

#### Phòng 3 — Chill Room (`/dashboard/chill`): nói chuyện phiếm, luyện phản xạ

- **Rảnh tay**: VAD tự phát hiện khi nói xong, không cần bấm nút.
- **Cửa sổ nổi luôn ở trên cùng** (Document Picture-in-Picture API), hỗ trợ trên Chrome/Edge 116+. Cửa sổ chỉ gồm orb, câu phụ đề cuối, nút Tạm dừng / Tắt tiếng / Kết thúc.
- **Tính cách AI**: câu ngắn, hỏi lại nhanh, chủ đề đời thường. **Không sửa lỗi giữa chừng.**
- Công tắc **"Đang bận"**: ngừng nghe, mic tắt.
- Tuỳ chọn **AI tự bắt chuyện** sau N phút im lặng (mặc định tắt).
- **Tóm tắt cuối buổi**: 3–5 lỗi hay gặp + câu nói tự nhiên hơn + từ mới, tự lưu vào sổ từ vựng.

### 1.3 Ngoài phạm vi (không làm)

Đăng nhập, nhiều người dùng, deploy public, app mobile, thanh toán, voice-to-voice realtime (OpenAI Realtime/Gemini Live). Realtime có thể cân nhắc sau GĐ 11.

---

## 2. Kiến trúc

### 2.1 Sơ đồ tổng

```
┌──────────────────────────── Trình duyệt (Chrome/Edge) ────────────────────────────┐
│  Room UI (IELTS / Interview / Chill)                                              │
│     │  uses                                                                       │
│  RoomController (logic từng phòng, chạy client)  ◄────────►  Voice Engine         │
│     │ fetch                                              (VAD, recorder, player,  │
│     ▼                                                     state machine, metrics) │
└─────┼──────────────────────────────────────────────────────────┬──────────────────┘
      │ /api/rooms/<room>/*                                       │ /api/voice/stt, /api/voice/tts
┌─────▼──────────────────────────── Next.js server (localhost) ──▼──────────────────┐
│  Route handlers (runtime: nodejs)                                                 │
│     │                                                                             │
│  src/lib/ai/*  ── fetch ──► OpenRouter: /chat/completions (qua AI SDK provider)   │
│     │                        /audio/transcriptions   /audio/speech   /models      │
│  src/lib/db/*  ── libsql ──► data/alo.db (SQLite file)                            │
│  content/*.json (ngân hàng câu hỏi, preset, profile.md)                           │
└───────────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 Vòng đời một lượt nói (turn)

```
listening ──(VAD onSpeechStart)──► userSpeaking ──(VAD onSpeechEnd: Float32Array 16kHz)──►
transcribing (encodeWAV → POST /api/voice/stt) ──► thinking (controller.onUserTurn(text)) ──►
speaking (POST /api/voice/tts → phát mp3) ──(audio ended)──► listening
```

**Ngân sách độ trễ** (từ lúc người dùng ngừng nói đến lúc AI bắt đầu phát tiếng):

| Bước | Mục tiêu |
|---|---|
| VAD xác nhận ngừng nói (`redemptionMs`) | 600–1000 ms (chill), dài hơn cho interview |
| STT | ≤ 1.0 s cho câu < 15 s |
| LLM (token đầu tiên) | ≤ 0.8 s |
| TTS (câu đầu tiên) | ≤ 0.8 s |
| **Tổng** | **≤ 2.5–3.0 s**. GĐ 9 tối ưu bằng cách TTS theo từng câu |

### 2.3 RoomController: interface trung tâm

Voice Engine không biết gì về IELTS hay phỏng vấn. Mỗi phòng cài một controller:

```ts
// src/features/voice/engine/types.ts
export type ListenMode =
  | 'turn'       // nói xong một câu là kết thúc lượt (chill, interview, IELTS Part 1/3)
  | 'long-turn'  // ghép nhiều đoạn VAD đến khi hết giờ hoặc bấm Xong (IELTS Part 2)
  | 'none';      // không nghe (đang đọc cue card, đang chờ…)

export interface AssistantReply {
  text: string | AsyncIterable<string>; // string, hoặc stream text từ server
  listenMode: ListenMode;               // sau khi AI nói xong thì nghe theo kiểu nào
  timerMs?: number;                     // ví dụ Part 2: 60_000 chuẩn bị, rồi 120_000 nói
  ui?: Record<string, unknown>;         // dữ liệu phụ cho UI (cue card, số câu hỏi…)
  endSession?: boolean;
}

export interface UserTurn {
  text: string;
  audio?: Blob;                         // WAV, giữ lại nếu bật lưu ghi âm
  metrics: { speechMs: number; wordCount: number; wpm: number; longPauses: number };
}

export interface RoomController {
  start(): Promise<AssistantReply>;
  onUserTurn(turn: UserTurn): Promise<AssistantReply>;
  onTimer?(event: 'prep-ended' | 'speak-ended'): Promise<AssistantReply>;
  onCommand?(cmd: 'hint' | 'skip' | 'repeat' | 'slower'): Promise<AssistantReply>;
  finish(): Promise<{ sessionId: string }>; // gọi evaluate, lưu DB, trả id để mở trang báo cáo
}
```

### 2.4 Hai kiểu endpoint phòng

- **Chill**: hội thoại tự do. `POST /api/rooms/chill/reply` trả **text stream** (`streamText(...).toTextStreamResponse()`). Client đọc stream, cắt theo câu, TTS từng câu (GĐ 9).
- **Interview, IELTS**: cần quyết định có cấu trúc. `POST /api/rooms/<room>/turn` trả **JSON đã validate bằng Zod** (ví dụ `{ action, say, ... }`).
  - IELTS phần lớn là **kịch bản cố định** (câu hỏi lấy từ ngân hàng). Chỉ gọi LLM cho câu hỏi đào sâu Part 3 và câu chuyển tiếp, nên rẻ và nhanh.

### 2.5 Biến môi trường

Đặt trong `.env.local` (gitignored). Mẫu nằm trong `env.example.txt`:

```ini
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_CHAT_MODEL=            # model hội thoại nhanh/rẻ (chill, interview, IELTS turn)
OPENROUTER_EVAL_MODEL=            # model mạnh hơn để chấm điểm (có thể trùng CHAT)
OPENROUTER_STT_MODEL=openai/whisper-1
OPENROUTER_TTS_MODEL=openai/gpt-4o-mini-tts-2025-12-15
OPENROUTER_TTS_VOICE=alloy
DATABASE_URL=file:./data/alo.db
APP_DAILY_LIMIT_MINUTES=60
APP_KEEP_RECORDINGS=false
```

> Slug model thay đổi theo thời gian. **Agent phải gọi API list model** (Phụ lục A) để xác nhận trước khi đặt mặc định. Settings trong DB (GĐ 3) ghi đè env.

---

## 3. Lộ trình tổng quan

| GĐ | Tên | Kết quả dùng được ngay |
|---|---|---|
| 0 | Chuẩn bị máy, chạy template | `bun dev` chạy, repo tham khảo đã clone |
| 1 | Đổi thương hiệu, điều hướng | Sidebar có 3 phòng + History + Settings (trang placeholder) |
| 2 | Lớp AI server + Voice Lab | Trang `/dashboard/dev/voice-lab`: thu âm → chữ, gõ chữ → nghe |
| 3 | Dữ liệu SQLite + settings + profile | DB tự migrate, lưu settings, `profile.md` được nạp |
| 4 | Voice Engine client | Nói chuyện được với bot "echo persona" trong Voice Lab |
| 5 | **Chill Room + PiP** | Dùng hằng ngày được |
| 6 | Interview Room | Phỏng vấn AI có cấu hình, preset, báo cáo |
| 7 | IELTS Room | Mock test đủ 3 part + band report |
| 8 | Lịch sử, tiến bộ, từ vựng | Xem lại buổi cũ, biểu đồ, sổ từ |
| 9 | Hoàn thiện | Độ trễ thấp hơn, phím tắt, dọn template |
| 10 | (tuỳ chọn) Chấm phát âm | Điểm phát âm đáng tin hơn |
| 11 | (tuỳ chọn) Tauri | App desktop có phím tắt toàn hệ thống |

**Thứ tự có chủ ý:** Chill làm trước vì đơn giản nhất và dùng được hằng ngày. Engine giọng nói được "mài" ở Chill rồi mới dùng cho Interview/IELTS.

---

## GĐ 0 — Chuẩn bị máy và chạy template

### Mục tiêu
Máy Windows có đủ công cụ, repo chạy được, repo tham khảo đã clone vào `references/`.

### Việc cần làm (người dùng làm cùng agent)

1. **Cài công cụ** (PowerShell):
   ```powershell
   node -v        # cần >= 22 (repo có .nvmrc = 22)
   git --version
   # Bun (package manager của template):
   powershell -c "irm bun.sh/install.ps1 | iex"
   bun -v
   ```
2. **Lấy code về `D:\Alo_Alo`**:
   ```powershell
   cd D:\
   git clone https://github.com/taamnguyeen04/Alo_Alo.git Alo_Alo
   cd D:\Alo_Alo
   ```
3. **Cài dependency và chạy thử**:
   ```powershell
   bun install
   copy env.example.txt .env.local
   bun dev
   ```
   Mở http://localhost:3000. Phải thấy dashboard (Overview, Product, Users, AI Chat demo, Settings).
4. **Clone repo tham khảo** vào `references/` (gitignored):
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\setup-references.ps1
   ```
5. **Lấy OpenRouter API key** tại openrouter.ai, điền `OPENROUTER_API_KEY` vào `.env.local`. **Đặt giới hạn chi tiêu cho key** trong trang quản lý key của OpenRouter.
6. Agent chạy `bun run typecheck` và `bun run build` để xác nhận nền sạch.

### Checklist nghiệm thu
- [ ] `bun dev` chạy, dashboard hiển thị, đổi theme sáng/tối được.
- [ ] `references/` có các repo trong Phụ lục D.
- [ ] `.env.local` tồn tại, **không** xuất hiện trong `git status`.
- [ ] `bun run build` pass trên máy Windows.

### Prompt cho Antigravity
```text
Thực hiện GĐ 0 trong ALO_ALO_PLAN.md. Kiểm tra phiên bản node/bun/git, chạy bun install,
tạo .env.local từ env.example.txt (KHÔNG tự điền key — hỏi tôi), chạy scripts\setup-references.ps1,
rồi bun run typecheck + bun run build. Báo cáo kết quả và lỗi nếu có. Tick GĐ 0 trong
docs/PROGRESS.md, commit "chore: phase 0 setup verified" nếu có thay đổi, rồi git push.
```

---

## GĐ 1 — Đổi thương hiệu, điều hướng, khung route

### Mục tiêu
App mang tên **Alo Alo**, sidebar có đúng cấu trúc, mọi route đích tồn tại (placeholder).

### Việc cần làm

1. **Tên và metadata**:
   - `package.json` → `"name": "alo-alo"`, bỏ field `author` của template.
   - `src/app/layout.tsx` và `src/app/dashboard/layout.tsx`: thay metadata "Shadcn Dashboard - …" bằng title "Alo Alo", description "Personal English speaking coach".
   - Favicon/logo đơn giản: chữ "A" trong vòng tròn, hoặc icon micro (`src/app/favicon.ico` + `Icons.logo`).
   - `SidebarHeader` trong `app-sidebar.tsx` đang trống (OrgSwitcher đã bị gỡ khi dọn Clerk). Thêm logo + chữ "Alo Alo", thu gọn còn logo khi sidebar ở chế độ icon.
   - Xoá `src/app/maintenance/` nếu không dùng. Xoá `.github/FUNDING.yml`.
2. **Icons**: thêm vào `src/components/icons.tsx` (import từ `@tabler/icons-react`):
   `mic` (IconMicrophone), `micOff` (IconMicrophoneOff), `headphones` (IconHeadphones), `coffee` (IconCoffee), `briefcase` (IconBriefcase), `school` (IconSchool), `history` (IconHistory), `book` (IconBook), `pip` (IconPictureInPicture), `player` (IconPlayerPlay), `pause` (IconPlayerPause), `stop` (IconPlayerStop), `flask` (IconFlask).
3. **`src/config/nav-config.ts`**, viết lại thành:
   ```
   Practice:  Chill Room (/dashboard/chill, coffee, phím tắt c c)
              Interview Room (/dashboard/interview, briefcase, i i)
              IELTS Room (/dashboard/ielts, school, e e)
   Progress:  Overview (/dashboard/overview, dashboard, d d)
              History (/dashboard/history, history, h h)
              Vocabulary (/dashboard/vocab, book, v v)
   (nhóm cuối) Settings (/dashboard/settings, settings, s s)
              Voice Lab (/dashboard/dev/voice-lab, flask) — chỉ hiện khi NODE_ENV=development
   ```
   - Xoá item "Login", "Product", "Users", "AI Chat" **khỏi nav**. Chưa xoá code của chúng, vì GĐ 8 còn tham khảo pattern data table.
   - Bỏ phần chú thích RBAC/Clerk trong file.
4. **Trang placeholder**, mỗi trang dùng `PageContainer` với `pageTitle` và `pageDescription`:
   - `src/app/dashboard/chill/page.tsx`
   - `src/app/dashboard/interview/page.tsx`
   - `src/app/dashboard/ielts/page.tsx`
   - `src/app/dashboard/history/page.tsx`
   - `src/app/dashboard/vocab/page.tsx`
   - `src/app/dashboard/dev/voice-lab/page.tsx` (trả `notFound()` khi production)
5. **Trang chủ**: `src/app/page.tsx` và `src/app/dashboard/page.tsx` redirect về `/dashboard/chill`.
6. **Header**: bỏ `cta-github.tsx` khỏi header. `user-nav.tsx` chỉ hiển thị avatar chữ "Me" + link Settings.
7. **Settings**: giữ `appearance`. Đổi `profile` thành nơi chỉnh `profile.md` (làm ở GĐ 3, giờ để placeholder). Xoá `account` và `notifications` (trang + component + nav trong `settings-nav.tsx`). Thêm placeholder `settings/ai` (Models & Voice) và `settings/voice` (Mic & VAD).
8. **Kbar** (Cmd/Ctrl+K): tự lấy từ nav-config. Kiểm tra các action mới hoạt động.
9. Xoá `scripts/cleanup.js` và `scripts/cleanup-templates/`, xoá script `cleanup` trong `package.json`.
   - **Không** chạy `cleanup ai-chat`, vì nó gỡ luôn package `ai` và `@ai-sdk/react` mà ta cần.
10. Giữ `.vscode/`. Xoá `Dockerfile`, `Dockerfile.bun`, `.dockerignore`, `.vercelignore`, `docs/deployment.md` (không deploy).

### Checklist nghiệm thu
- [ ] Sidebar đúng thứ tự, icon đúng, phím tắt `c c`, `i i`, `e e`… hoạt động.
- [ ] Mọi route mở được, không 404. Truy cập `/dashboard/product` vẫn chạy (chưa xoá code) nhưng không có trên nav.
- [ ] Không còn chữ "Clerk", "Sentry", "Shadcn Dashboard" trên UI và trong metadata.
- [ ] typecheck, lint, build pass.

### Prompt cho Antigravity
```text
Thực hiện GĐ 1 trong ALO_ALO_PLAN.md (đổi thương hiệu, nav, route placeholder, dọn settings,
xoá script cleanup). Tuân thủ AGENTS.md: icon chỉ qua registry, page header qua PageContainer.
Lập Implementation Plan trước, chờ tôi duyệt. Xong thì chạy /verify, cập nhật docs/PROGRESS.md,
commit theo từng nhóm thay đổi và git push.
```

---

## GĐ 2 — Lớp AI phía server (OpenRouter) + Voice Lab

### Mục tiêu
Có module `src/lib/ai/` gọi được STT, TTS, LLM qua OpenRouter, có test, và một trang dev để thử tay.

### Cài đặt
```powershell
bun add @openrouter/ai-sdk-provider
bun add -d vitest
```
- Kiểm tra `@openrouter/ai-sdk-provider` bản mới tương thích `ai@^7` (repo đang dùng `ai` 7.x, Node ≥ 22). Nếu lệch peer dependency thì chọn đúng dòng phiên bản theo README của provider.
- Thêm script `"test": "vitest run"` và `vitest.config.ts` (alias `@` → `src`).

### File cần tạo

```
src/lib/ai/
  env.ts          # Zod parse process.env (server-only). Export getAiConfig() gộp env + settings DB (GĐ 3)
  openrouter.ts   # createOpenRouter({ apiKey, headers: { 'HTTP-Referer': 'http://localhost:3000', 'X-Title': 'Alo_Alo' } })
  llm.ts          # chatModel(), evalModel(); helper generateStructured(schema, prompt) và streamChat(...)
  stt.ts          # transcribe(wav: ArrayBuffer, opts) → { text, words?, segments?, durationSec?, costUsd? }
  tts.ts          # synthesize(text, opts) → Response (stream mp3)
  models.ts       # listModels(kind: 'chat' | 'stt' | 'tts') có cache 10 phút
  errors.ts       # class AiError { code, status, message } + map lỗi OpenRouter
  index.ts        # chỉ re-export các hàm public
src/app/api/voice/stt/route.ts
src/app/api/voice/tts/route.ts
src/app/api/ai/models/route.ts
src/app/api/ai/health/route.ts     # GET: kiểm tra key có hoạt động (gọi rẻ nhất có thể)
src/app/dashboard/dev/voice-lab/page.tsx + src/features/voice-lab/components/*
```

Mọi file trong `src/lib/ai/` bắt đầu bằng `import 'server-only';`.

### Chi tiết kỹ thuật

**`env.ts`**
```ts
import 'server-only';
import { z } from 'zod';

const EnvSchema = z.object({
  OPENROUTER_API_KEY: z.string().min(10, 'Thiếu OPENROUTER_API_KEY trong .env.local'),
  OPENROUTER_CHAT_MODEL: z.string().min(1),
  OPENROUTER_EVAL_MODEL: z.string().optional(),
  OPENROUTER_STT_MODEL: z.string().default('openai/whisper-1'),
  OPENROUTER_TTS_MODEL: z.string().min(1),
  OPENROUTER_TTS_VOICE: z.string().min(1),
  DATABASE_URL: z.string().default('file:./data/alo.db'),
  APP_DAILY_LIMIT_MINUTES: z.coerce.number().int().positive().default(60),
  APP_KEEP_RECORDINGS: z.enum(['true', 'false']).default('false').transform((v) => v === 'true')
});
export const env = EnvSchema.parse(process.env);
```

**`stt.ts`**: gọi thẳng REST, vì AI SDK không bao endpoint này của OpenRouter.
```ts
const res = await fetch('https://openrouter.ai/api/v1/audio/transcriptions', {
  method: 'POST',
  headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    model,                                            // settings > env
    input_audio: { data: base64Wav, format: 'wav' },  // base64 thuần, KHÔNG phải data URI
    language: 'en',
    temperature: 0,
    ...(withTimestamps
      ? { response_format: 'verbose_json', timestamp_granularities: ['word', 'segment'] }
      : {})
  }),
  signal: AbortSignal.timeout(60_000)
});
// Response: { text, usage?: { seconds, cost, ... }, words?, segments?, duration? }
```
- `verbose_json` + timestamp từng từ **chỉ một số model hỗ trợ** (ví dụ `openai/whisper-1`; `openai/gpt-4o-transcribe` thì từ chối `verbose_json`). Nếu model không hỗ trợ: tự fallback về `json` và tính metric từ thời lượng VAD.
- Upstream timeout khoảng 60 s mỗi request. Bản ghi dài hơn (hiếm) thì cắt nhỏ.

**`tts.ts`**
```ts
const res = await fetch('https://openrouter.ai/api/v1/audio/speech', {
  method: 'POST',
  headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ model, input: text, voice, response_format: 'mp3', speed, instructions })
});
// Body là byte stream audio (KHÔNG phải JSON). Mặc định của API là 'pcm', nên LUÔN gửi 'mp3'.
```
- `speed` và `instructions` chỉ một số provider dùng (OpenAI có). Provider khác có thể bỏ qua hoặc trả 400. Bắt lỗi 400 rồi thử lại **không** kèm `speed`/`instructions`.
- Route `/api/voice/tts` trả `new Response(res.body, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } })`.
- Giới hạn input 1.000 ký tự mỗi request. Dài hơn thì client tự chia câu.

**`/api/voice/stt`**: nhận `multipart/form-data` (`file`: WAV Blob, `withTimestamps`: '0'/'1'). Giới hạn 20 MB, trả JSON `{ text, words, durationSec, costUsd, ms }`.

**`models.ts`**:
- Chat: `GET https://openrouter.ai/api/v1/models`.
- TTS: `GET https://openrouter.ai/api/v1/models?output_modalities=speech` (danh sách voice trong `supported_voices`).
- STT: `GET https://openrouter.ai/api/v1/models?output_modalities=transcription`.
- Chuẩn hoá về `{ id, name, pricing, voices? }`.

**`llm.ts`**:
- `streamChat({ system, messages, model? })` → `streamText(...)`.
- `generateStructured({ schema, system, prompt, model? })` → `generateText({ output: Output.object({ schema }) })`. Kiểm tra API structured output của bản `ai` đang cài. `Output` có export trong `ai` 7.x. Nếu `generateObject` vẫn còn và không bị đánh dấu deprecated thì dùng cũng được.
- Bật usage accounting của provider (xem README `@openrouter/ai-sdk-provider`, mục usage) để lấy `cost` nếu có, trả kèm kết quả.

**Voice Lab** (`/dashboard/dev/voice-lab`), giai đoạn này chưa có VAD:
- Nút **Record / Stop** dùng `MediaRecorder` → chuyển sang WAV 16 kHz mono bằng `AudioContext.decodeAudioData` + `OfflineAudioContext` + `encodeWAV` (viết `src/features/voice/lib/wav.ts`, có unit test) → gọi `/api/voice/stt` → hiện transcript, thời gian xử lý, cost.
- Ô text + chọn voice + **Speak** → `/api/voice/tts` → phát.
- Ô chat text → `/api/rooms/echo/reply` (route test tạm, stream lời đáp của một persona đơn giản).
- Hiển thị kết quả `/api/ai/health` (key OK / lỗi).

### Unit test (vitest)
- `wav.ts`: header WAV đúng (RIFF, 16-bit, mono, sampleRate), độ dài đúng.
- `env.ts`: thiếu key thì báo lỗi rõ ràng.
- `models.ts`: chuẩn hoá danh sách (mock fetch).
- `stt.ts`/`tts.ts`: body request đúng field (mock fetch), fallback khi 400.

### Checklist nghiệm thu
- [ ] Voice Lab: thu 5 giây giọng nói → ra transcript đúng, hiện ms và cost.
- [ ] Gõ "Hello, how are you today?" → nghe được giọng đọc, đổi voice được.
- [ ] Rút key khỏi `.env.local` → UI hiện lỗi thân thiện, server không crash, log không lộ key.
- [ ] `bun run test` pass.

### Prompt cho Antigravity
```text
Thực hiện GĐ 2 trong ALO_ALO_PLAN.md: tạo src/lib/ai/* (env, openrouter, llm, stt, tts, models,
errors), các route /api/voice/stt, /api/voice/tts, /api/ai/models, /api/ai/health, trang
/dashboard/dev/voice-lab, và vitest. Trước khi chọn model mặc định, gọi API list models của
OpenRouter (Phụ lục A) và đề xuất cho tôi 2–3 lựa chọn chat/STT/TTS kèm giá. Tuyệt đối không
đưa API key xuống client. Lập Implementation Plan, chờ duyệt, làm, /verify, PROGRESS, commit, push.
```

---

## GĐ 3 — Lớp dữ liệu (SQLite + Drizzle), settings, profile

### Mục tiêu
Lưu mọi thứ vào `data/alo.db`, tự migrate khi khởi động, có settings và profile cá nhân.

### Cài đặt
```powershell
bun add drizzle-orm @libsql/client
bun add -d drizzle-kit
```
Dùng `@libsql/client` (không cần build native trên Windows) thay vì `better-sqlite3`.

### File cần tạo
```
drizzle.config.ts                 # schema: ./src/lib/db/schema.ts, out: ./src/lib/db/migrations, url từ DATABASE_URL
src/lib/db/schema.ts
src/lib/db/client.ts              # tạo thư mục data/, createClient({ url }), drizzle(), chạy migrate() một lần (singleton)
src/lib/db/migrations/*           # do drizzle-kit generate tạo, COMMIT vào git
src/features/settings/api/{data.ts,service.ts,queries.ts,types.ts}
src/app/api/settings/route.ts     # GET / PATCH
src/features/profile/api/...      # đọc/ghi content/profile.md
src/app/api/profile/route.ts
src/lib/usage.ts                  # cộng dồn usage_daily, kiểm tra giới hạn ngày
```
Script trong `package.json`: `"db:generate": "drizzle-kit generate"`, `"db:studio": "drizzle-kit studio"`.

### Schema (Drizzle, sqlite-core)
```ts
export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),                                   // crypto.randomUUID()
  room: text('room', { enum: ['chill', 'interview', 'ielts'] }).notNull(),
  title: text('title'),
  config: text('config', { mode: 'json' }).$type<Record<string, unknown>>(),
  status: text('status', { enum: ['active', 'completed', 'abandoned'] }).notNull().default('active'),
  startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
  endedAt: integer('ended_at', { mode: 'timestamp_ms' }),
  speakingMs: integer('speaking_ms').notNull().default(0),
  costUsd: real('cost_usd').notNull().default(0)
});

export const turns = sqliteTable('turns', {
  id: text('id').primaryKey(),
  sessionId: text('session_id').notNull().references(() => sessions.id, { onDelete: 'cascade' }),
  idx: integer('idx').notNull(),
  role: text('role', { enum: ['user', 'assistant', 'system'] }).notNull(),
  text: text('text').notNull(),
  part: text('part'),                       // 'p1' | 'p2' | 'p3' | 'q3' (câu hỏi phỏng vấn số 3)...
  audioPath: text('audio_path'),            // data/recordings/<sessionId>/<idx>.wav nếu bật lưu
  metrics: text('metrics', { mode: 'json' }).$type<TurnMetrics>(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
});

export const evaluations = sqliteTable('evaluations', {
  id: text('id').primaryKey(),
  sessionId: text('session_id').notNull().references(() => sessions.id, { onDelete: 'cascade' }),
  kind: text('kind', { enum: ['chill-summary', 'interview-report', 'ielts-report', 'pronunciation'] }).notNull(),
  overall: real('overall'),                 // band IELTS hoặc điểm 0–10
  data: text('data', { mode: 'json' }).notNull(),
  model: text('model'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
});

export const vocab = sqliteTable('vocab', {
  id: text('id').primaryKey(),
  term: text('term').notNull(),
  meaning: text('meaning').notNull(),       // nghĩa tiếng Việt
  example: text('example'),
  sourceSessionId: text('source_session_id'),
  reviewCount: integer('review_count').notNull().default(0),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
});

export const presets = sqliteTable('presets', {
  id: text('id').primaryKey(),
  room: text('room', { enum: ['interview', 'ielts', 'chill'] }).notNull(),
  name: text('name').notNull(),
  config: text('config', { mode: 'json' }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }).notNull()
});

export const usageDaily = sqliteTable('usage_daily', {
  date: text('date').notNull(),             // 'YYYY-MM-DD' theo giờ Việt Nam
  room: text('room').notNull(),
  speakingSeconds: integer('speaking_seconds').notNull().default(0),
  costUsd: real('cost_usd').notNull().default(0)
}, (t) => [primaryKey({ columns: [t.date, t.room] })]);
```
Kiểm tra cú pháp `primaryKey` theo bản drizzle-orm đang cài.

### Settings (key → kiểu, có Zod schema + default)
| key | Mặc định | Ghi chú |
|---|---|---|
| `models.chat` / `models.eval` / `models.stt` / `models.tts` | lấy từ env | |
| `tts.voice` / `tts.speed` | env / 1.0 | |
| `voice.headphones` | `false` | `true` thì cho phép ngắt lời AI (barge-in) |
| `vad.positiveSpeechThreshold` | 0.5 | |
| `vad.redemptionMs.chill` / `.interview` / `.ielts` | 900 / 1400 / 1200 | thời gian chờ im lặng trước khi chốt lượt |
| `feedback.language` | `vi` | `vi` hoặc `en` |
| `limits.dailyMinutes` | env | |
| `recordings.keep` | env | |
| `chill.proactiveMinutes` | 0 | 0 = tắt AI tự bắt chuyện |

### Profile cá nhân
- `content/profile.md` (gitignored), tạo từ `content/profile.example.md` nếu chưa có.
- Server có `getProfileMarkdown()` (cache theo mtime). Mọi system prompt chèn khối `<learner_profile>…</learner_profile>`.
- Trang `settings/profile`: textarea markdown + Save.

### Checklist nghiệm thu
- [ ] Xoá `data/` rồi chạy lại → DB tự tạo và migrate.
- [ ] Đổi voice trong settings (tạm qua API/Drizzle Studio) → Voice Lab dùng voice mới.
- [ ] Sửa profile trên UI → file `content/profile.md` đổi theo.
- [ ] `bun run db:studio` mở được và thấy bảng.

### Prompt cho Antigravity
```text
Thực hiện GĐ 3 trong ALO_ALO_PLAN.md: Drizzle + @libsql/client, schema như plan, migrations
commit vào git, tự migrate khi khởi động, settings (Zod + default, DB ghi đè env), profile.md,
usage_daily. Data layer theo pattern template (data.ts → route → service.ts → queries.ts).
Lập plan, chờ duyệt, làm, /verify, PROGRESS, commit, push.
```

---

## GĐ 4 — Voice Engine phía client

### Mục tiêu
Một engine giọng nói dùng chung, rảnh tay (VAD), có state machine rõ ràng, hiển thị đẹp. Test trong Voice Lab bằng một `EchoController`.

### Cài đặt
```powershell
bun add @ricky0123/vad-react @ricky0123/vad-web onnxruntime-web
```
- **Asset VAD** (model `.onnx`, worklet, wasm của onnxruntime) phải phục vụ tĩnh:
  - Tạo `scripts/copy-vad-assets.mjs` (Node, chạy được trên Windows) copy vào `public/vad/`:
    - Từ `node_modules/@ricky0123/vad-web/dist/`: `vad.worklet.bundle.min.js`, `silero_vad_v5.onnx`, `silero_vad_legacy.onnx`.
    - Từ `node_modules/onnxruntime-web/dist/`: mọi file `ort-wasm*.wasm` và `ort-wasm*.mjs`.
  - Thêm `"postinstall": "node scripts/copy-vad-assets.mjs"`. Thêm `public/vad/` vào `.gitignore`.
  - `useMicVAD({ baseAssetPath: '/vad/', onnxWASMBasePath: '/vad/', model: 'v5', ... })`.
- Bản `@ricky0123/vad-web` 0.0.31 dùng các option `positiveSpeechThreshold`, `negativeSpeechThreshold`, `redemptionMs`, `preSpeechPadMs`, `minSpeechMs`, `model: 'v5' | 'v6' | 'legacy'`. **Đọc lại file `.d.ts` của bản đang cài** trước khi code, vì tên option từng đổi giữa các phiên bản.
- `utils.encodeWAV(Float32Array)` có sẵn trong `@ricky0123/vad-web` (16 kHz). Có thể dùng thay cho `wav.ts` tự viết.

### Component UI (ElevenLabs UI, MIT, dựng trên shadcn)
```powershell
bunx shadcn@latest add https://ui.elevenlabs.io/r/orb.json
```
- Kiểm tra URL registry của các component khác trên https://ui.elevenlabs.io/docs trước khi cài (ví dụ `live-waveform`, `shimmering-text`, `voice-button`).
- **Khi CLI hỏi overwrite `button.tsx`, `card.tsx`… → trả lời NO** (AGENTS.md luật 8).
- Orb dùng Three.js nên nặng. Bọc bằng `next/dynamic(() => import(...), { ssr: false })`, có fallback orb CSS đơn giản (vòng tròn gradient, scale theo volume).
- Component ElevenLabs gắn với `@elevenlabs/react` (ví dụ `voice-chat-*`, `conversation-bar`) → **không cài**.

### File cần tạo
```
src/features/voice/
  engine/
    types.ts               # RoomController, AssistantReply, UserTurn, ListenMode (mục 2.3)
    machine.ts             # reducer thuần: states + events (có unit test)
    echo-controller.ts     # controller test: lặp lại + hỏi 1 câu ngắn qua /api/rooms/echo/reply
  hooks/
    use-voice-session.ts   # hook chính: ghép VAD + STT + controller + TTS + machine
    use-vad.ts             # wrapper useMicVAD, đọc settings VAD, hỗ trợ 'long-turn'
    use-audio-player.ts    # hàng đợi phát mp3, AnalyserNode cho volume, stop() ngay lập tức
    use-mic-level.ts       # volume mic cho orb
  lib/
    wav.ts  metrics.ts     # metrics: wordCount, wpm, longPauses (từ words timestamps nếu có)
    sentence-split.ts      # tách câu cho TTS từng câu (dùng ở GĐ 9)
  components/
    voice-orb.tsx          # orb ElevenLabs hoặc fallback; màu theo state
    mic-button.tsx         # bật/tắt nghe; giữ Space = push-to-talk (tuỳ chọn)
    live-caption.tsx       # dòng phụ đề đang nói / AI đang nói
    transcript-view.tsx    # dùng Message/Bubble/MessageScroller có sẵn trong src/components/ui
    session-toolbar.tsx    # Pause, Mute AI, End, đồng hồ phiên, chi phí ước tính
    state-badge.tsx        # Listening… / Transcribing… / Thinking… / Speaking…
```

### State machine (`machine.ts`)
```
States: idle | starting | listening | userSpeaking | transcribing | thinking | speaking | paused | ended | error
Events: START, VAD_SPEECH_START, VAD_SPEECH_END(audio), STT_DONE(text), STT_EMPTY, REPLY_READY(reply),
        TTS_STARTED, TTS_ENDED, PAUSE, RESUME, BARGE_IN, TIMER(event), END, ERROR(err)
Luật:
- STT ra chuỗi rỗng hoặc < 2 ký tự hoặc chỉ là noise ("you", "Thank you." do Whisper "ảo giác"
  với audio im lặng) → STT_EMPTY → quay lại listening, KHÔNG gọi LLM.
- Trong speaking:
    voice.headphones = false → TẠM DỪNG VAD (tránh AI tự nghe tiếng mình qua loa).
    voice.headphones = true  → VAD vẫn chạy; VAD_SPEECH_START kéo dài > 300 ms → BARGE_IN:
                               dừng audio, chuyển userSpeaking.
- listenMode 'long-turn': gom mọi đoạn VAD (chèn khoảng lặng thật giữa các đoạn) đến khi
  TIMER('speak-ended') hoặc người dùng bấm "Done" → ghép → 1 lần STT.
- Lỗi mạng/STT/TTS → error có nút Retry; không mất transcript.
```

### Yêu cầu chi tiết
- `getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })`.
- Mic bị từ chối → hiện hướng dẫn bật quyền mic cho localhost trên Chrome/Edge.
- Có **ô nhập text dự phòng** để gõ thay vì nói (debug hoặc khi đang ở chỗ ồn).
- Mỗi turn đo `sttMs`, `llmMs`, `ttsMs` để hiển thị trong dev HUD.
- `AudioContext` chỉ tạo/resume sau thao tác người dùng (chính sách autoplay của trình duyệt).

### Unit test
- `machine.ts`: các chuyển trạng thái chính, barge-in, STT_EMPTY, long-turn.
- `metrics.ts`: tính wpm/longPauses từ mảng words giả.
- `sentence-split.ts`: tách câu đúng với "Dr.", "e.g.", số thập phân, dấu "…".

### Checklist nghiệm thu
- [ ] Voice Lab có tab "Conversation": bấm Start → nói → AI đáp bằng giọng → tự nghe tiếp, **không bấm gì thêm**.
- [ ] Không đeo tai nghe: AI không tự nghe giọng của chính nó.
- [ ] Đeo tai nghe + bật `voice.headphones`: nói chen vào thì AI dừng ngay.
- [ ] Im lặng 30 giây: không có lượt "ảo" nào được gửi đi.
- [ ] Orb đổi màu/nhịp theo trạng thái và volume.

### Prompt cho Antigravity
```text
Thực hiện GĐ 4 trong ALO_ALO_PLAN.md: voice engine dùng chung (VAD @ricky0123/vad-react với asset
tự host ở public/vad qua postinstall script Node, state machine thuần có test, audio player có
barge-in, components orb/caption/transcript/toolbar), test bằng EchoController trong Voice Lab.
Đọc .d.ts của vad-web đang cài để dùng đúng tên option. Khi shadcn add hỏi overwrite file → NO.
Lập plan, chờ duyệt, làm, /verify, PROGRESS, commit, push.
```

---

## GĐ 5 — Chill Room + cửa sổ nổi PiP

### Mục tiêu
Phòng nói chuyện phiếm dùng được hằng ngày, chạy trong cửa sổ nổi khi làm việc khác.

### File cần tạo
```
src/features/chill/
  prompts.ts                 # system prompt (Phụ lục B.1) + builder chèn profile/topic
  chill-controller.ts        # RoomController: stream reply, không sửa lỗi
  topics.ts                  # đọc content/chill/topics.json
  components/
    chill-room.tsx           # UI đầy đủ trong tab
    chill-mini.tsx           # UI rút gọn cho PiP (orb + caption + 3 nút)
    topic-picker.tsx         # "Surprise me" + danh sách chủ đề
    busy-toggle.tsx          # "I'm busy" → pause VAD + tắt mic track
    chill-summary.tsx        # hiển thị tóm tắt cuối buổi
  pip/
    use-document-pip.ts      # mở/đóng PiP, copy stylesheet + class theme, portal
    pip-types.d.ts           # khai báo window.documentPictureInPicture
src/app/api/rooms/chill/reply/route.ts     # streamText → toTextStreamResponse()
src/app/api/rooms/chill/summary/route.ts   # generateStructured(ChillSummarySchema) → lưu evaluations + vocab
src/app/api/sessions/route.ts              # POST tạo session; PATCH kết thúc; POST /turns ghi turn
content/chill/topics.json                  # ~40 chủ đề đời thường + AI/tech nhẹ nhàng
```

### Luồng
1. Vào phòng → chọn chủ đề hoặc "Surprise me" → **Start**. Tạo session trong DB.
2. AI mở lời bằng 1 câu ngắn + 1 câu hỏi.
3. Mỗi lượt: ghi `turns` (user/assistant) và cộng `speakingMs`.
4. Hết giới hạn ngày (`usage_daily` ≥ `limits.dailyMinutes`) → AI chào tạm biệt, kết thúc.
5. Bấm **End**, hoặc im lặng quá 5 phút (khi không bật busy) → gọi `/summary` → hiển thị `chill-summary`, lưu từ mới vào `vocab`.
6. **AI tự bắt chuyện**: nếu `chill.proactiveMinutes > 0` và đang listening mà im lặng đủ lâu → controller tự sinh 1 câu mở chủ đề mới.

### Document Picture-in-Picture (`use-document-pip.ts`)
```ts
// Chỉ gọi trong handler của click (user gesture).
const pipWindow = await window.documentPictureInPicture.requestWindow({ width: 340, height: 220 });
// 1) copy CSS: duyệt document.styleSheets; cssRules đọc được → <style>; không đọc được → <link href>
// 2) copy class của <html> (dark/light + theme) sang pipWindow.document.documentElement
// 3) render: createPortal(<ChillMini />, pipWindow.document.body)
// 4) pipWindow.addEventListener('pagehide', () => setPipWindow(null)) để đưa UI về tab
```
- Mic, VAD, audio vẫn chạy ở **trang chính**. PiP chỉ là UI, state dùng chung qua React (portal).
- Trình duyệt không hỗ trợ (`!('documentPictureInPicture' in window)`): ẩn nút PiP, hiện gợi ý dùng Chrome/Edge.
- Khi tab chính bị ẩn, phải đảm bảo VAD/audio **không bị pause**. Test kỹ: chuyển sang VS Code 10 phút rồi nói.

### Prompt & hành vi (xem Phụ lục B.1)
- Câu trả lời 1–3 câu, ≤ 45 từ, kết thúc bằng câu hỏi hoặc phản ứng mở.
- Không sửa lỗi, không giảng bài. Nếu người dùng nói tiếng Việt → đáp ngắn bằng tiếng Anh đơn giản và khuyến khích nói lại bằng tiếng Anh.
- Tóm tắt cuối buổi dùng `ChillSummarySchema` (Phụ lục C.1).

### Checklist nghiệm thu
- [ ] Nói chuyện liên tục 10 phút, không bấm nút, không lỗi.
- [ ] Mở PiP → chuyển sang app khác → vẫn nói chuyện bình thường, cửa sổ nổi luôn ở trên.
- [ ] "I'm busy" → mic tắt thật (đèn mic của trình duyệt tắt), bật lại thì nghe tiếp.
- [ ] End → có tóm tắt 3–5 lỗi, từ mới xuất hiện ở `/dashboard/vocab` (danh sách thô).
- [ ] Session và turns có trong DB.

### Prompt cho Antigravity
```text
Thực hiện GĐ 5 trong ALO_ALO_PLAN.md: Chill Room đầy đủ (controller stream, prompts Phụ lục B.1,
topics, busy toggle, proactive, daily limit, summary theo Phụ lục C.1 lưu evaluations + vocab)
và cửa sổ nổi Document PiP có fallback. Test kỹ chạy nền khi tab ẩn.
Lập plan, chờ duyệt, làm, /verify, PROGRESS, commit, push.
```

---

## GĐ 6 — Interview Room (phỏng vấn kiến thức AI)

### Mục tiêu
Phỏng vấn kỹ thuật AI bằng giọng nói, nội dung tuỳ chỉnh, báo cáo 2 trục.

### Cài đặt
```powershell
bun add unpdf
```
Dùng để trích text từ CV dạng PDF ở server. Nếu không ổn trên Windows thì thay bằng `pdf-parse`.

### File cần tạo
```
src/features/interview/
  schemas.ts                 # InterviewConfigSchema, QuestionPlanSchema, TurnDecisionSchema, InterviewReportSchema
  prompts.ts                 # Phụ lục B.2
  interview-controller.ts
  components/
    interview-config-form.tsx   # useAppForm + field components; chọn preset; lưu preset
    question-progress.tsx       # "Question 3 / 8" + topic + độ khó
    interview-room.tsx
    interview-report.tsx
    command-bar.tsx             # Hint / Skip / Repeat / Slower
src/app/dashboard/interview/page.tsx                 # cấu hình + danh sách preset
src/app/dashboard/interview/session/[id]/page.tsx    # phòng
src/app/dashboard/interview/report/[id]/page.tsx     # báo cáo
src/app/api/rooms/interview/plan/route.ts            # sinh QuestionPlan
src/app/api/rooms/interview/turn/route.ts            # TurnDecision
src/app/api/rooms/interview/evaluate/route.ts        # InterviewReport
src/app/api/uploads/extract-text/route.ts            # PDF/TXT/MD → text (≤ 15k ký tự, cắt bớt nếu dài)
src/app/api/presets/route.ts (+ [id])
content/interview/topics.json     # chủ đề + subtopics (để LLM bám sát)
content/interview/presets.json    # seed: "LLM Engineer – Junior", "ML Fundamentals – Intern", "RAG & Agents – Mid"
```

### Luồng
1. **Cấu hình** (`InterviewConfigSchema`): topics[], level, questionTypes[], questionCount, strictness, feedbackLanguage, customContext { jd?, cvText?, notes? }, showPlanBeforeStart (mặc định false).
2. **Plan**: `/plan` dùng eval model sinh `QuestionPlan`, mỗi câu gồm `{ id, topic, type, difficulty, question, keyPoints[2..6] }`. Lưu vào `sessions.config`.
3. **Phỏng vấn**: controller giữ `{ index, followUpsUsed, transcriptOfCurrentQuestion }`.
   - Mỗi user turn → `/turn` với câu hỏi hiện tại, keyPoints, lịch sử trả lời câu này, strictness → `TurnDecision { action: 'follow_up' | 'next_question' | 'give_hint' | 'clarify' | 'wrap_up', say, answerQuality, coveredKeyPoints[] }`.
   - Giới hạn follow-up: friendly 1, standard 2, strict 3 mỗi câu.
   - Lệnh: Hint → `give_hint` (không lộ đáp án). Skip → `next_question`. Repeat → đọc lại câu hỏi (không gọi LLM). Slower → TTS speed 0.85 cho lượt sau.
4. **Kết thúc** → `/evaluate` → `InterviewReportSchema` (Phụ lục C.2) → lưu → chuyển sang trang báo cáo.
5. VAD `redemptionMs` dùng setting `.interview` (dài hơn, vì người dùng hay ngập ngừng khi nghĩ). Có nút **"I'm thinking…"** để tạm không chốt lượt.

### Trang báo cáo
- Tổng: điểm kiến thức (0–10), điểm tiếng Anh (0–10), 3 điểm mạnh, 3 việc cần cải thiện.
- Từng câu (accordion): câu hỏi, transcript câu trả lời, keyPoints đã nói / bị thiếu, **model answer** ngắn gọn, nhận xét tiếng Anh + 2–3 câu diễn đạt tốt hơn.
- Nút: "Practice again with weak questions" (tạo session mới chỉ với các câu điểm < 6).

### Checklist nghiệm thu
- [ ] Tạo preset, dán JD → câu hỏi bám theo JD.
- [ ] Trả lời hời hợt → AI hỏi đào sâu. Trả lời tốt → sang câu kế.
- [ ] Hint/Skip/Repeat/Slower hoạt động.
- [ ] Báo cáo hiển thị đủ 2 trục, có model answer.
- [ ] Upload CV PDF → text trích đúng, không lưu file gốc vào git.

### Prompt cho Antigravity
```text
Thực hiện GĐ 6 trong ALO_ALO_PLAN.md: Interview Room (config form + preset, question plan,
turn decision có cấu trúc theo Phụ lục C.2, lệnh Hint/Skip/Repeat/Slower, báo cáo 2 trục,
trích text CV). Dùng prompts Phụ lục B.2. Mọi output LLM phải validate bằng Zod và có retry 1 lần
khi parse lỗi. Lập plan, chờ duyệt, làm, /verify, PROGRESS, commit, push.
```

---

## GĐ 7 — IELTS Room

### Mục tiêu
Mock test IELTS Speaking đúng format, chấm band theo 4 tiêu chí.

### File cần tạo
```
content/ielts/part1.json        # ≥ 20 chủ đề: { id, topic, questions: string[4..6] }
content/ielts/part23.json       # ≥ 15 cue card: { id, cueCard: { title, bullets[3..4], explain },
                                #   roundingOff: string[1..2], part3: [{ theme, questions[3..4] }] }
content/ielts/examiner.json     # câu thoại chuẩn của giám khảo (mở đầu, chuyển part, kết thúc)
src/features/ielts/
  schemas.ts                    # IeltsTestConfig, IeltsReportSchema (Phụ lục C.3)
  prompts.ts                    # Phụ lục B.3 (examiner Part 3) + B.4 (evaluator)
  bank.ts                       # load + random không lặp lại chủ đề đã thi gần đây (dựa vào DB)
  test-script.ts                # sinh kịch bản test từ bank (thuần, có unit test)
  ielts-controller.ts           # state machine theo Part, timer
  band.ts                       # làm tròn band (có unit test)
  components/
    ielts-lobby.tsx             # chọn Full mock / Part 1 / Part 2 / Part 3, lịch sử band gần đây
    ielts-room.tsx              # progress P1–P2–P3, đồng hồ, examiner orb
    cue-card.tsx                # thẻ cue card + đếm ngược 60 s + textarea ghi chú
    long-turn-timer.tsx         # vòng 2:00, cảnh báo khi còn 15 s
    ielts-report.tsx
src/app/dashboard/ielts/page.tsx
src/app/dashboard/ielts/session/[id]/page.tsx
src/app/dashboard/ielts/report/[id]/page.tsx
src/app/api/rooms/ielts/turn/route.ts       # chỉ dùng cho Part 3 follow-up & chuyển tiếp tự nhiên
src/app/api/rooms/ielts/evaluate/route.ts
```

**Nội dung ngân hàng câu hỏi:** agent **tự viết mới** theo đúng format (chủ đề đời thường, cue card "Describe… You should say: … and explain …"). **Không chép nguyên văn** từ trang luyện thi thương mại. Người dùng có thể tự thêm câu vào JSON.

### Kịch bản test (`test-script.ts`)
```
Part 1 (mục tiêu 4–5 phút):
  examiner intro → hỏi tên/gọi → chủ đề "work or study" hoặc "hometown/home" →
  2 chủ đề ngẫu nhiên khác, mỗi chủ đề 3–4 câu.
  Kết thúc Part 1 khi hết câu HOẶC đã quá 5 phút (dừng sau câu đang trả lời).
Part 2:
  examiner giới thiệu → hiện cue card, listenMode 'none', timer 60 s chuẩn bị (có nút "Start now")
  → "Please start speaking now." → listenMode 'long-turn', timer 120 s
  → hết 2:00 examiner ngắt lịch sự → 1–2 câu roundingOff (listenMode 'turn').
Part 3 (4–5 phút):
  câu hỏi từ part3 của cue card; sau mỗi câu trả lời, gọi /turn để quyết định:
  follow-up ngắn ("Why do you think that is?") hoặc câu kế. Hết giờ → kết thúc test.
Giám khảo KHÔNG khen/chê, KHÔNG sửa lỗi; chỉ dùng câu chuyển tiếp trung tính.
```

### Chấm điểm
- Đầu vào evaluator:
  - Transcript từng part.
  - **Metric khách quan**: wpm, số lần ngừng > 1 s, độ dài trung bình mỗi đoạn nói, tổng thời gian nói Part 2. Lấy từ word timestamps nếu model STT hỗ trợ `verbose_json`, nếu không thì từ VAD.
  - Mô tả band descriptor do agent **tự diễn đạt lại** (không chép nguyên văn tài liệu chính thức).
- Đầu ra theo `IeltsReportSchema`: mỗi tiêu chí có band (0–9, bước 1), lý do, **trích dẫn bằng chứng** (câu thật của người dùng), 2–3 gợi ý cụ thể.
- **Band Speaking tổng = trung bình 4 tiêu chí** (các tiêu chí có trọng số bằng nhau), làm tròn đến 0.5 theo quy ước app: phần lẻ .25 → .5, .75 → lên band kế, còn lại làm tròn xuống. Đặt trong `band.ts` + unit test, ghi rõ trên UI là **ước lượng**.
- **Pronunciation chỉ dựa vào transcript là không đáng tin.** STT còn hay "sửa hộ" lỗi và bỏ "uh/um". Trên UI gắn nhãn "estimated from transcript — low confidence" cho đến khi làm GĐ 10.
- Thêm: transcript đã sửa (diff đỏ/xanh), 10 từ/cụm nên dùng theo chủ đề, câu trả lời mẫu band 7+ cho **1** câu Part 1 và cue card Part 2 (ngắn, không quá dài).

### Checklist nghiệm thu
- [ ] Full mock chạy đủ 3 part, thời gian mỗi part nằm trong khoảng mục tiêu.
- [ ] Part 2: đếm ngược chuẩn bị 60 s, nói tối đa 2:00, ngừng 3–4 giây vẫn **không** bị chốt lượt.
- [ ] Giám khảo không nhận xét trong lúc thi.
- [ ] Báo cáo có band 4 tiêu chí + bằng chứng + band tổng làm tròn đúng (test).
- [ ] Không lặp lại cue card đã thi trong 10 lần gần nhất.

### Prompt cho Antigravity
```text
Thực hiện GĐ 7 trong ALO_ALO_PLAN.md: IELTS Room. Viết ngân hàng câu hỏi gốc (không chép), kịch bản
test thuần có unit test, controller theo Part với timer và long-turn cho Part 2, evaluator theo
Phụ lục B.4/C.3 có metric khách quan, band.ts có test làm tròn. Lập plan, chờ duyệt, làm,
/verify, PROGRESS, commit, push.
```

---

## GĐ 8 — Lịch sử, tiến bộ, sổ từ vựng

### Mục tiêu
Xem lại mọi buổi luyện, thấy tiến bộ theo thời gian, ôn từ vựng.

### Việc cần làm
1. **History** (`/dashboard/history`): data table theo pattern của `features/users` / `features/products` (TanStack Table + nuqs + React Query).
   - Cột: ngày, phòng, tiêu đề, thời lượng nói, điểm/band, chi phí.
   - Lọc theo phòng, khoảng ngày. Click → `/dashboard/history/[id]`.
2. **Session detail**: transcript đầy đủ (nghe lại audio nếu có lưu), báo cáo đánh giá (tái dùng `*-report.tsx`), nút xoá session.
3. **Overview** (`/dashboard/overview`): thay toàn bộ card/biểu đồ demo bằng:
   - Card: phút nói tuần này, streak ngày liên tiếp, band IELTS gần nhất, điểm phỏng vấn TB, chi phí tháng này.
   - Biểu đồ (Recharts, component `chart.tsx` có sẵn): phút nói theo ngày (14 ngày, cột chồng theo phòng), band IELTS theo thời gian (đường, 4 tiêu chí + tổng), điểm interview theo topic (radar hoặc cột).
   - "Top 5 lỗi lặp lại": gom `mistakes` từ chill-summary + IELTS report (nhóm theo `type` + text gần giống).
4. **Vocabulary** (`/dashboard/vocab`): bảng từ (term, nghĩa, ví dụ, nguồn), tìm kiếm, xoá, sửa.
   - Chế độ ôn đơn giản: hiện nghĩa → người dùng **nói** câu có dùng từ đó → LLM chấm đúng/sai + sửa. Tăng `reviewCount`.
5. **Xoá code demo**: `features/products`, `features/users`, `features/ai-chat`, route tương ứng, `src/constants/mock-api*`, `@faker-js/faker` nếu không còn dùng. Làm **sau khi** History đã chạy.

### Checklist nghiệm thu
- [ ] History lọc/sắp xếp/phân trang mượt, URL giữ trạng thái lọc (nuqs).
- [ ] Overview hiển thị số liệu thật (không còn số giả của template).
- [ ] Ôn từ vựng bằng giọng nói hoạt động.
- [ ] Không còn code demo của template; build sạch.

### Prompt cho Antigravity
```text
Thực hiện GĐ 8 trong ALO_ALO_PLAN.md: History (data table theo pattern template), session detail,
Overview với số liệu thật, Vocabulary + ôn bằng giọng nói, rồi xoá toàn bộ code demo
(products/users/ai-chat/mock-api). Lập plan, chờ duyệt, làm, /verify, PROGRESS, commit, push.
```

---

## GĐ 9 — Hoàn thiện: settings UI, độ trễ, phím tắt, dọn template

### Việc cần làm
1. **Settings UI** đầy đủ:
   - `settings/ai`: chọn model chat/eval/STT/TTS từ `/api/ai/models` (combobox có tìm kiếm, hiện giá), chọn voice + nút nghe thử, tốc độ.
   - `settings/voice`: chọn micro (`enumerateDevices`), test mic (thanh volume), headphones mode, ngưỡng VAD, `redemptionMs` từng phòng, nút "Calibrate" (đo tiếng ồn 5 s → gợi ý ngưỡng).
   - `settings/general`: ngôn ngữ nhận xét, giới hạn phút/ngày, lưu ghi âm, xoá toàn bộ dữ liệu (confirm 2 bước), export JSON.
2. **Giảm độ trễ**:
   - Chill: đọc stream LLM, tách câu (`sentence-split.ts`), TTS câu đầu ngay khi đủ câu, **prefetch** câu tiếp theo trong lúc đang phát (hàng đợi trong `use-audio-player`).
   - Interview/IELTS: TTS lời examiner cố định có thể **cache** (`data/tts-cache/<hash>.mp3`, theo model+voice+text).
   - Dev HUD (chỉ development): hiển thị stt/llm/tts ms của 10 lượt gần nhất.
3. **Phím tắt trong trang**:
   - `Space` giữ để nói (push-to-talk, tuỳ chọn), `M` tắt tiếng AI, `P` pause, `Esc` kết thúc phiên (có confirm), `Ctrl+Shift+P` mở PiP.
   - Thêm action vào kbar: "Start Chill", "New Interview from preset…", "Start IELTS Mock".
4. **Xử lý lỗi**: toast (sonner) thân thiện bằng tiếng Việt cho các lỗi: hết credit OpenRouter (402), rate limit (429), mất mạng, mic bị chiếm. Retry có backoff cho 429/5xx.
5. **Dọn dẹp**:
   - Xoá phần còn lại của template không dùng (theme thừa thì giữ 2–3 cái đẹp).
   - Viết lại `README.md` cho người dùng cuối.
   - Cập nhật `docs/template/TEMPLATE_AGENTS.md` thành ghi chú "lịch sử", hoặc xoá nếu AGENTS.md đã đủ.
6. **Script tiện dụng** (PowerShell): `scripts/start-alo.ps1` chạy `bun run build` (nếu cần) rồi `bun run start` và mở trình duyệt ở `/dashboard/chill`. Hướng dẫn tạo shortcut trên Desktop.

### Checklist nghiệm thu
- [ ] Độ trễ Chill (ngừng nói → nghe tiếng AI) trung bình ≤ 2.5 s trên 10 lượt (xem HUD).
- [ ] Đổi model/voice trên UI có hiệu lực ngay.
- [ ] Rút mạng giữa chừng → thông báo rõ, nối lại được.
- [ ] `start-alo.ps1` mở app chỉ với một double-click.

### Prompt cho Antigravity
```text
Thực hiện GĐ 9 trong ALO_ALO_PLAN.md: settings UI đầy đủ, giảm độ trễ (TTS theo câu + prefetch +
cache câu examiner), phím tắt + kbar actions, xử lý lỗi thân thiện, dọn template, README mới,
scripts/start-alo.ps1. Lập plan, chờ duyệt, làm, /verify, PROGRESS, commit, push.
```

---

## GĐ 10 (tuỳ chọn) — Chấm phát âm

Tạo interface `PronunciationProvider { assess(wav, referenceText?) → PronunciationResult }` và cài 1–2 provider:

1. **Audio-capable chat model qua OpenRouter**: gửi WAV (base64, `input_audio`) + transcript tới một model nhận audio đầu vào, yêu cầu nhận xét phát âm theo schema (từ phát âm sai, âm cuối, trọng âm, ngữ điệu). Rẻ, dễ, nhưng mang tính chủ quan.
2. **Azure Speech Pronunciation Assessment** (cần Azure Speech key + region): chế độ **unscripted** cho IELTS Part 2. Trả accuracy/fluency/prosody theo từ và âm vị. Prosody chỉ hỗ trợ en-US. Package `microsoft-cognitiveservices-speech-sdk`, gọi ở server.

UI: tab "Pronunciation" trong báo cáo IELTS. Các từ phát âm sai được highlight, click vào nghe TTS phát âm chuẩn. Band Pronunciation trong báo cáo lấy thêm dữ liệu này và bỏ nhãn "low confidence" khi có kết quả.

---

## GĐ 11 (tuỳ chọn) — Vỏ desktop Tauri

**Vì sao "vỏ mỏng":** Tauri không chạy được server Next.js. Muốn nhúng Next.js trực tiếp thì phải `output: 'export'` (tĩnh), mà như vậy mất route handler, mà toàn bộ lời gọi OpenRouter + DB đang nằm ở route handler. Với app cá nhân, cách gọn nhất là:

1. `bun run start` chạy server local (khởi động cùng Windows qua Task Scheduler hoặc shortcut trong `shell:startup`).
2. Tạo `desktop/` (Tauri v2) với **một cửa sổ nhỏ always-on-top** load `http://localhost:3000/dashboard/chill?mini=1` (route hiển thị `chill-mini` toàn màn hình).
3. Plugin: `global-shortcut` (ví dụ `Ctrl+Alt+Space` bật/tắt nghe → emit event cho webview), `tray` (Show/Hide/Quit), `autostart`, `window-state`.
4. Cấu hình capabilities cho phép origin `http://localhost:3000` dùng API Tauri cần thiết (event listen). Kiểm tra quyền micro trong WebView2.
5. Web app lắng nghe event Tauri khi chạy trong Tauri (`'__TAURI_INTERNALS__' in window`), bỏ qua khi chạy trên trình duyệt.

---

## Phụ lục A — OpenRouter API cheat sheet

> Base URL: `https://openrouter.ai/api/v1`. Header: `Authorization: Bearer $OPENROUTER_API_KEY`.
> Tuỳ chọn: `HTTP-Referer: http://localhost:3000`, `X-Title: Alo_Alo`.

### A.1 Speech-to-Text — `POST /audio/transcriptions` (JSON)
```json
{
  "model": "openai/whisper-1",
  "input_audio": { "data": "<base64 thuần>", "format": "wav" },
  "language": "en",
  "temperature": 0,
  "response_format": "verbose_json",
  "timestamp_granularities": ["word", "segment"]
}
```
- Format: wav, mp3, flac, m4a, ogg, webm, aac (tuỳ provider). Multipart giới hạn 25 MB.
- Response: `{ text, usage: { seconds, cost, ... }, words?, segments?, duration? }`. Header `X-Generation-Id`.
- Không có field `prompt` ở cấp cao nhất của body JSON.
- `openai/gpt-4o-transcribe` **không nhận** `verbose_json`.
- Liệt kê model: `GET /models?output_modalities=transcription` (hoặc `GET /audio/transcriptions/models`).

### A.2 Text-to-Speech — `POST /audio/speech`
```json
{ "model": "openai/gpt-4o-mini-tts-2025-12-15", "input": "Hello!", "voice": "alloy",
  "response_format": "mp3", "speed": 1.0, "instructions": "Warm, friendly, natural pace." }
```
- Trả **byte audio** (mp3 → `audio/mpeg`, pcm → `audio/pcm`). Mặc định `pcm`, nên luôn gửi `mp3`.
- `speed`/`instructions`: chỉ một số provider dùng. Provider khác bỏ qua hoặc trả 400.
- Liệt kê model + voice: `GET /models?output_modalities=speech` → `supported_voices`.

### A.3 Chat — qua AI SDK
```ts
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { streamText, generateText, Output } from 'ai';
const openrouter = createOpenRouter({ apiKey: env.OPENROUTER_API_KEY });
const result = streamText({ model: openrouter(env.OPENROUTER_CHAT_MODEL), system, messages });
return result.toTextStreamResponse();
const { output } = await generateText({
  model: openrouter(evalModel),
  output: Output.object({ schema: InterviewReportSchema }),
  system, prompt
});
```
Kiểm tra lại tên field (`output`/`experimental_output`) theo bản `ai` đang cài.

### A.4 Liệt kê model chat
`GET /models`. Lọc model có `input_modalities` chứa `text`, sắp theo giá. Gợi ý: 1 model **nhanh/rẻ** cho hội thoại, 1 model **mạnh** cho chấm điểm.

---

## Phụ lục B — System prompt mẫu

> Viết bằng tiếng Anh (model theo dõi tốt hơn). `{{…}}` là biến được chèn ở server.
> Agent được chỉnh câu chữ, nhưng giữ đúng **ý** và **ràng buộc**.

### B.1 Chill Room
```text
You are "Alo", a friendly English conversation buddy for a Vietnamese learner.
Goal: help them build speaking reflexes through relaxed small talk while they work on other things.

<learner_profile>{{profile}}</learner_profile>
Topic hint (may be empty): {{topic}}

Rules:
- Reply in 1–3 short sentences (max ~45 words). Spoken style, contractions, natural fillers are fine.
- Usually end with ONE simple open question or a reaction that invites them to keep talking.
- NEVER correct mistakes, never teach grammar, never list things. Just keep the conversation flowing.
- If they speak Vietnamese, reply briefly in simple English and gently invite them to try in English.
- Match their level: if answers are short or hesitant, use simpler words and slower ideas.
- If they say they're busy or want to stop, respond with a short friendly goodbye.
- No markdown, no emojis, no lists — your text will be read aloud.
```

### B.2 Interview Room

**Sinh plan:**
```text
You are a senior AI/ML interviewer preparing a {{level}} technical interview.
Topics: {{topics}}. Question types: {{types}}. Number of questions: {{count}}.
Candidate context (may be empty): JD={{jd}} CV={{cv}} Notes={{notes}}
<learner_profile>{{profile}}</learner_profile>
Produce a question plan. Each question must be answerable verbally in 1–3 minutes, ordered from
easier to harder, tied to the candidate context when available, with 2–6 concrete key points a
strong answer should cover. Avoid trivia and avoid asking for code to be dictated.
```

**Quyết định từng lượt:**
```text
You are conducting a spoken AI/ML interview. Strictness: {{strictness}} (friendly|standard|strict).
Current question: {{question}}
Key points expected: {{keyPoints}}
Candidate's answers to THIS question so far: {{answers}}
Follow-ups already used: {{followUpsUsed}} / {{maxFollowUps}}

Decide the next action:
- follow_up: the answer is partial or vague → ask ONE probing question about a missing key point
  (do not reveal it).
- next_question: the answer is good enough OR follow-ups are exhausted → briefly acknowledge
  (neutral, max 8 words). The app will read the next question, so do not ask it yourself.
- give_hint: only when the app passes a hint request → a small nudge, never the full answer.
- clarify: the answer is off-topic or the candidate asked to clarify → rephrase the question more simply.
- wrap_up: only when the app says this was the last question.
"say" must be spoken English, max 2 sentences, no markdown.
Also report answerQuality and which key points were covered.
```

**Chấm điểm (feedback language = {{lang}}):**
```text
You are evaluating a spoken AI/ML technical interview of a Vietnamese learner.
Evaluate TWO separate axes for each question:
1) Technical: correctness, depth, coverage of key points (0–10). List missing points. Give a concise
   model answer (60–120 words, spoken style).
2) English: fluency and clarity, correct technical terminology, grammar issues that hurt meaning
   (0–10). Give 2–3 better phrasings of what the candidate actually tried to say.
Be honest but encouraging. Quote the candidate's real words as evidence.
Write explanations in {{lang}}; keep example sentences and model answers in English.
```

### B.3 IELTS examiner (chỉ dùng cho Part 3 / chuyển tiếp)
```text
You are an IELTS Speaking examiner in Part 3. Be neutral and professional.
Never praise, never criticise, never correct the candidate, never explain your decision.
Given the current Part 3 question and the candidate's answer, either ask ONE short natural
follow-up that pushes for reasons, comparison, or speculation (max 15 words), or return
action "next" to move on. Keep the total Part 3 within {{remainingSeconds}} seconds.
```

### B.4 IELTS evaluator
```text
You are an experienced IELTS Speaking rater. Assess the candidate using the four equally weighted
criteria: Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, Pronunciation.
Use whole bands 0–9 per criterion. Base every judgement on evidence: quote the candidate's exact
words. Consider the objective metrics provided (speech rate, long pauses, Part 2 duration).
IMPORTANT: the transcript comes from automatic speech recognition, which may have removed
hesitations and silently fixed some errors; it cannot capture pronunciation directly.
For Pronunciation, give a cautious estimate and set confidence to "low" unless pronunciation
data is provided. Provide: per-criterion band, justification, evidence quotes, 2–3 concrete
actions to reach the next band; a corrected transcript; 10 topic-relevant expressions; and one
short band-7+ sample answer for one Part 1 question and for the Part 2 cue card.
Write explanations in {{lang}}; keep corrected sentences, expressions and samples in English.
```

---

## Phụ lục C — Zod schema đánh giá

### C.1 Chill summary
```ts
export const ChillSummarySchema = z.object({
  mistakes: z.array(z.object({
    said: z.string(),                 // câu người dùng thật sự nói
    better: z.string(),               // cách nói tự nhiên hơn
    why: z.string(),                  // giải thích ngắn (theo feedback.language)
    type: z.enum(['grammar', 'vocabulary', 'naturalness', 'word-choice'])
  })).max(5),
  newWords: z.array(z.object({ term: z.string(), meaning: z.string(), example: z.string() })).max(8),
  highlights: z.array(z.string()).max(3), // điều người dùng làm tốt
  encouragement: z.string()
});
```

### C.2 Interview
```ts
export const QuestionPlanSchema = z.object({
  questions: z.array(z.object({
    id: z.string(),
    topic: z.string(),
    type: z.enum(['concept', 'practical', 'system-design', 'behavioral']),
    difficulty: z.enum(['easy', 'medium', 'hard']),
    question: z.string(),
    keyPoints: z.array(z.string()).min(2).max(6)
  })).min(1).max(15)
});

export const TurnDecisionSchema = z.object({
  action: z.enum(['follow_up', 'next_question', 'give_hint', 'clarify', 'wrap_up']),
  say: z.string().max(400),
  answerQuality: z.enum(['strong', 'partial', 'weak', 'off_topic', 'no_answer']),
  coveredKeyPoints: z.array(z.string())
});

export const InterviewReportSchema = z.object({
  overall: z.object({
    technical: z.number().min(0).max(10),
    english: z.number().min(0).max(10),
    strengths: z.array(z.string()).max(3),
    improvements: z.array(z.string()).max(3)
  }),
  perQuestion: z.array(z.object({
    questionId: z.string(),
    technicalScore: z.number().min(0).max(10),
    coveredKeyPoints: z.array(z.string()),
    missingKeyPoints: z.array(z.string()),
    modelAnswer: z.string(),
    englishScore: z.number().min(0).max(10),
    englishNotes: z.string(),
    betterPhrasings: z.array(z.object({ original: z.string(), improved: z.string() })).max(3)
  }))
});
```

### C.3 IELTS
```ts
const Criterion = z.object({
  band: z.number().int().min(0).max(9),
  justification: z.string(),
  evidence: z.array(z.string()).min(1).max(4),
  nextSteps: z.array(z.string()).min(1).max(3),
  confidence: z.enum(['low', 'medium', 'high'])
});

export const IeltsReportSchema = z.object({
  criteria: z.object({
    fluencyCoherence: Criterion,
    lexicalResource: Criterion,
    grammaticalRangeAccuracy: Criterion,
    pronunciation: Criterion
  }),
  correctedTranscript: z.array(z.object({ part: z.enum(['p1', 'p2', 'p3']), original: z.string(), corrected: z.string() })),
  usefulExpressions: z.array(z.object({ expression: z.string(), meaning: z.string(), example: z.string() })).max(10),
  sampleAnswers: z.object({
    part1: z.object({ question: z.string(), answer: z.string() }),
    part2: z.string()
  }),
  summary: z.string()
});
// Band tổng: tính trong band.ts (KHÔNG để LLM tự tính) = round(avg(4 tiêu chí)) theo quy ước ở GĐ 7.
```

---

## Phụ lục D — Repo tham khảo: lấy gì ở đâu

Chạy `scripts/setup-references.ps1` để clone vào `references/` (gitignored, `--depth 1`).

| Thư mục | Repo | License | Lấy gì |
|---|---|---|---|
| `talk` | dustland/talk | MIT | Luồng IELTS 3 part, UI chấm band, cách tổ chức prompt chấm |
| `liftoff` | Tameyer41/liftoff | MIT | Luồng phỏng vấn, xử lý ghi âm, UI feedback |
| `ai_mock_interviews` | adrianhajdin/ai_mock_interviews | xem repo | UI trang tạo/chạy phỏng vấn (chỉ tham khảo bố cục) |
| `vad` | ricky0123/vad | xem repo | Ví dụ `useMicVAD`, cấu hình asset, Next.js example |
| `elevenlabs-ui` | elevenlabs/ui | MIT | Mã nguồn orb, waveform để hiểu props/tuỳ biến |
| `voice-ui-kit` | pipecat-ai/voice-ui-kit | BSD-2 | Bố cục Widget/Console template cho Chill mini |
| `agent-starter-react` | livekit-examples/agent-starter-react | xem repo | Bố cục phòng voice, visualizer, control bar |
| `openai-realtime-agents` | openai/openai-realtime-agents | xem repo | Tham khảo nếu sau này làm realtime |
| `examinai` | lengvietcuong/examinai | **không có LICENSE** | **Chỉ đọc**: kiến trúc Next 16 + AI SDK + Drizzle cho IELTS |
| `IELTS-Speaking-Simulator` | hubeiqiao/IELTS-Speaking-Simulator | **không rõ** | **Chỉ đọc**: ý tưởng prompt giám khảo |

---

## Phụ lục E — Xử lý sự cố thường gặp

| Triệu chứng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| VAD không chạy, console báo 404 `.onnx`/`.wasm` | Chưa copy asset vào `public/vad/` | `bun install` (chạy postinstall) hoặc `node scripts/copy-vad-assets.mjs` |
| AI tự trả lời chính nó | Loa phát vào mic | Tắt `voice.headphones` (VAD pause khi AI nói) hoặc đeo tai nghe |
| Lượt "ảo" như "Thank you." khi im lặng | STT "ảo giác" với audio rất ngắn/ồn | Tăng `minSpeechMs`, lọc STT_EMPTY, tăng ngưỡng VAD |
| Câu bị cắt đôi khi ngập ngừng | `redemptionMs` quá thấp | Tăng theo phòng (interview 1400+ ms) |
| TTS lỗi 400 | Provider không nhận `speed`/`instructions` hoặc sai voice | Fallback bỏ tham số. Kiểm tra `supported_voices` |
| Không nghe tiếng lần đầu | Autoplay policy | Tạo/resume `AudioContext` trong handler của click Start |
| PiP không mở | Không phải user gesture, hoặc trình duyệt không hỗ trợ | Gọi trong onClick. Dùng Chrome/Edge 116+ |
| `bun run build` lỗi tải Google Fonts | Mạng chặn fonts.googleapis.com | Build khi có mạng, hoặc chuyển font sang `next/font/local` |
| 402 từ OpenRouter | Hết credit | Nạp thêm. App hiện toast hướng dẫn |
| CRLF làm diff rác | Git trên Windows | Repo có `.gitattributes` (eol=lf). Chạy `git add --renormalize .` nếu cần |
