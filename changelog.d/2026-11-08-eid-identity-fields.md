### Added — eID-ийн хүний мэдээлэл модульд (2026-11-08)

- **Юу:** `nexus.SignerIdentity`-д `CivilID`, `FamilyName`, `FirstNameEn`, `LastNameEn`, `BirthDate`, `Gender` нэмэгдэв —
  eID буцаадаг ч adapter хаядаг байсан хүний өөрийн мэдээлэл. Гэрээний талыг (иргэний бүртгэл, ургийн овог, төрсөн
  огноо, хүйс) баримтад бичих модульд хэрэгтэй. Танилтын арга, баталгаажуулалт, цаг зэрэг платформынх хэвээр үлдэнэ.
- **Хаана:** `backend/pkg/nexus/identity_rails.go`, `backend/internal/workspace/identity/eid/nexus_adapter.go`,
  `backend/pkg/nexus/testdata/api.txt`, `api_changes.txt`.
- **Шалгасан:** `go test ./pkg/nexus ./internal/workspace/identity/eid`.
