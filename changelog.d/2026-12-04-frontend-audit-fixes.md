### Fixed — frontend: аудитын засварууд (гаралт, live stream, камер, e-ID poll, classic redirect) (2026-12-04)

- **Өмнө:** киоск ба shell-ийн «Гарах» `/auth/logout` амжилтгүй болсныг үл тоож дараагийн дэлгэц рүү шилждэг байсан —
  киоскт өмнөх зочны session амьд үлдэж, дараагийн хүн «Энэ та мөн үү?» харж болох байв. `/api/v1/me/live` 502 гэх мэт
  stream биш хариу авбал дахин нээгддэггүй байв. QR камер нь getUserMedia хариулахаас өмнө unmount болбол урсгалаа
  хаадаггүй, эцэг render бүрд дахин асдаг байв. e-ID гарын үсгийн poll 403/404-д мөнхөд давтаж, цуцалсан ёслолын poll
  дахин сэргэж болдог байв. Киоскийн ажилтны горим `kind: "person"`-оор шүүдэг байсан (API `"personal"` илгээдэг).
  `UI_SWITCH`-тэй үед зөвхөн modern-д байдаг хуудас classic-д 404 өгдөг байв.
- **Одоо:** гаралт нэг удаа дахин оролдож, сервер баталсан (401 ч мөн) үед л шилжинэ; эс бол shell алдаа харуулж хэвээр
  үлдэнэ, киоск «Гарч чадсангүй» хаалттай дэлгэц харуулна. Live stream хаагдвал 3 с-ээс 1 мин хүртэл өсөх завсартай дахин
  нээгдэж, listener-ээ дахин холбоод бүгдэд «дахин унш» гэнэ. QR камер mount бүрд нэг л удаа асаж, хоцорсон урсгалыг
  хаана. e-ID poll 403/404 эсвэл 10 дараалсан алдааны дараа алдааны төлөвт зогсоно; ёслол бүр өөрийн ticket-тэй.
  Ажилтны горим `PERSONAL` тогтмолыг хэрэглэнэ. Classic: `/account/overview`→`/account/dashboard`,
  `/org/:org/overview`→`/org/:org/dashboard`, `/cp/settings`→`/cp/config`, `/dev/login`→`/dev/oidc`.
- **Яагаад:** frontend аудит (main 1d674eb4) — нийтийн төхөөрөмж дээр өөр хүний session үлдэх эрсдэл ба тасарсан
  бодит цагийн шинэчлэл.
- **Хаана:** `frontends/modern/src/shell/sign-out.ts`, `shell/layout.tsx`, `features/dev/console-frame.tsx`,
  `features/line/parts.tsx`, `features/line/kiosk-line.tsx`, `shared/live.ts`, `portals/me/profile/qr-scan.tsx`,
  `features/esign/eid-sign-view.tsx`, `shared/i18n/web.ts`, `shared/i18n/addons/line.ts`, `tests/sign-out.test.ts`;
  `frontends/classic/next.config.ts`.
- **Шалгасан:** статикаар (код уншиж) л; тест, build, typecheck локалд ажиллуулаагүй — CI-аар баталгаажна.
