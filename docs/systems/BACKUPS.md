# Нөөцлөлт (backups.*)

Юу хадгалагдсан, хэзээ, сэргээж үзсэн эсэхийг харуулдаг app — операторын консолын хажууд, өөрийн
дэд домэйн дээр. Кодоос уншиж бичсэн (2026-11-19) — зорилго биш, одоогийн байдал.

[Ажиллагаа](../OPERATIONS.md) · [Runbook](../RUNBOOKS.md) · [Мониторинг](MONITORING.md) ·
[Баримт бичиг](DOCS_APP.md)

---

## Эхлээд: платформ өөрөө нөөцлөхгүй

Энэ app (ба [`backend/internal/console/backups`](../../backend/internal/console/backups/handlers.go))
нь **бүртгэл уншдаг, сэргээлтийн туршилтыг тэмдэглэдэг** — `pg_dump` ажиллуулдаггүй, юуг ч
сэргээдэггүй. Хоёр төрлийн мөр `operator.platform_backups` хүснэгтэд байна:

| `kind` | Хэн бичдэг | Юу |
| --- | --- | --- |
| `backup` | Хост дээрх нөөцлөх скрипт (cron) | Нэг ажиллалт: эхэлсэн/дууссан цаг, `size_bytes`, `ok`, `detail` |
| `restore_test` | Оператор, энэ app-аас эсвэл консолоос | «Нөөцийг сэргээж үзсэн, ажилласан» гэсэн гарын тэмдэглэл, `recorded_by` |

