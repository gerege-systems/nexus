### Added — Тохиргоонд «API ба Webhook», «Интеграц» → «Холболт» (2026-11-07)

- **Юу:** байгууллагын тохиргоо (`/settings/api`, зөвхөн админ) болон хувийн тохиргоо (`/account/settings/api`, home-ийн эзэн)-нд «API ба Webhook» хуудас: API түлхүүр үүсгэх/цуцлах (`client_credentials`-тэй confidential client, нууц нэг л удаа харагдана), webhook URL хадгалах (хоосолбол устна).
- **Яагаад:** contract-mn-ийн «API ба холболт» дэлгэц цөмийн ерөнхий чадвар дээр суурилдаг байсан тул бүх distribution-д цөмд нэг удаа өгөв. Шинэ backend API нэмэгдээгүй (`/sso-clients/apps`, `/integrations`).
- **Цэс:** `settings_api`, `platform_api` мөр нэмэгдэв; «Интеграц ба Webhook» / «Интеграц» → «Холболт» (`internal/workspace/menu/menu.go`, `appinstall/store_menus.go`).
- **Хаана:** `frontend/src/features/integrations/api-webhook.tsx`, `shared/i18n/addons/integrations.ts`.
- **Шалгасан:** menu, appinstall тест; frontend tsc, prettier, icon map, vitest 537/537.
