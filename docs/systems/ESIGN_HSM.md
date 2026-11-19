# Gerege eSign HSM

Gerege eSign — сервер талын тоног төхөөрөмжийн модуль (HSM) дээр PDF-д PKCS#7 гарын үсэг зурдаг
үйлчилгээ. Энэ нь `documents` app-ийн хоёр гарын үсгийн рэйлийн нэг — **HSM** рэйл. Кодоос уншиж
бичсэн (2026-11-19) — зорилго биш, одоогийн байдал.

[Дэд системүүд](README.md) · [Баримт ба гарын үсэг](../SIGNING.md) · [e-ID Mongolia](EID.md) ·
[Runbook](../RUNBOOKS.md)

---

## Хоёр рэйлийн дунд

[SIGNING.md](../SIGNING.md)-ийн хүснэгтийг давтахгүй, гол ялгаа нь:

| | HSM (энэ хуудас) | e-ID |
| --- | --- | --- |
| Хувийн түлхүүр | eSign үйлчилгээний HSM-д — клиент зөвхөн base64 PDF солилцоно | Иргэний төхөөрөмжид |
| Иргэн юу хийх вэ | Утас + civil id-ээр гэрчилгээгээ нотолж, гарын үсгийн зураг өгнө | PIN2 |
| Урсгал | Синхрон, нэг хүсэлт | Асинхрон, poll |
| Хуулийн хүч | Энгийн | Баталгаажсан (qualified) |

Хоёр рэйл хуулийн хувьд солигдохгүй. Тиймээс анхдагч нь e-ID (`DefaultPolicy().DefaultProvider = EID`), харин
шинэчлэлт аль хэдийн HSM дээр ажиллаж буй байгууллагаас гарын үсгийг булааж авахгүйн тулд анхдагч бодлого
хоёр рэйлийг хоёуланг нь зөвшөөрнө (`backend/internal/workspace/signing/domain.go`).

Код:

- [`backend/internal/platform/hsm/esign.go`](../../backend/internal/platform/hsm/esign.go) — клиент (`EsignService`).
  Өмнө нь `identity/gerege`; гадагш чиглэсэн клиент тул аль ч plane-д харьяалагдахгүй.
- [`backend/internal/workspace/signing`](../../backend/internal/workspace/signing) — `/api/v1/esign/*` handler-ууд,
  бодлого, тохиргоо (`handlers_hsm.go`, `handlers_settings.go`).

## Wire дуудлагууд

Хоёр `POST`, JSON:

```
POST {ESIGN_LOGIN_URL}   (https://hsm.gerege.mn/esign/login)    гэрчилгээ шалгах
     {"phoneNo": "...", "civilId": "...", "data": "..."}
  →  {"IsValid": true, "SubjectDN": {"givenname","surname","uid","cn"}, ...}

POST {ESIGN_SIGN_URL}    (https://hsm.gerege.mn/signer/signpdf) PDF-д гарын үсэг
     {"MSISDN": "976…", "x","y","width","height","page_number",
      "signature_text", "pdf64", "signature_image64", "extra_images": []}
  →  {"base64pdf": "...", "message": "..."}

Authorization: Basic <ESIGN_TOKEN>      (токен хоосон бол header илгээхгүй)
```

- **Гэрчилгээ шалгах** (`CheckCertificate`) — `IsValid` худал бол `ErrCertificateInvalid`; `SubjectDN.uid`
  нь өгсөн civil id-тай таарахгүй бол `ErrCertificateMismatch`.
- **Гарын үсэг** (`SignPDF`) — eSign нь координатыг **зүүн дээд** булангаас тоолно: `(x, y)` нь хайрцгийн
  зүүн дээд булан, өргөн баруун тийш, өндөр доош; зураг хайрцгийн доод ирмэгт бэхлэгдэнэ. Хуудас `0` эсвэл
  хуудасны тооноос их бол сүүлийн хуудас (`hsm.PDFPageCount`). Хүсэлтэд өгөөгүй байрлалын талбарыг
  байгууллагын тохиргооноос (`/settings/placement`) нөхнө. `MSISDN` = `976` + утасны дугаар.
- **Хязгаар.** Нэг дуудлага `SignTimeout` = 30 секунд. Хариу 48 MiB хүртэл (25 MB PDF base64-ээр ~34 MB).

**Яагаад 30 секунд вэ.** Серверийн write deadline 40 секунд (`internal/server/run.go`: `eid.PollWindow` 25 с + 15 с). Үүнээс удаан хүлээсэн клиент
баримтад гарын үсэг зурж, хадгалаад, хөтчид 502 өгнө — тэгээд хөтчийн давталт HSM-ээс хоёр дахь удаагаа
гарын үсэг хүснэ. 30 + `markSignedTimeout` (5 с) нь deadline-д багтана; `internal/server/timeouts_test.go` хоёрыг тулгана.

## Платформын endpoint-ууд

Бүгд `/api/v1/esign` дор, tenant auth-тай, impersonate хийж буй операторт хаалттай (`auth.RefuseImpersonated`):

