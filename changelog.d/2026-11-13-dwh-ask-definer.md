### Security — Агуулахаас асуух SQL reader role-оос гарч чадахгүй (2026-11-13)

- **Юу:** консолын «агуулахаас асуух» (`POST /dwh/ask`) загварын бичсэн SQL-ийг одоо `dwh.ask` функц дотор
  ажиллуулна: `SECURITY DEFINER`, эзэмшигч нь `gerege_nexus_dwh_reader` (NOLOGIN, NOINHERIT, ямар ч role-ийн
  гишүүн биш; `dwh`-д USAGE ба таван хүснэгтэд SELECT л). Функц read-only транзакц ба ≤ 5 сек
  `statement_timeout`-гүй бол ажиллахгүй, асуулгыг ямар нэг SQL-д наалгүй яг өгсөн хэвээр нь нэг cursor-оор
  нээж, мөрийг давталтаар `FETCH` хийж тоолон ≤ 200 буцаана (хязгаар SQL текстэд биш — review-ийн олдвор:
  `format('… (%s) AS q LIMIT n')`-д асуулга хаалт хааж LIMIT-ээс гарч чадах байв). Migrate-ийн role superuser
  биш бол migration унахгүй: функц эзэмшигчээ солилгүй үлдэж хэнд ч EXECUTE өгөгдөхгүй (NOTICE), `ask.go`
  400 «the query did not run» буцааж ERROR log-д superuser-ийн ажиллуулах `ALTER FUNCTION`/`GRANT`-ийг заана.
  Дуудах эрх зөвхөн `gerege_nexus_operator`-т. Транзакц үргэлж rollback (сессийн тохиргоо pooled холболтод
  үлдэхгүй). `selectOnly` ба мөрийн хязгаар хоёр дахь давхарга болж үлдсэн.
- **Яагаад:** өмнө нь SQL API-ийн login role-ийн сесс дотор `SET LOCAL ROLE gerege_nexus_dwh_reader`-ийн ард
  ажилладаг байв. `role` бол энгийн GUC тул SELECT дотроос сессийн анхны role руу буцаах боломжтой байсан —
  тэгвэл `tenant.read` эрхтэй дурын оператор асуултаараа агуулахаас гадуурх хүснэгтийг уншиж чадах байв.
  Security-definer функц дотор PostgreSQL role солихыг өөрөө хориглодог тул энэ нь шүүлтүүр биш, боломжгүй.
- **Хаана:** migration `00210_dwh_ask_and_home_library.sql` (1-р хэсэг), `backend/internal/console/dwh/ask.go`,
  `docs/systems/DWH.md`.
- **Шалгасан:** `backend/internal/console/dwh/dwh_db_test.go` — консолын pool дээр (operator role): агуулахын
  асуулга ажиллаж `current_user` нь reader; асуулга доторх role солилт, `registry`/`workspace`/`operator`-ийн
  хүснэгт 42501; бичилт ба хоёр дахь statement татгалзагдана; 1000 мөрийн асуулга яг 200 мөр буцаана;
  wrapper-ийн хаалтыг хаах оролдлого 42601; read-write транзакц эсвэл timeout-гүй дуудалт 25000;
  `dwh.ask`-ийн дуудалт өөрөө татгалзагдсаныг (PL/pgSQL context-гүй 42501) загварын алдаанаас ялгана. Reader role-ийн
  атрибут, гишүүнчлэл, schema/хүснэгтийн эрх яг `dwh`-ийн SELECT, `dwh.ask`-ийн эзэмшигч ба EXECUTE.
- **Үлдсэн:** `gerege_nexus_api` reader role-ийн гишүүн хэвээр (rolling deploy-д хуучин binary хэрэглэнэ) —
  дараагийн release-д хасаж болно. Reader PUBLIC-ийн функцүүдийг (жишээ нь session-level advisory lock)
  дуудаж чадна — өгөгдөл уншихгүй, гэхдээ pooled холболтод түгжээ үлдээж болно.
