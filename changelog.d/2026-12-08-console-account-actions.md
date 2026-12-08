### Added — консол хүний бүртгэлийг удирдана (2026-12-08)

- **Өмнө:** операторын консол (`/api/platform/v1`) хүнийг түгжээнээс гаргах, session цуцлах,
  нэвтрэх холбоос илгээхээс өөр юу ч хийж чаддаггүй байв; session цуцлахад device grant (аппын
  refresh token) хэвээр үлдэж, апп шинэ session гаргаж чаддаг байв.
- **Одоо:** шинэ endpoint-ууд (шалтгаантай, аудиттай, нэг транзакцид):
  - `POST /people/{id}/deactivate`, `/activate` (`tenant.suspend`) — `users.active`; идэвхгүй
    болгоход session ба device grant цуцлагдана.
  - `POST /people/{id}/2fa/reset` (`support.act`) — `user_totp`, `user_recovery_codes` устгана.
  - `DELETE /people/{id}/passkeys/{passkeyID}` (`support.act`).
  - `POST /people/{id}/identities/unlink` `{kind: "eid"|"sso", issuer, subject}` (`support.act`) —
    хүний өөрийн unlink-ийн хамгаалалтыг (`identity.Unlink`) дахин ашиглана: сүүлийн нэвтрэх замыг
    салгахгүй (409).
  - `POST /people/{id}/deletion` (`tenant.delete`) / `DELETE /people/{id}/deletion`
    (`tenant.suspend`) — хүний өөрийн «бүртгэл устгах»-тай ижил `registry.schedule_account_deletion`;
    ганц админ бол 409.
  - `POST /people/{id}/sessions/revoke` device grant-ийг ч цуцалж, `device_grants` тоог буцаана.
  - `GET /people/{id}` нь `totp_enabled`, `passkeys`, `deletion_scheduled_at`-ийг нэмж буцаана.
- **Яагаад:** дэмжлэгийн ажилтан бүртгэлийг идэвхгүй болгох, алдсан 2FA/passkey-г цэвэрлэх,
  устгалын хүсэлтийг хүний өмнөөс хийх боломжгүй байсан.
- **Хаана:** `backend/internal/console/support/accounts.go`, `support.go`, `handlers.go`,
  `backend/internal/console/people/people.go`, `backend/internal/workspace/identity/unlink.go`
  (`Unlink` экспортлогдсон), migration `00240_console_manages_people.sql` (операторын ролд баганын
  grant, `console_unlinks_eid_identities`/`console_unlinks_sso_identities` policy,
  `schedule_account_deletion`-ийг консолд нээсэн), `internal/server/testdata/routes.txt`.

Шалгасан: `accounts_db_test.go`, `people_db_test.go` (CI); локалд зөвхөн `gofmt -l`.
