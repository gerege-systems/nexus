### Security — Платформын өөрийн site дээрх mini app-ыг frame хийхээ больсон (2026-11-13)

- **Юу:**
  - `pkg/catalog.ValidateEmbedOrigin` (+ `SameSite`, public suffix list — `golang.org/x/net/publicsuffix`,
    go.mod-д indirect-ээс direct болсон, шинэ хамаарал биш): `embed: "iframe"` апп-ын `launch_url` нь
    суулгацын өөрийн origin-уудтай (`config.OwnOrigins`: `SSO_ISSUER`/`PUBLIC_ORIGIN`, `ALLOWED_ORIGINS`,
    `CONTROL_PLANE_HOST`, `MCP_HOST`, `DEVELOPER_CONSOLE_ORIGIN`) ижил site бол
    `POST /api/v1/miniapps/<slug>/launch` 403 буцаана.
  - Frontend: `ownSite` (`src/shared/miniapp-protocol.ts`) — `launchMiniApp` ижил host, дээд/доод host,
    хөрш host-ыг алдаа болгож, `/apps/ext/<slug>` одоо байгаа алдааны төлвөө харуулна.
- **Яагаад:** frame `allow-scripts allow-same-origin`-тэй; өөрийн origin дээрх хуудас sandbox-оо авч
  shell-д хүрэх боломжтой байсан, `launch_url`-ийг зөвхөн `https` эсэхээр шалгадаг байв (дотоод шинжилгээ
  security M11).
- **Нийтлэгч анзаарах зүйл:** суулгацын домэйны дэд домэйн дээр (жишээ нь `loyalty.<домэйн>`) байрласан
  mini app frame-д нээгдэхгүй болно — тусдаа домэйн эсвэл `embed: "new_tab"`.
- **Зан үйл өөрчлөгдсөн: одоогоор зөвхөн анхааруулна.** 403 ба shell-ийн татгалзалт зөвхөн
  `apps.isolation = enforce` үед. `warn` (анхдагч) үед апп өмнөх шигээ нээгдэнэ: launch-ийн хариу
  `"isolation": "warn"`-тэй ирж, frontend `ownSite`-аар татгалзахгүй; серверт
  `app_isolation_violations_total{rule="miniapp_same_site"}`, апп бүрээр процесст нэг WARN лог, консолын
  «Тохиргооны анхааруулга»-д апп id. Консол анхааруулгагүй болмогц `enforce`; дараагийн release-үүдийн
  нэгд анхдагч `enforce` болно.
- **Хаана:** `backend/pkg/catalog/embed.go`, `backend/internal/platform/config/origins.go`,
  `backend/internal/workspace/appinstall/{miniapp,isolation}.go`, `backend/go.mod`, `frontend/src/shared/miniapp-{protocol,launch}.ts`,
  [Mini App](../docs/MINI_APPS.md).
- **Хэрхэн шалгасан:** `pkg/catalog/embed_test.go` (өөрийн origin, порт, хөрш, дээд домэйн, IP,
  localhost татгалзагдана; өөр site, `new_tab`, module нэвтэрнэ; `co.uk`), `config/origins_test.go`,
  `frontend/tests/miniapp-protocol.test.ts` (`ownSite`), `appinstall/isolation_test.go` (`enforce` үед
  татгалзана, `warn` үед нээгдэж анхааруулга нэг удаа). Зөвхөн CI дээр гүйнэ — локалд тест, build
  ажиллуулаагүй.
- **Үлдсэн:** каталог хүлээн авах үед биш, launch үед шалгана (каталог олон суулгацад нэг) — цэс тэр апп-ыг
  харуулсаар, нээхэд алдаа гарна. Browser-ийн `ownSite` public suffix list-гүй тул «үеэл» host-ыг
  (`x.nexus.<домэйн>` ба `loyalty.<домэйн>`) серверийн шалгалтад үлдээнэ. `pack.json` хуучирсан.
