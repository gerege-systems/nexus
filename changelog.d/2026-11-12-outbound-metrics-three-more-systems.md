### Changed — Гадагш дуудлагын хэмжилт дөрвөөс долоон систем болж, баримт яг юу хэмжигддэгийг нэрлэдэг болов (2026-11-12)

- **Юу:** `external_request_duration_seconds{system,operation,status}` дээр гурван систем нэмэгдсэн:
  `gerege_api` (`send_email`, `send_sms` — Gerege API Gateway), `registry` (`catalog`,
  `core_releases` — аппын бүртгэл), `apns` (`push`). Label-ийн олонлог хаалттай хэвээр: URL, хост,
  байгууллага, хэрэглэгч label болохгүй. APNs-ийн хувьд Apple-ийн өгсөн хариу (татгалзсан токен ч)
  амжилттай дуудлага, зөвхөн хариу ирээгүй нь алдаа. Консолын «Гадаад системүүд» жагсаалтад мөн гурав
  нэмэгдсэн (хэмжилтгүй бол `unknown`).
- **Яагаад:** [`ARCHITECTURE.md`](../docs/ARCHITECTURE.md) «дуудлага бүр хэмжигдэнэ» гэж байсан ч
  зөвхөн `eid`, `esign`, `gemini`, `emailverify` хэмжигддэг байв (шинжилгээний R13).
- **Хаана:** `backend/internal/platform/telemetry/external.go`, `platform/geregecore/email.go`,
  `platform/sms/sms.go`, `platform/catalog/fetch.go`, `platform/corerelease/corerelease.go`,
  `workspace/pushtokens/apns.go`, `console/observability/observability.go`; баримт —
  `ARCHITECTURE.md` (хэмжигддэг долоо ба хэмжигддэггүй дуудлагын жагсаалт),
  [`RUNBOOKS.md`](../docs/RUNBOOKS.md), [`systems/README.md`](../docs/systems/README.md),
  [`systems/MONITORING.md`](../docs/systems/MONITORING.md).
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`; build ба тестийг PR-ийн CI баталгаажуулна.
- **Үлдсэн:** гарын үсгийн ёслолын TSA/OCSP/CRL/CA дуудлага, Gerege Core-ийн лавлах (олдоогүй гэсэн
  хариу алдаа биш тул тусад нь ангилах хэрэгтэй), консолын GitHub/GitLab дуудлага хэмжигдээгүй.
  Байгууллагын тохируулсан хаяг руу хийх дуудлага (webhook, MCP, OIDC, Drive, Dropbox) зориуд
  орхигдсон — тэдний буруу тохиргоо операторын дохиог өдөөх ёсгүй. `NexusExternalSystem*` дохионы
  дүрэм `system`-ээр бүлэглэдэг бол шинэ гурван системд мөн үйлчилнэ.
