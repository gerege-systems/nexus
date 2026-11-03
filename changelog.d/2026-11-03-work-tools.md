### Added — «Work»-ийн бүх дэлгэц: ур чадвар, хуваарь, хуудас, суваг, API түлхүүр (2026-11-03)

- **Юу:** Dashboard v3 загварын үлдсэн дэлгэцүүд `/work` дор: Ур чадвар
  (`/work/skills` — Nexus-ийн 5 бэлэн + өөрийн, асаах/унтраах), Хуваарьт ажил
  (`/work/scheduled` — нэг удаа/өдөр бүр/ажлын өдөр/7 хоног/сар, «Одоо ажиллуулах»),
  Миний хуудсууд (`/work/pages`, `/work/pages/<id>`, холбоосоор хуваалцах `/p/<token>`),
  Мессеж суваг (`/work/channels` — Telegram холбох код), API түлхүүр (`/work/api-keys` —
  нэг л удаа харагдана, hash-аар хадгална), Хэрэглээ (`/work/usage`). Хажуу цэс эдгээрийг
  агуулна; «Тохиргоо» цонх (хэл, өнгөний горим); «Тусламж» docs.nexus.gerege.net руу.
  Даалгаврын талбарт «/» бичихэд ур чадвар сонгогдоно; хариу бүрийг «Хуудас болгох».
  Хуваарьт ажил ирэхэд эхний хариуг өөрөө авна.
- **Backend:** migration 00182 (`person_skills`, `person_schedules`, `person_pages`,
  `person_channels`, `person_api_keys` — бүгд `user_id`-аар RLS), 00181-д
  `person_tasks.origin`. `/api/v1/me/{skills,schedules,pages,channels,api-keys}`,
  нийтийн `GET /api/v1/pages/{token}`, `POST /api/v1/channels/telegram/webhook`
  (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `PUBLIC_ORIGIN`). Хуваарь минут
  тутам шалгагдана (`StartSchedules`, `FOR UPDATE SKIP LOCKED`).
- **Хийгдээгүй:** Pro багц/төлбөр, API түлхүүрээр нэвтрэх (одоогоор зөвхөн үүсгэж,
  цуцална), Telegram руу хариу/мэдэгдэл буцаах.
- **Шалгасан:** `tests/work-tools.test.tsx`, `tests/work-home.test.tsx`, бүтэн vitest
  (орчноос хамаарах 3-аас бусад нь), `tsc`, eslint, prettier; Go-г gofmt-оор.
  `go test ./...`-ийг Go 1.26-тай орчинд ажиллуулах.
