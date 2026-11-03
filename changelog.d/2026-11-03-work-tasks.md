### Added — «Work»-ийн ажлууд хадгалагдана (2026-11-03)

- **Юу:** `/work` дээр өгсөн даалгавар бүр ажил болж хадгалагдана: эхний алхам
  ажлыг үүсгэж, хаяг нь `/work/t/<id>` болно; туслахын хариу, ашигласан хэрэгслүүд,
  дараагийн заавар бүгд дагаж хадгалагдана. Хуудсыг шинэчилсэн ч, өөр төхөөрөмжөөс
  ч ажил нээгдэнэ. Хариулагдаагүй ажлыг (хариу дунд нь шинэчилсэн) «Дахин асуух»-аар
  асууна. Work-ийн хажуу цэс «Бэхэлсэн» ба «Ажлууд» жагсаалттай — төлөвийн цэгтэй,
  бэхлэх/авах, устгах товчтой.
- **Backend:** `registry.person_tasks`, `registry.person_task_turns` (migration 00181) —
  хүнийх, `user_id`-аар RLS-тэй, person_received шиг. `GET/POST /api/v1/me/tasks`,
  `GET/PATCH/DELETE /api/v1/me/tasks/{id}`, `POST /api/v1/me/tasks/{id}/turns`
  (`internal/workspace/person/work.go`). Загварын (model) хариу ажлыг `done`, алдаатай
  хариу `failed` болгоно.
- **Frontend:** `src/features/work/api.ts`, `work-page.tsx`, `app/(work)/work/t/[id]`,
  `src/shell/work-tasks.tsx`.
- **Шалгасан:** `tests/work-home.test.tsx`, `tests/work-shell.test.tsx`, бүтэн vitest,
  `tsc`, eslint, prettier; Go-г gofmt-оор. `go test ./...` (ялангуяа
  `internal/workspace/person`, `db/migrations`)-ийг Go 1.26-тай орчинд ажиллуулах.
