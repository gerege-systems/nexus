### Security — App-ийн route бүр хэн дуудаж болохоо хэлдэг болов; хэлээгүйг платформ нэрлэнэ (2026-11-12)

- **Юу:** `pkg/nexus`-д route-ийн зарлалт нэмэгдэв. Route нь gate-ийн ард эрхтэй
  (`RoutePermissionPrefix` эсвэл route дээрх `nexus.RequirePermission`), эсвэл gate-ийн ард
  `nexus.MembersOnly()` (аппыг суулгасан байгууллагын гишүүн бүр), эсвэл gate-гүй `nexus.Public()`
  (session-гүй, зориуд) байж хэн дуудаж болохоо хэлнэ; `RegisterPersonRoutes`-ийн person gate
  өөрөө зарлалт. Юу ч хэлээгүй route-ыг платформ эхлэхдээ апп бүрээр нэг `WARN` мөрөөр нэрлэнэ
  (`a module's routes do not say who may call them`, `app_id`, `count`, `routes`), шинэ
  `nexustest.RequireDeclaredRoutes(t, m)` тийм route бүрд аппын тестийг унагана.
- **Яагаад:** `RegisterRoutes` үндсэн router-ыг авдаг тул gate-ийг мартсан route session-гүй
  хариулна, gate-ийн ард эрхгүй үлдсэн route-ыг байгууллагын гишүүн бүр дуудна — аль нь ч build,
  тест унагадаггүй байв. Цөмийн route-уудыг `route_policy_test.go` барьдаг; distribution-д тийм
  шалгалт байгаагүй (backend шинжилгээ R11).
- **App зохиогч / distribution юу хийх вэ:** **ажиллуулахын тулд юу ч хийх шаардлагагүй.** Экспортын
  signature өөрчлөгдөөгүй, route бүр өмнөх шигээ хариулна (өчигдөр 200 өгдөг байсан route өнөөдөр
  403 өгөхгүй), хуучин хэв маяг (`AccessPolicy`-ийн угтвар, route дээрх `RequirePermission`)
  өөрчлөлтгүйгээр зарлалт гэж уншигдана. Шинэчилсний дараа эхлэлийн логт дээрх `WARN` гарвал
  нэрлэгдсэн route бүрд `nexus.RequirePermission`, `nexus.MembersOnly()` эсвэл `nexus.Public()`-ийн
  тохирохыг нэмнэ, CI-даа `nexustest.RequireDeclaredRoutes`-ийг дуудна. Handler дотроо эрхээ
  шалгадаг route `nexus.MembersOnly()`-оор тэмдэглэгдэнэ; өөрийн бичсэн middleware зарлалт болохгүй.
- **Зан төлөв:** зарлалтыг middleware-ийн буцаасан handler-аас уншина (`nexus.RouteAccessOf`) —
  chi route бүртгэхдээ хийдэг дуудлагыг л давтана, хүсэлт явуулахгүй, app-ийн handler ажиллахгүй.
  `nexus.MembersOnly()` нь gate нэвтрүүлээгүй хүсэлтэд 401 өгнө (шинэ API, gate-ийн гадна мартагдсан
  ч нээгдэхгүй). `RequirePermission`-ий хариу өөрчлөгдөөгүй. Хуудас (`/r/…`) ба консолын route
  шалгагдахгүй — тэдгээрийн mount-ыг платформ өөрөө хаадаг.
- **Хаана:** [`routeaccess.go`](../backend/pkg/nexus/routeaccess.go) (`Public`, `MembersOnly`,
  `RouteAccess`, `RouteAccessOf`, `Gap`, `GateHandler`, `GateWorkspace`, `GatePerson`),
  [`permission.go`](../backend/pkg/nexus/permission.go),
  [`nexustest/http.go`](../backend/pkg/nexustest/http.go),
  [`appinstall/gate.go`](../backend/internal/workspace/appinstall/gate.go) (хоёр gate тэмдэглэгдэв),
  [`server/app/route_access.go`](../backend/internal/server/app/route_access.go),
  [`server/app/routes.go`](../backend/internal/server/app/routes.go);
  [`api.txt`](../backend/pkg/nexus/testdata/api.txt) шинэчлэгдсэн (зөвхөн нэмэлт);
  [App бичих](../docs/MODULES.md#route-бүр-хэн-дуудаж-болохоо-хэлнэ). Migration байхгүй, хувилбар
  ахиагүй.
- **Хэрхэн шалгасан:** `gofmt -l`, `go vet ./...`, `GOOS=linux GOARCH=amd64 go build ./...`,
  `CGO_ENABLED=0 go test ./...` (DB шаарддаг тестүүд алгасагдсан), өөрчлөгдөөгүй
  `backend/testdata/canary` шинэ SDK-тэй тестээ давсан. Шинэ тестүүд:
  `TestARouteSaysWhoMayCallItOrIsNamed`, `TestReadingADeclarationServesNothing`,
  `TestTheMarkersServeWhatTheyDeclare`, `TestADeclaredPermissionIsEnforcedBeforeTheHandler`
  (`pkg/nexus`); `TestTheKitNamesARouteThatDoesNotSayWhoMayCallIt` ба хоёр хамтрагч
  (`pkg/nexustest`); `TestTheRoutesAModuleLeavesUndeclaredAreNamed`,
  `TestAPermissionPrefixDeclaresEveryRouteBehindTheGate`,
  `TestStartUpNamesUndeclaredRoutesAndStillMountsThem` (`internal/server/app`, DB-гүй).
  `TestADeclaredPermissionIsEnforcedInFrontOfTheHandler` (бодит session, DB шаардана) локалд
  ажиллаагүй — CI-д ажиллана.
- **Үлдсэн:** хэлээгүй route-ыг татгалзах (mount хийхгүй байх) нь одоо ажиллаж буй аппыг эвдэх
  өөрчлөлт тул хийгээгүй — одоогоор зөвхөн сануулга ба аппын тест.
  `pkg/appsdk/modulehost` өөрийн gate-ийг тэмдэглээгүй, эхлэлийн сануулга гаргахгүй.
