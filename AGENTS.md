# AGENTS.md — Alo_Alo

> File này là **luật bắt buộc** cho mọi AI agent (Antigravity, Claude Code, Cursor…) làm việc trong repo.
> Kế hoạch đầy đủ, chia theo giai đoạn: **[ALO_ALO_PLAN.md](./ALO_ALO_PLAN.md)**.
> Tiến độ hiện tại: **[docs/PROGRESS.md](./docs/PROGRESS.md)**.

## 1. Dự án là gì

**Alo_Alo** là web app luyện nói tiếng Anh **dùng riêng cho 1 người**, chạy local trên Windows (`D:\Alo_Alo`). Có 3 phòng:

| Phòng | Route | Mục đích |
|---|---|---|
| IELTS Room | `/dashboard/ielts` | Thi thử IELTS Speaking (Part 1/2/3), chấm band 4 tiêu chí |
| Interview Room | `/dashboard/interview` | Phỏng vấn **kiến thức AI** bằng tiếng Anh, nội dung chỉnh được (chủ đề, cấp độ, JD/CV/ghi chú) |
| Chill Room | `/dashboard/chill` | Nói chuyện phiếm rảnh tay, chạy nền trong cửa sổ nổi (Document Picture-in-Picture) để luyện phản xạ |

Pipeline giọng nói (dùng chung cho cả 3 phòng):
`Mic → VAD (@ricky0123/vad-react, chạy trong trình duyệt) → POST /api/voice/stt → OpenRouter STT → room controller → OpenRouter LLM → POST /api/voice/tts → OpenRouter TTS → phát audio`.

## 2. Stack (đã có sẵn từ template, KHÔNG đổi)

- Next.js 16 (App Router) + React 19 + TypeScript, **Bun** là package manager (`bun install`, `bun dev`).
- shadcn/ui style **`base-nova` (Base UI primitives, KHÔNG phải Radix)**, Tailwind v4, theme qua tweakcn.
- TanStack Query / Form / Table, nuqs, kbar, Recharts, Zod v4.
- `ai` (Vercel AI SDK v7) + `@ai-sdk/react` đã có trong `package.json`.
- Thêm trong dự án: `@openrouter/ai-sdk-provider`, `@ricky0123/vad-react`, `drizzle-orm` + `@libsql/client` + `drizzle-kit`.

Quy ước chi tiết của template (data layer, forms, icons, theme…): **[docs/template/TEMPLATE_AGENTS.md](./docs/template/TEMPLATE_AGENTS.md)**. Đọc khi đụng tới phần tương ứng. Nếu file đó mâu thuẫn với AGENTS.md này thì **AGENTS.md này thắng**. Ví dụ: template nói về Clerk/RBAC/Sentry, nhưng repo đã bỏ những thứ đó.

## 3. Luật vàng (bắt buộc)

