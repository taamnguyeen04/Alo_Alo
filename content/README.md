# content/

Dữ liệu tĩnh mà app đọc ở server. Được commit vào git, trừ `profile.md`.

| File | Tạo ở GĐ | Format |
|---|---|---|
| `profile.example.md` | đã có | Mẫu hồ sơ người học. Copy thành `profile.md` (gitignored) rồi sửa |
| `chill/topics.json` | 5 | `[{ "id": "coffee", "title": "Coffee habits", "starter": "..." }]` |
| `interview/topics.json` | 6 | `[{ "id": "rag", "title": "RAG & Agents", "subtopics": ["chunking", "..."] }]` |
| `interview/presets.json` | 6 | Preset mẫu: LLM Engineer – Junior, ML Fundamentals – Intern, RAG & Agents – Mid |
| `ielts/part1.json` | 7 | `[{ "id": "p1-hometown", "topic": "Hometown", "questions": ["..."] }]` |
| `ielts/part23.json` | 7 | `[{ "id": "p2-...", "cueCard": { "title", "bullets": [], "explain" }, "roundingOff": [], "part3": [{ "theme", "questions": [] }] }]` |
| `ielts/examiner.json` | 7 | Câu thoại chuẩn của giám khảo (mở đầu, chuyển part, kết thúc) |

Câu hỏi IELTS phải **tự viết mới** theo đúng format. Không chép nguyên văn từ trang luyện thi thương mại.
