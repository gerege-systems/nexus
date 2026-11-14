### Added — Бусдын мэдээллийг авах бол өөрийнхөө мэдээллийг өгнө (2026-11-14)

- **Юу:** мэдээлэл хуваалцах хүсэлтийг эзэн зөвшөөрөхөд хүсэгчийн ижил төрлийн мэдээлэл эзэнд хариу
  хуваалцагдана (ижил хугацаатай); аль нэгийг цуцлахад нөгөө нь хамт цуцлагдана. Migration 00215:
  `profile_shares.reciprocal_of`, `registry.profile_counterparts`, `respond_profile_share`, `end_profile_share`.
  Хүсэх цонх ба зөвшөөрөх карт үүнийг урьдчилан хэлнэ.
- **Яагаад:** хэрэглэгчийн зарчим — нэг талын мэдээлэл цуглуулалтгүй, тэгш солилцоо.
- **Мөн:** чатын мессежийн хажуугийн нүүрний зураг толгойнхтой адил 40px.
- **Шалгасан:** `TestWhoAsksGivesTheirOwnBack`, `go test ./internal/workspace/profiledetail ./db/migrations`,
  frontend-ийн бүх тест, tsc, i18n; [PROFILE_DETAILS.md](../docs/PROFILE_DETAILS.md#багц-ба-хүсэлт).
