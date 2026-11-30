### Added — Мессенжер P2P-ийн 1-р шат: дохиолол (2026-11-30)

- **Юу:** `POST /api/v1/messages/conversations/{id}/signal` ярианы өөр оролцогчид WebRTC offer, answer, ICE candidate-ийг
  `pg_notify('nexus_signal')` → live урсгалын `event: signal`-аар дамжуулна, хадгалахгүй. Мессеж бүр `sender_peer`
  (тэр ярианд л утгатай нэр) авна — иргэнд ажилтны account id өгөхгүй хэвээр. Frontend: `features/messages/peer.ts`
  (`dial`, `answer`), `shared/live.ts`-ийн `onSignal`.
- **Яагаад:** 2-р шатын P2P файл дамжуулалтын холболт ([MESSAGES_P2P.md](../docs/MESSAGES_P2P.md#1-р-шат-дохиолол)).
- **Шалгасан:** DB тест (оролцогч хүрнэ; гадны хүн, өөртөө, account id-аар — үгүй; payload), live hub-ийн тест,
  `wire`-ийн тест (offer-оос өмнөх candidate хадгалагдана, gate).
- **Үлдсэн:** дэлгэцэнд холбох (2-р шат), хоёр хөтчийн e2e.
