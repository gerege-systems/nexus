### Added — `PersonOf` e-ID-ийн нэрийг буцаана (`PersonIdentity.GivenName`, `Surname`) (2026-11-15)

- **Юу:** `nexus.PersonOf` регистрийн дугаарын хажуугаар e-ID-ийн илгээсэн нэр, овгийг буцаана.
- **Яагаад:** gerege.mn-ийн нийгмийн сүлжээ хүнийг жинхэнэ нэрээр нь харуулна; тэр нэрийг хэн ч гараар бичээгүй байх ёстой.
  Модуль цөмийн `registry` хүснэгтийг шууд уншихгүй.
- **Хаана:** `backend/pkg/nexus/person.go`, `backend/internal/workspace/appinstall/person_identity.go`
  (`registry.own_eid_identity` — зөвхөн өөрийнхийг).
- **Шалгасан:** `appinstall/person_identity_db_test.go`.
- **Distribution:** юу ч өөрчлөх шаардлагагүй; нэмэлт талбар.