| Endpoint | Эрх | Юу хийх |
| --- | --- | --- |
| `POST /cert/check` | `signing.sign` | `CheckCertificate`; амжилтгүй оролдлого гарын үсгийн логт бичигдэнэ |
| `POST /documents/{id}/sign` | `signing.sign` | `SignPDF`, хариуг PDF мөн эсэхийг шалгаад `SIGNED` болгоно |
| `GET /settings` | `signing.read` | `hsm` хэсэг: URL-ууд, `mock_mode`, `has_token`, `enabled`, сүүлийн probe |
| `POST /settings/hsm/test` | `signing.manage` | Холболтын probe |
| `PUT /settings/placement` | `signing.manage` | Гарын үсгийн анхдагч байрлал |
| `PUT /settings/policy` | `signing.manage` | `require_eid`, `default_provider` … |

**HSM зурсны дараа.** Үр дүнг хүсэлтийн context-оос салгаж (5 с) бичнэ: HSM дээр байгаа ч энд байхгүй гарын
үсэг бол давталт хоёр дахь удаа зурах гарын үсэг. Өөр хүсэлт баримтыг түрүүлж зурсан бол HSM-ийн гарын үсэг
алга болохгүй — логт `superseded: document already signed`, audit-д `esign.signature_superseded`.

**Бодлого.** `require_eid` асаалттай байгууллагад `cert/check` ба `sign` 403 («the HSM rail is disabled») —
үгүй бол toggle зөвхөн чимэглэл болж, endpoint-ыг шууд дуудсан хэнд ч зурах байсан. e-ID тохируулаагүй
суулгацад `require_eid`-ийг асааж болохгүй (`EID_NOT_CONFIGURED`) — тэгвэл байгууллага юу ч зурж чадахгүй
болно. HSM рэйлд гарын үсэг зурагч нь чөлөөт текст тул `allow_self_sign` шалгагдахгүй.

## Орчны хувьсагч

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `ESIGN_LOGIN_URL` | `platform/hsm/esign.go`, `signing/handlers_settings.go` | `https://hsm.gerege.mn/esign/login` | Гэрчилгээ шалгах |
| `ESIGN_SIGN_URL` | мөн адил | `https://hsm.gerege.mn/signer/signpdf` | PDF-д гарын үсэг |
| `ESIGN_TOKEN` | мөн адил | — | `Authorization: Basic <токен>` гэж тэр чигээр нь илгээнэ |
| `ESIGN_MOCK_MODE` | `config.MockEnabled` | `false` (compose: `true`) | Доор |

Утгууд байгууллагын тохиргоо биш, суулгацын баримт — тиймээс тохиргооны дэлгэц DB-ээс биш процессын env-ээс
уншина, токеныг хэзээ ч буцаахгүй (`has_token` л).

## Mock горим

`ESIGN_MOCK_MODE=true` бол HSM руу юу ч явахгүй: гэрчилгээ шалгалт «Бат Болд»-ыг хүчинтэй гэж буцаана,
`SignPDF` **баримтыг өөрчлөлтгүй** буцаана.

Өмнө нь дүрэм `ESIGN_MOCK_MODE != "false"` байсан — mock анхдагчаар асаалттай, production compose ESIGN_*
тавьдаггүй тул байршуулсан суулгацад зурсан баримт бүр `SIGNED` төлөвтэй, байт-байтаар гарын үсэггүй
хадгалагдаж байсан. Одоо mock зөвхөн флагаар асна, production энэ флагтай **асахгүй** («it stores unsigned
documents as signed», `config.refuseIdentityMocks`). `docker-compose.yml` локалд анхдагчаар `true`.

## Унавал эсвэл тохируулаагүй бол

Upstream-ийн текстийг клиент рүү хэзээ ч дамжуулахгүй (civil id агуулж болно) — логт зөвхөн статус ба
мессежийн урт:

| Нөхцөл | Хариу |
| --- | --- |
| eSign гэрчилгээ / хүсэлтийг татгалзсан (4xx, `IsValid` худал) | 400 `CERTIFICATE_INVALID` |
| `uid` нь civil id-тай таарахгүй | 400 `CERTIFICATE_INVALID` |
| Гарын үсэг зурахаас татгалзсан (4xx эсвэл хоосон PDF) | 502 `HSM_REJECTED` |
| Хүрэхгүй, timeout, 5xx | 502 `HSM_UNAVAILABLE` («eSign үйлчилгээ одоогоор ажиллахгүй байна») |
| Хариу base64 эсвэл PDF биш | 502 `HSM_BAD_RESPONSE` |

5xx-ийг «гэрчилгээ буруу» гэж уншуулахгүйн тулд 4xx-ээс ялгана. Давтан оролдлого байхгүй.

**Токенгүй.** Клиент header-гүйгээр дуудна; тохиргооны дэлгэц `enabled: false` харуулна.

**Probe** (`/settings/hsm/test`) нь `CONNECTION-TEST` гэсэн зориуд буруу civil id-аар `CheckCertificate`
дуудна. Татгалзал = амжилттай хүрсэн; зөвхөн тээврийн алдаа (`no such host`, `connection refused`, `x509:`,
timeout…) амжилтгүй. Үр дүн тохиргоонд хадгалагдаж, `esign.hsm_probed` audit бичигдэнэ.

Дуудлага бүр `external_request_duration_seconds{system="esign"}`-д `check_certificate` / `sign_pdf`
үйлдлээр хэмжигдэнэ. Дохио: [RUNBOOKS.md](../RUNBOOKS.md) — `NexusExternalSystemFailing` (`esign` — HSM-ийн
гарын үсэг зогсоно).
