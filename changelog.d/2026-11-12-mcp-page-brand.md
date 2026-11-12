### Changed — AI туслахын хуудас ба MCP сервер суулгацын нэрээр ярина (2026-11-12)

- **Юу.** `/assistants` (MCP хостын нүүр) хуудас «Nexus», «Gerege Nexus» гэж кодод бичсэн 44 газраа
  брэндээс уншдаг болов: холбогчийн нэр нь `brand.name`, хүний чатад хэлэх үг («… руу явуул») нь
  `spokenName(brand)`, терминалын заавар дахь серверийн нэр нь тэр үгийн нэг үгт хэлбэр
  (`nexus`, `vending-mn`). API-ийн MCP сервер ч мөн: `serverInfo.title`, `instructions`,
  `resource_name` нь `config.BrandName()`; хэрэгслийн `title`, `description`, хариуны мөрүүд
  («Saved in …») нь `config.BrandShortName()`.
- **Яагаад.** Distribution (vending.mn) дээр энэ хуудас «Nexus руу явуул» гэж зааж, холбогчийг
  «Gerege Nexus» гэж нэрлүүлж байв. Хуудасны үгийг дангаар нь солих нь заавар худал болгоно:
  хуудас «нэрийг дурдвал туслах хэрэгслээ сонгоно» гэдэг, туслах харин хэрэгслийг тайлбараар нь
  сонгодог. Тиймээс хоёр талыг хамт өөрчлөв.
- **Хэвээр үлдсэн.** Хэрэгслийн нэр `send_to_nexus`, scope `nexus.send`, `serverInfo.name`
  (`gerege-nexus`): аль хэдийн холбосон connector тэр нэрээр дууддаг. Анхдагч брэндийн хуудас ба
  хэрэгслийн тайлбар үг үсгээр хэвээр — nexus.gerege.net нь `BRAND_NAME="Gerege Nexus"`-тэй,
  товч нэргүй (launcher-ийн `shortName` нь бүтэн нэр) тул хуудас `shortName`-ийг шууд биш,
  `spokenName`-ээр уншина: анхдагч брэнд «Nexus», бусад нь өөрийн товч нэр.
- **Хаана.** `frontend/src/features/received/mcp-landing.tsx`, `mcp-guides.tsx`,
  `frontend/src/shared/brand.ts` (`spokenName`), `frontend/src/app/(public)/assistants/page.tsx`
  (табын гарчиг); `backend/internal/workspace/person/received.go`,
  `backend/internal/platform/config/brand.go` (`BrandShortName`);
  [AI_CONNECTORS.md](../docs/systems/AI_CONNECTORS.md) «Нэр суулгацынх».
- **Хэрхэн шалгасан.** `frontend/tests/mcp-landing-brand.test.tsx` (анхдагч брэнд, Vending.mn),
  `backend/internal/workspace/person/received_test.go` (анхдагч тайлбар үг үсгээр, Vending.mn-д
  нэр солигдож хэрэгслийн нэр хэвээр). Өөрчлөлтийн өмнөх ба дараах хуудасны бичвэрийг анхдагч
  брэндээр монгол, англи хоёр хэлээр render хийж харьцуулахад байт байтаараа ижил.
- **Үлдсэн.** API товч нэрийг мэдэхгүй (`BRAND_SHORT_NAME` зөвхөн frontend-д очдог) тул
  `BRAND_NAME` ба `BRAND_SHORT_NAME` нь өөр distribution дээр хуудас товч нэрээр, хэрэгслийн
  тайлбар бүтэн нэрээр ярина. Distribution-д шинэ core tag-аар хүрнэ.
