### Fixed — ARCHITECTURE.md болон кодын тайлбарууд кодоо гүйцэв (2026-11-12)

- **Юу:** зан үйл өөрчлөгдөөгүй, зөвхөн баримт ба тайлбар.
  - [`ARCHITECTURE.md`](../docs/ARCHITECTURE.md): «182 өөр замын 75» → 352 / 95 (`routes.txt`-ээс
    тоолсон, «Хэмжсэн хэмжээс» хүснэгттэй ижил); middleware гинжид `EmbedCookies`, `LimitBody`,
    `failClosed` нэмэгдсэн (`server.go`-ийн дарааллаар); цөмийн багцын жагсаалт
    `ls backend/internal/platform`-тай тулгагдсан (байхгүй `eidflow`, `memo`, `appcatalog`, `eidrp`,
    `eidsign`, `gemini` нэрс одоогийн замаар); composition root нь `internal/server`, `pkg/host` нь
    түүний нийтийн хаалга; person-ий import дүрмийг `workspace_layers_test.go` шалгадаг.
  - Кодын тайлбар: `internal/server/run.go` («public package» биш — нийтийн хаалга нь `pkg/host`),
    `workspace/person/person.go` (`planes_test.go` → `workspace_layers_test.go`),
    `server/app/routes.go`, `server/app/capabilities.go`, `pkg/nexus/identity_rails.go` (репод байхгүй
    «ADR 0001 / 0002»-ын ишлэл хасагдсан), `workspace/auth/ratelimits.go`,
    `workspace/profile/organisation.go` (одоо цагаар `internal/apps/...`-ийг заасан хоёр мөр).
- **Яагаад:** шинжилгээний R14. Тоонуудын ихэнх нь #152-д засагдсан; энэ нь үлдсэн хэсэг.
- **Хэрхэн шалгасан:** тоог `routes.txt`-ээс командаар нь тоолсон; `gofmt -l` хоосон.
- **Үлдсэн:** `internal/apps/...`-ийг дурдсан бусад 11 тайлбар нь өнгөрсөн цагийн түүх (хэзээ, хаашаа
  нүүсэн) тул үнэн хэвээр — хөндөөгүй. Тайлбар дахь түүхийн хүүрнэлийг бүхэлд нь цэгцлэх нь тусдаа ажил.
