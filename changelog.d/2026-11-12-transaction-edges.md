### Fixed — транзакцийн гурван захын тохиолдол: SMS, төхөөрөмжийн grant, хувилбарын pin (2026-11-12)

- **Утасны код — SMS транзакцийн гадна.** `POST /profile/phone/start` кодын мөрийг эхлээд commit хийж,
  дараа нь SMS илгээнэ. Урьд нь gateway-ийн дуудлага (15 с × 2 оролдлого) нээлттэй транзакц дотор явж,
  удаашрахад `idle_in_transaction_session_timeout` (30 с) session-ийг тасалдаг байв — код утсанд
  очсон, мөр нь байхгүй.
  - **Илгээлт бүтэлгүйтвэл:** дөнгөж бичсэн мөрийг устгана (`forgetPhoneCode`, хүсэлтийн цуцлалтаас
    хамаарахгүй, 5 с) — rollback хийдэг байсантай адил, амжилтгүй илгээлт дахин илгээх хүлээлт
    эхлүүлэхгүй, цагийн тоонд орохгүй; хариу урьдын адил 502 `sms_failed` / `sms_rejected`.
    Устгаж чадаагүй бол ERROR бичээд үлдээнэ: кодыг хэн ч аваагүй, мөр хугацаандаа дуусна.
  - **Өөрчлөгдсөн нэг зүйл:** өмнөх код одоо commit-оор хүчингүй болдог тул илгээлт бүтэлгүйтсэн ч
    хүчингүй хэвээр (урьд нь rollback-аар сэргэдэг байв). Хүн дахин код авна.
  - Хугацааг сангийн цагаар тооцдог өнөөдрийн өөрчлөлт хэвээр.
- **Төхөөрөмжийн grant — session олгох үед холболт барихгүй.** `POST /auth/device-grants/refresh`
  grant-ийн мөрийг `FOR UPDATE`-ээр түгжсэн транзакцаа нээлттэй бариад `FirstTenantFor`,
  `IssueSession`-ийг pool-оос **хоёр дахь** холболтоор дууддаг байв: pool-ийн хэмжээтэй тэнцүү тооны
  refresh зэрэг ирэхэд бүгд хоёр дахь холболтоо хүлээж гацна. Одоо: (1) богино транзакцид түгжиж
  шалгаад суллана, (2) транзакцгүйгээр session олгоно, (3) дахин түгжиж **дахин шалгаад** зарцуулж,
  залгамжлагчийг бичнэ. Хоёр шалгалтын хооронд өөр хүсэлт grant-ийг зарцуулсан бол урьдын адил
  давхар хэрэглээ гэж үзнэ: гэр бүл цуцлагдана, олгосон session цуцлагдана, 401.
  - Давхар хэрэглээний үед гэр бүлийг цуцлах commit унавал одоо ERROR бичнэ (урьд нь `_ = tx.Commit`).
- **Хувилбарын pin — upgrade-ийн транзакцид.** Pin-тэй суулгацыг гараар шинэчлэхэд pin нь хувилбартай
  **нэг UPDATE**-ээр шилжинэ. Урьд нь транзакц commit болсны дараа тусдаа statement-ээр бичдэг байсан
  тул хооронд нь унавал суулгац шинэ хувилбар дээр, pin хуучин дээр үлддэг байв. Зөвхөн шинэчилсэн
  аппын pin шилжинэ; дагалдаж шинэчлэгдсэн хамаарлууд, авто-шинэчлэл, суулгалт урьдын адил.
- **Хаана:** [`profile/phone.go`](../backend/internal/workspace/profile/phone.go),
  [`auth/device_grant.go`](../backend/internal/workspace/auth/device_grant.go) (`withGrant`, `grant.refusal`),
  [`appinstall/installer.go`](../backend/internal/workspace/appinstall/installer.go)
  (`installOrUpgradeMovingPin`), [`installer_lifecycle.go`](../backend/internal/workspace/appinstall/installer_lifecycle.go).
  Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй:
  `TestAPhoneCodeThatWasNotSentLeavesNothingToWaitFor` (gateway татгалзахад 502, мөр үлдэхгүй, дараагийн
  оролдлого 429 биш 200); `TestADeviceGrantRefreshHoldsNoConnectionWhileItIssuesTheSession` (нэг холболттой
  pool дээр refresh дуусна); `TestAnUpgradeOnPurposeTakesThePinWithTheVersion`; одоо байгаа
  `TestADeviceGrantKeepsAPhoneSignedIn` (зарцуулсан токен гэр бүлийг цуцална) хэвээр ногоон байх ёстой.
- **Үлдсэн:** нэг refresh одоо grant-ийн мөрийг хоёр удаа уншина (хоёр богино транзакц).
