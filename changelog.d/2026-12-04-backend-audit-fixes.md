### Fixed — backend-ийн аудитын засварууд (2026-12-04)

- **Хуваарьт ажил (person):** `runDueSchedules` өгөгдлийн сангийн бүх алдааг чимээгүй залгидаг
  байв. Одоо `pgx.ErrNoRows`-ийг (хугацаа болсон мөр алга) л энгийн төгсгөл гэж үзэж, бусад алдааг
  контексттэй буцааж log-д бичнэ. Хаана: `backend/internal/workspace/person/schedules.go`.
- **Хэрэглээний тоолуур (metering):** хаагдсан өдрийг өөрчлөгддөг `sessions.last_seen_at`-аас
  дахин тоолж, ажиллах бүрд өчигдрийн идэвхтэй хэрэглэгчийн тоо буурдаг байв. Одоо хаагдсан
  өдрийн утгыг дахин бууруулахгүй (үйл явдлын тоонд их нь, storage-д хадгалсан нь үлдэнэ); зөвхөн
  нээлттэй өдрийг дахин бичнэ. Migration шаардаагүй. Хаана: `backend/internal/console/metering/metering.go`.
- **Бүртгэл устгах цэвэрлэгээ (tenants):** хугацаа нь дууссан бүх бүртгэлийг нэг cascade `DELETE`-ээр
  15 секундын `statement_timeout`-д устгаж байсан тул хуримтлал ихсэхэд бүгд буцаагддаг байв. Одоо
  нэг бүртгэлийг нэг transaction-д `SET LOCAL statement_timeout`-тай (`purgeTenant`-тай адил),
  `SKIP LOCKED`-оор, нэг удаад 500 хүртэл устгана. Хаана: `backend/internal/console/tenants/deletion.go`.
- **Push ба имэйл мэдэгдлийн sweep:** DB алдаа эсвэл унтрах үед авсан (`claimed`) багцын үлдсэн мөрүүд
  үүрд `claimed` хэвээр үлддэг байв. Одоо үр дүнг `context.WithoutCancel`-аар бичиж, оролдоогүй
  мөрүүдийг эрт буцахад `pending` руу буцаана; оролдсон мөрийг давхар илгээхгүйн тулд буцаахгүй.
  Хаана: `backend/internal/workspace/pushtokens/deliver.go`, `backend/internal/workspace/person/notify.go`.
- **ESIGN тохиргоо (signing):** тохиргооны дэлгэц `ESIGN_*`-ийг гарын үсгийн клиентээс тусад нь
  дахин уншиж, token-ийг өөрөөр (TrimSpace) хэвийн болгодог байв. Одоо `EsignService.Settings()`
  нэг уншилтыг өгч, дэлгэц болон probe түүнийг ашиглана; token-ийг `NewEsignService`-д нэг удаа
  `TrimSpace` хийнэ. Хаана: `backend/internal/platform/hsm/esign.go`,
  `backend/internal/workspace/signing/handlers_settings.go`.
- **e-ID RP нэр:** `EID_RP_NAME` тохируулаагүй үед нэвтрэлтийн клиент «Gerege Nexus», гарын үсгийн
  клиент брэндийн нэрийг утсанд харуулдаг байв. Одоо хоёулаа `config.EIDRPName()`-ийг (анхдагч
  `config.BrandName()`) ашиглана. Хаана: `backend/internal/platform/config/eid.go`,
  `identity/eid/eid.go`, `identity/eidmongolia/eidmongolia.go`, `docs/systems/EID.md`.
- **PUBLIC_ORIGIN уншилт:** mailrail, identity, eid, integration, ssoprovider, person тус тусдаа
  `PUBLIC_ORIGIN`-ийг өөр анхдагчтай уншиж, хуудасны холбоосыг API-ийн origin (`:8080`)-оос
  бүтээдэг байв. Одоо хуудасны холбоос `config.WebOrigin()`, API callback/issuer `config.SelfOrigin()`
  ашиглана; `PUBLIC_ORIGIN` тохируулсан үед утга өөрчлөгдөхгүй. `env_reads_test` allowlist,
  `docs/systems/NOTIFY.md` шинэчлэгдсэн.

Шалгасан: статик уншилт, `gofmt -l`; тест/build CI дээр.