1. **Một giai đoạn một lần.** Chỉ làm giai đoạn đang được giao trong `ALO_ALO_PLAN.md`. Không tự làm trước giai đoạn sau.
2. **Lập kế hoạch trước, code sau.** Mỗi giai đoạn: đọc plan → viết Implementation Plan ngắn → chờ người dùng duyệt → mới code.
3. **API key chỉ ở server.** `OPENROUTER_API_KEY` chỉ đọc trong `src/lib/ai/**` và route handler. Không bao giờ dùng `NEXT_PUBLIC_` cho key. Không log key.
4. **Mọi lời gọi OpenRouter nằm trong `src/lib/ai/`** (`stt.ts`, `tts.ts`, `llm.ts`, `models.ts`). Component/route khác chỉ gọi qua các hàm này. Làm vậy để sau này đóng gói Tauri chỉ cần sửa một chỗ.
5. **Không hard-code model slug trong code logic.** Lấy từ env/settings (`src/lib/ai/env.ts`). Muốn biết model nào đang có thì gọi API list models (xem plan, mục Phụ lục A).
6. **Mọi route handler dùng DB/fs/OpenRouter phải có** `export const runtime = 'nodejs'`.
7. **Icons:** chỉ import từ `@/components/icons` (registry). Muốn icon mới thì thêm vào `src/components/icons.tsx`. Ngoại lệ duy nhất: file vendored trong `src/components/ui/` cài từ registry ngoài (ElevenLabs UI) được giữ import gốc của nó.
8. **Không sửa trực tiếp file shadcn gốc trong `src/components/ui/`.** Muốn đổi thì bọc (wrap) ở `src/components/` hoặc trong feature. Khi `shadcn add` hỏi overwrite một file đã tồn tại (button, card, input…), **luôn trả lời NO**. Template dùng Base UI, ghi đè bằng bản Radix sẽ làm hỏng app.
9. **Page header:** dùng props của `PageContainer` (`pageTitle`, `pageDescription`, `pageHeaderAction`).
10. **Forms:** `useAppForm` từ `@/lib/form` + `form.AppField` + field components trong `@/components/forms/fields`.
11. **Validate mọi input/output bằng Zod**, kể cả output JSON của LLM (`generateObject`/`Output.object` + schema).
12. **Không commit**: `.env*`, `data/`, `references/`, `content/profile.md`, file ghi âm. Kiểm tra `git status` trước khi commit.
13. **Code repo tham khảo trong `references/`** chỉ để đọc và học. Không copy nguyên file từ repo **không có LICENSE** (`examinai`, `IELTS-Speaking-Simulator`). Repo MIT thì được chép đoạn nhỏ, nhưng ghi nguồn bằng comment.
14. **Windows-first:** script trong `package.json` phải chạy được trên PowerShell. Không dùng `cp`, `rm -rf`, `&&` kiểu bash trong npm scripts; dùng script Node (`scripts/*.mjs`) nếu cần thao tác file.
15. **Định dạng:** single quotes, JSX single quotes, không trailing comma, indent 2 (oxfmt tự lo khi commit qua Husky).
16. **Ngôn ngữ:** UI tiếng Anh (vì là app luyện tiếng Anh). Nhận xét/giải thích lỗi mặc định **tiếng Việt**, câu sửa mẫu bằng **tiếng Anh** (đổi được trong Settings). Comment trong code: tiếng Anh ngắn gọn.

## 4. Kiểm tra trước khi báo xong (Definition of Done)

Chạy, theo thứ tự:

```powershell
bun run typecheck
bun run lint
bun run test        # khi đã có vitest (từ Giai đoạn 2)
bun run build
```

Tất cả phải pass (lint chỉ còn warning cũ của template thì chấp nhận). Sau đó mở `bun dev`, tự test theo checklist của giai đoạn trong plan, cập nhật `docs/PROGRESS.md`, rồi commit + push.

## 5. Git

- Nhánh: `main` (dự án cá nhân, commit thẳng). Mỗi giai đoạn ít nhất 1 commit, tốt hơn là nhiều commit nhỏ.
- Commit message theo Conventional Commits, ví dụ `feat(chill): add PiP floating window`, `fix(voice): stop TTS on barge-in`, `docs: update progress`.
- Cuối mỗi giai đoạn: `git push`.

## 6. Cấu trúc thư mục đích

```
src/
  app/
    api/
      voice/stt/route.ts        voice/tts/route.ts       ai/models/route.ts
      rooms/chill/...           rooms/interview/...      rooms/ielts/...
      sessions/...              usage/route.ts           profile/route.ts
    dashboard/
      overview/  chill/  interview/  ielts/  history/  vocab/  settings/
  lib/
    ai/        env.ts openrouter.ts stt.ts tts.ts llm.ts models.ts usage.ts
    db/        client.ts schema.ts
  features/
    voice/     engine/ hooks/ components/ lib/      ← engine giọng nói dùng chung
    chill/     interview/     ielts/                 ← mỗi phòng: controller + prompts + components + api/
    history/   progress/      vocab/   settings/
content/       ielts/*.json interview/*.json chill/*.json profile.example.md
data/          alo.db recordings/                    ← gitignored
references/    repo tham khảo                         ← gitignored
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
