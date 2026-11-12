### Added — Иргэншил e-ID-ээс, улсын кодын сан (2026-11-12)

- **Юу:** «Иргэншил» (`person.nationality`) e-ID-ийн талбар боллоо — гараар бөглөхгүй, засахгүй, e-ID апп дээр засна.
  e-ID иргэншлийг ISO 3166-1 alpha-3 кодоор (`MNG`) өгнө; нэрийг нь харуулахын тулд улсын кодын сан
  (`registry.countries`, 259 улс, Unicode CLDR 45-ийн монгол, англи нэрээр) өөрт хадгалагдана. Профайл, «Мэдээлэл ба
  хуваалцалт»-д «Монгол ✓» гэж гарна; танигдаагүй код бол кодоороо. Өмнө нь гараар бичсэн утга устгагдсан.
- **e-ID:** person блокийн `nationality` (эсвэл `citizenship`) уншигдаж claims-д хадгалагдана; e-ID одоогоор илгээгээгүй —
  илгээж эхэлмэгц дараагийн нэвтрэлтээс бөглөгдөнө. `pkg/nexus`-ийн SignerIdentity-д нэмээгүй (CODEOWNERS).
- **Хаана:** migration `00206_countries.sql`, `platform/eid` (Identity, session), `identity/eid`, `registry.profile_of`.
- **Шалгасан:** 00206 down/up; profiledetail DB тест («Монгол», баталгаажсан), e-ID session parse тест; локал mock e-ID-ээр.