Энэ репод `backup` мөр бичдэг код байхгүй. nexus.gerege.net-ийн нөөцлөлт
[proxmox-gerege-net](https://github.com/erdenebatt/proxmox-gerege-net) (`stack/nexus`) репод
([Ажиллагаа](../OPERATIONS.md#нөөцлөлт)). Сэргээлтийн туршилтыг гараар бүртгэдэг нь зориуд:
туршаагүй нөөц бол нөөц биш, туршсаныг мэдэх цорын ганц арга нь хэн нэгэн «туршсан» гэж хэлэх.

## Тохиргоо

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `BACKUPS_HOST` | frontend — [`proxy.ts`](../../frontends/classic/src/proxy.ts), [`app/(console)/backups/layout.tsx`](../../frontends/classic/src/app/%28console%29/backups/layout.tsx) | анхдагчгүй; local-д `backups.nexus.localhost` | App-ийн хост |
| `CONTROL_PLANE_HOST` | frontend ба backend | local-д `admin.nexus.localhost` | Хөтөч консолын API-г энэ хост дээр дуудна |
| `NEXT_PUBLIC_CONTROL_PLANE_API_URL` | frontend (`monitorAPIBase`) | local-д `http://admin.nexus.localhost:8080/api/platform/v1` | Үнэмлэхүй URL бол түүнийг шууд хэрэглэнэ |
| `ALLOWED_ORIGINS` | backend | local-д `http://backups.nexus.localhost:3000` багтсан | Консолын API-д энэ хостоос credentials-тэй хүсэлт |
| `SERVICE_URL_BACKUPS` | frontend ([`features/site/services-data.ts`](../../frontends/classic/src/features/site/services-data.ts)) | хоосон | Платформын нүүрэнд үйлчилгээний карт |

Production-д: nginx `backups.<домэйн>` → frontend, frontend env-д `BACKUPS_HOST`, консолын
`ALLOWED_ORIGINS`-д `https://backups.<домэйн>` (1.64.0, 2026-10-28). Консолтой нэг домэйны дэд
домэйн байх ёстой.

## Хост ба нэвтрэлт

Мониторинг ба дата агуулахтай ижил загвар — нэг код хуваалцана:
[`portals/admin/console/console-app.ts`](../../frontends/classic/src/portals/admin/console/console-app.ts) (хостын шалгалт, API-ийн хаяг) ба
[`portals/admin/console/app-frame.tsx`](../../frontends/classic/src/portals/admin/console/app-frame.tsx) (session-тэй frame).

- `consoleAppHostDecision(…, "/backups")` ([`shell/control-plane-host.mjs`](../../frontends/classic/src/shell/control-plane-host.mjs)):
  нөөцлөлтийн хост дээр `/` нь `/backups`-ийг хаяг өөрчлөхгүйгээр үзүүлнэ (rewrite), яг `/backups` → 308
  `/`; `/backups/*` ба `/brand/*` зөвшөөрнө; бусад зам 404; өөр хост дээр `/backups/*` 404.
- `BACKUPS_HOST` хоосон бол layout production-д 404, бусад орчинд нээлттэй.
- Өөрийн session байхгүй: консолын операторын данс, консолын нэвтрэх widget popup-аар (нууц үг + TOTP,
  e-ID байвал e-ID — буцалт нь `ReturnToApp`-аар энд), `cp_session` нь консолын хост дээрх host-only cookie. «Миний данс» консолын `/cp/profile` руу.
- API нь консолын `HostGate`-ийн ард — хаягийн жагсаалт (`CONTROL_PLANE_ALLOWED_CIDRS`) энд ч
  үйлчилнэ.

## Дэлгэцүүд

| Зам | Файл | Юу |
| --- | --- | --- |
| `/backups` | [`page.tsx`](../../frontends/classic/src/app/%28console%29/backups/page.tsx) | Тойм: эхэнд дүгнэлт («Нөөц хэвийн» / «Анхаарах зүйл байна»), дараа нь сүүлийн нөөц хэдэн цагийн өмнө, хэмжээ, сүүлийн сэргээлтийн туршилт, 30 хоногийн амжилт (`амжилттай/нийт`), нөөцийн хэмжээ хугацаагаар |
| `/backups/history` | [`history/page.tsx`](../../frontends/classic/src/app/%28console%29/backups/history/page.tsx) | Ажиллалт бүр, шинэ нь дээрээ: цаг, төрөл, үргэлжилсэн хугацаа, хэмжээ, төлөв, `detail` ба бүртгэсэн оператор. Төрлөөр шүүнэ (бүгд / `backup` / `restore_test`) |
| `/backups/restore` | [`restore/page.tsx`](../../frontends/classic/src/app/%28console%29/backups/restore/page.tsx) | Сүүлийн туршилтаас хэдэн хоног өнгөрсөн, бүртгэлтэй туршилтын тоо, жагсаалт; «Сэргээлтийн туршилт бүртгэх» товч |

### Дүрэм: 26 цаг / 30 хоног

Тоймын дүгнэлт гурван нөхцөлөөс «хэвийн» болно (`BACKUP_HOURS = 26`, `RESTORE_TEST_DAYS = 30` —
[`features/backups/use-backups.ts`](../../frontends/classic/src/features/backups/use-backups.ts); тойм сүүлийн 200 мөрийг уншина):

| Нөхцөл | Хэвийн |
| --- | --- |
| Сүүлийн `backup` | 26 цагаас шинэ **ба** `ok` |
| Сүүлийн `restore_test` | 30 хоногоос шинэ |
| Сүүлийн 30 хоногийн `backup` | нэг ч алдаатай биш |

Аль нэг нь биелэхгүй бол «Анхаарах зүйл байна» ба шалтгааныг нэг мөрөнд бичнэ («Сүүлийн нөөц 26
цагаас хуучин эсвэл амжилтгүй», «сэргээлтийн туршилт 30 хоногоос хуучин», «30 хоногт N алдаатай»).
Консолын эрүүл мэндийн самбар ижил төлөвийг `GET /health`-ийн `backups` талбараас харуулна
([Мониторинг](MONITORING.md)).

## Backend

[`backend/internal/console/backups`](../../backend/internal/console/backups/handlers.go) — консолын
нэвтэрсэн бүлэгт холбогдоно. Шинэ endpoint 1.64.0-д нэмээгүй; app нь консолынхыг ашиглана.

| Endpoint | Эрх | Юу |
| --- | --- | --- |
| `GET /api/platform/v1/backups?limit=N` | `CapTenantRead` | `{ backups: Entry[], status: Status }` — түүх шинэ нь эхэндээ (анхдагч 50, 1–200-аас гадуур бол 50) ба төлөв |
| `POST /api/platform/v1/backups/restore-test` | `CapSettingsWrite` | `{ detail, reason }` — `restore_test` мөр бичнэ |

`Status`-ийн хоёр туг нь «юу ч мэдэгдэхгүй» хоёр өөр байдлыг ялгана:

| Туг | `false` үед | Дэлгэц |
| --- | --- | --- |
| `read` | Хүснэгтийг уншиж чадсангүй | «Төлөвийг уншиж чадсангүй — тохируулаагүй гэсэн үг биш. Серверийн log-г үзнэ үү.» |
| `configured` | Нэг ч `backup` мөр байхгүй (cron суугаагүй) | «Нөөцлөлт хэзээ ч бүртгэгдээгүй байна. Хост дээрх нөөцлөх cron-ыг шалгана уу.» |

Алдаатай нөөц «нөөц байхгүй» мэт харагдах ёсгүй — алдаа бол алдаа (`status_db_test.go`).
Хэмжээ нь `size_bytes`-ээс MB болж хөрвөнө; `size_bytes` хоосон бол 0.

## Хамгаалалт

- **Бичих эрх.** Туршилт бүртгэх нь `CapSettingsWrite` — superadmin ба operator; support ба auditor
  уншина, товч тэдэнд харагдахгүй.
- **Аудит.** `RecordRestoreTest` нь `operator.Do`-оор: мөр ба `backup.restore_test` аудитын мөр
  (`target_type: platform`, `target_id: backups`, `after.detail`) нэг транзакцид бичигдэнэ — нэг нь
  нөгөөгүйгээр үлдэхгүй. Аудитын мөр log-д ч `CONTROL_PLANE_AUDIT` болж гарна.
- **Баталгаажуулалт.** Товч консолын `useAction` dialog-оор асууна
  ([`portals/admin/console/action.tsx`](../../frontends/classic/src/portals/admin/console/action.tsx)). App одоогоор `detail` ба
  `reason`-ийг хоосон илгээнэ (`cp.recordRestoreTest("")`).
- **Устгах, засах зам байхгүй.** API-д түүхийн мөр устгах, өөрчлөх endpoint алга — зөвхөн унших ба
  нэг төрлийн мөр нэмэх.
- **Сэргээлт гараар.** App ямар ч сэргээлт эхлүүлэхгүй, тиймээс буруу товч дарж өгөгдөл дарах зам
  байхгүй. Сэргээлтийг хост дээр, нөөцлөлтийн репогийн зааврын дагуу хийгээд, дараа нь энд бүртгэнэ.

## Local-д

```sh
make dev-backend    # ALLOWED_ORIGINS-д backups.nexus.localhost:3000 багтсан
make dev-frontend   # BACKUPS_HOST=backups.nexus.localhost
# http://backups.nexus.localhost:3000/backups
```

Хөгжүүлэлтийн өгөгдлийн санд `backup` мөр байхгүй тул «хэзээ ч бүртгэгдээгүй» мэдэгдэл гарна —
энэ нь хэвийн.

## Дохио

Нөөцлөлтийн дохионууд (`NexusBackup*`) хаагдсан хостын стекийнх байсан; одоо
[proxmox-gerege-net](https://github.com/erdenebatt/proxmox-gerege-net)-д —
[Runbook](../RUNBOOKS.md#мониторинг-өөрөө-ба-нөөцлөлт).
