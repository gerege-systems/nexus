### Fixed — webhook илгээдэг болов, консолын тусламж, хөтчийн мэдэгдэл буцаж ирэв (2026-11-22)

- **Webhook:** `integration.DispatchEvent` дуудагддаггүй байсан тул webhook холболт юу ч хүлээн авдаггүй байв.
  Одоо байгууллагад `audit.Record`-оор бичигдсэн үйлдэл бүр (`audit.OnRecord`, хүсэлтийн замаас гадуур) үйлдлийн
  нэрээр event болж, идэвхтэй webhook бүр рүү гарын үсэгтэй очно. `RecordTx`-ийн үйлдэл явуулахгүй (commit-ээс
  өмнө бичигддэг). Тест: `internal/workspace/audit/listener_test.go`.
- **Консолын тусламж:** 1.8x-д audit дэлгэцтэй хамт санамсаргүй хасагдсан route-ууд буцав —
  `GET /api/platform/v1/people`, `POST …/people/{id}/{unlock,sessions/revoke,credential-link}` (`CapSupport`).
  Үйлдлүүд нь консолын хүний хуудсанд (`portals/admin/console/person-help.tsx`).
- **Хөтчийн мэдэгдэл (Web Push):** мэдэгдлийн дэлгэц нэгтгэгдэхэд асаах товч алга болсон байв; «Мэдэгдэл»-ийн
  гарчгийн хажууд буцав (`portals/me/home/browser-push.tsx`). Суулгацад VAPID түлхүүр байхгүй бол харагдахгүй.
