### Security — битүүмжлэлийн түлхүүрийг солих зам: хуучин түлхүүрээр уншдаг хоёр дахь түлхүүр (2026-11-12)

- **Юу:** `security.Open` одоо хоёр түлхүүр оролдоно. Эхлээд `INTEGRATION_ENCRYPTION_KEY`; GCM-ийн
  шалгалт унавал, шинэ заавал биш `INTEGRATION_ENCRYPTION_KEY_PREVIOUS` тавигдсан бол түүгээр.
  `security.Seal` үргэлж одоогийн түлхүүрээр бичнэ. **Шифрийн хэлбэр өөрчлөгдөөгүй** (nonce ‖ ciphertext,
  түлхүүрийн дугааргүй) — аль түлхүүр битүүмжилснийг GCM-ийн tag хэлнэ.
- **Яагаад:** суулгац ганц түлхүүртэй, солих замгүй байв: түлхүүр солигдох өдөр хадгалсан бүх нууц
  (TOTP, OIDC түлхүүр, холболтын токен) зэрэг уншигдахгүй болдог. Одоо хуучныг унших эрхтэй үлдээж
  байгаад дахин битүүмжилж болно.
- **Хамрах хүрээ:** бүх задлалт `security.Open`-оор дамждаг тул нэг засвар бүгдийг хамарна —
  операторын ба хэрэглэгчийн TOTP (`totp.Open`), OIDC гарын үсгийн түлхүүр, консолын нууцууд
  (`credentials`), байгууллагын холболтын secret/OAuth токен, хүний холболтын токенууд, e-ID v3-ийн
  `sessionSecret`, `nexus.SecretSealer`-ээр битүүмжилдэг app-ууд. (`PUSH_TOKEN_ENCRYPTION_KEY` нь өөр
  түлхүүр, өөр шифр — хөндөөгүй.)
- **Зан төлөв:** `…_PREVIOUS` тавиагүй бол урьдынхтай яг ижил. Хоёр түлхүүр хоёулаа таарахгүй бол
  урьдын алдаа үгчлэн (`the stored credential could not be decrypted (has INTEGRATION_ENCRYPTION_KEY
  changed?)`). Одоогийн түлхүүргүй, зөвхөн `…_PREVIOUS`-тай суулгац урьдын адил түлхүүргүйд тооцогдоно
  (`ErrNoEncryptionKey`). Хуучин түлхүүр үндсэнтэй ижил хэлбэрээр уншигдана (base64/hex 32 байт, эсвэл
  мөр → SHA-256); production-ийн асах шалгалт түүнийг шаардахгүй — үндсэн түлхүүрийг ч асах үед
  шалгадаггүй, хэрэглэх газар бүр шалгадаг хэвээр.
- **Операторт харагдах:** `…_PREVIOUS` тавигдсан үед асахад нэг WARN (`a previous sealing key is
  configured…`; одоогийн түлхүүргүй эсвэл хоёр түлхүүр ижил бол түүнийг хэлнэ), хуучин түлхүүрээр
  анх нээгдэхэд процесс бүр нэг WARN (`a stored credential was opened with the previous sealing
  key…`). Лог-д түлхүүр, нууц хэзээ ч орохгүй — зөвхөн хувьсагчийн нэр.
- **Хаана:** [`security/secretbox.go`](../backend/internal/platform/security/secretbox.go)
  (`PreviousEncryptionKeyEnv`, `keyFrom`, `previousKey`, `ReportSealingKeys`),
  [`server/run.go`](../backend/internal/server/run.go), [`.env.example`](../.env.example),
  [`docs/OPERATIONS.md` — Битүүмжлэлийн түлхүүрийг солих](../docs/OPERATIONS.md#битүүмжлэлийн-түлхүүрийг-солих),
  `env_reads_test.go`-ийн тайлбар. Migration, шинэ хамаарал байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр unit
  ([`secretbox_rotation_test.go`](../backend/internal/platform/security/secretbox_rotation_test.go)):
  хуучин түлхүүрээр битүүмжилсэн нь солигдсоны дараа нээгдэнэ (`Sealer`-ээр ч); солих үед битүүмжилсэн нь
  шинэ түлхүүрээр бичигдсэн (previous-ийг хассаны дараа нээгдэнэ, хуучнаар ганцаар нээгдэхгүй); хоёр
  буруу түлхүүр → нэг түлхүүртэй үеийн алдаатай үгчлэн ижил; previous-гүй бол солигдсон түлхүүр алдаа
  хэвээр; зөвхөн previous → `ErrNoEncryptionKey`; base64 хэлбэрийн previous.
- **Үлдсэн:** **дахин битүүмжлэх ажил бичигдээгүй.** Хэрэгтэй зүйл: битүүмжилсэн багана бүрийн бүртгэл
  (`operator.operator_accounts.totp_secret`, `registry.user_totp.secret`,
  `registry.oauth2_signing_keys.private_key_pem`, `operator.platform_credentials.ciphertext`,
  `workspace.integrations.secret_ciphertext`/`oauth_ciphertext`, `registry.person_connectors`-ийн
  `token`/`refresh_token`/`client_secret`/`oauth_verifier`; app-уудын өөрийн хүснэгтийг цөм мэдэхгүй тул
  `SecretSealer`-д «дахин битүүмжил» гэсэн гэрээ хэрэгтэй) ба мөр бүрийг нээгээд шинэ түлхүүрээр бичдэг,
  дахин ажиллуулахад аюулгүй багц ажил. Тэр болтол `…_PREVIOUS` хэвээр үлдэнэ. Баримтжуулсан дараалал:
  хоёр түлхүүр уншдаг хувилбарыг гаргах → replica бүрд шинэ түлхүүр + хуучныг `…_PREVIOUS`-д → дахин
  битүүмжлэх → баталгаажуулах (WARN алга болсон) → `…_PREVIOUS`-ийг хасах. `docs/OPERATIONS.md`
  өөрчлөгдсөн тул мэдлэгийн багц (`pack.json`) хуучирсан — CI-ийн «Knowledge pack» artifact-аас шинэчилнэ.
