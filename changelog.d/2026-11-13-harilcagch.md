### Changed — «Түнш, түншлэл» → «Харилцагч», «Холбогдох хүсэлт» (2026-11-13)

- **Юу:** дэлгэцийн үгс (`shared/i18n/addons/partners.ts`, `messages.ts`, `details.ts`, `offerings.ts` — 32 түлхүүр,
  англиар «Connections»), түншлэлийн мэдэгдэл (`workspace/partners/partners.go`) ба цэсний шошго
  (`workspace/menu/menu.go`): «Харилцагчид», «Харилцагч нэмэх», «Холбогдох хүсэлт», «Харилцагчаас хасах».
  Түлхүүр, зам, API, хүснэгтийн нэр (`partners`) хэвээр.
- **Яагаад:** «Түншлэл» хэт албан, «Найз» хэт задгай санагдсан — хэрэглэгчийн сонголт.
- **Шалгасан:** `go test ./internal/workspace/menu ./internal/workspace/partners`, i18n ба messenger-ийн vitest.
