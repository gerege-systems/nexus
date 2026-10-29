# Баримт бичгийн төв

Gerege Nexus — Gerege Eco System-ийн хаалттай суурь платформ. Эдгээр баримт нь платформыг хөгжүүлж, ажиллуулдаг эрх бүхий багт зориулагдсан. Хэрэглэгчийг байгууллагын админ урьдчилан бүртгэж эсвэл урилгаар эрх олгоно.

Эдгээр баримтууд нь **кодоос уншиж бичигдсэн**. Тэдгээр нь юу байх ёстойг
биш, юу байгааг тайлбарлана. Дугаар, нэр, хэмжээ бүр `backend/`, `frontend/`
эсвэл `deploy/` дотор шалгагдсан.

Хуучин төлөвлөгөө, шийдвэрийн бүртгэл, гараагүй pilot-ийн тодорхойлолтууд
устгагдсан: тэдгээр нь замын дундах баримт байсан бөгөөд одоогийн кодыг
тайлбарлахаа больсон. Түүх нь git-д байна.

<p>
  <a href="../README.md"><img src="assets/icons/flag-mn.png" width="18" height="18" alt=""> Монгол</a>
  &nbsp;·&nbsp;
  <a href="README_AR.md"><img src="assets/icons/flag-ar.png" width="18" height="18" alt=""> العربية</a>
  &nbsp;·&nbsp;
  <a href="README_ZH.md"><img src="assets/icons/flag-zh.png" width="18" height="18" alt=""> 中文</a>
  &nbsp;·&nbsp;
  <a href="README_EN.md"><img src="assets/icons/flag-en.png" width="18" height="18" alt=""> English</a>
  &nbsp;·&nbsp;
  <a href="README_FR.md"><img src="assets/icons/flag-fr.png" width="18" height="18" alt=""> Français</a>
  &nbsp;·&nbsp;
  <a href="README_RU.md"><img src="assets/icons/flag-ru.png" width="18" height="18" alt=""> Русский</a>
  &nbsp;·&nbsp;
  <a href="README_ES.md"><img src="assets/icons/flag-es.png" width="18" height="18" alt=""> Español</a>
</p>

---

## Платформ

| Баримт | Юу хариулах вэ |
| --- | --- |
| [Архитектур](ARCHITECTURE.md) | Нэг бинарь дотор яагаад гурван урсгал байдаг, гурван schema юу эзэмшдэг, өгөгдөл хэрхэн тусгаарлагддаг |
| [Архитектурын диаграмм](DIAGRAMS.md) | C4 (контекст, контейнер, бүрэлдэхүүн), давхарга, байршуулалт, ERD, sequence, use case, activity, төлөв, class, DFD — Mermaid |
| [Танилт ба эрх](IDENTITY.md) | Хэн нэвтэрч байна, ямар замаар, хэр удаан, юу хийж чадах |

## App

| Баримт | Юу хариулах вэ |
| --- | --- |
| [App бичих](MODULES.md) | `pkg/nexus`-ийн гэрээ, эрхийг платформд даалгах, өөрийн schema |
| [Distribution](DISTRIBUTION.md) | Бүтээгдэхүүн цөмийг хэрхэн авч, шинэчилж, түгжиж, буцааж, брэндлэдэг; юу эвдэх өөрчлөлт вэ |
| [Тайлан](REPORTS.md) | Тайлан зарлах, ажиллуулах, хуваарилах, байгууллага хооронд хуваалцах |
| [Баримт ба гарын үсэг](SIGNING.md) | Хоёр рэйл, тэдгээрийн хуулийн ялгаа |
| [Багц апп](PACKAGES.md) | `type: "package"` — өөрийн контейнерт ажилладаг апп, package-runner, итгэлцлийн хил |

## Ажиллагаа

| Баримт | Юу хариулах вэ |
| --- | --- |
| [Ажиллагаа](OPERATIONS.md) | Домэйнууд, байршуулалт (nexus.gerege.net), тохиргоо хаанаас ирдэг, хэмжүүр |
| [Гарын авлага](RUNBOOKS.md) | Ямар нэг зүйл эвдэрсэн үед |

## Дэд системүүд

| Баримт | Юу хариулах вэ |
| --- | --- |
| [Дэд системүүд](systems/README.md) | Платформ ямар гадаад системтэй ярьдаг, тохиргоо нь хаана, унавал юу болох — нэг хүснэгтээр |
| [Дэд домэйнууд](systems/SUBDOMAINS.md) | Аль апп аль хост дээр, хост хэрхэн хаагддаг, консолын session-ийг хэрхэн зээлдэг, шинэ хост нэмэх |
| [Операторын консол (admin.*)](systems/CONSOLE.md) | `/cp`-ийн хэсэг бүр, ард нь буй backend багц, нэвтрэх хаалга |
| [Мониторинг (monitoring.*)](systems/MONITORING.md) | Дэлгэц бүр юу харуулдаг, Prometheus-гүй бол юу болох |
| [Дата агуулах (reports.*)](systems/DWH.md) | BI самбар, AI асуулт, `dwh` schema, загварын SQL-ийн хамгаалалт |
| [Нөөцлөлт (backups.*)](systems/BACKUPS.md) | Нөөцлөлтийн түүх, сэргээлтийн туршилт, 26 цаг ба 30 хоногийн дүрэм |
| [Баримт бичиг (docs.*)](systems/DOCS_APP.md) | Баримтын апп ба MkDocs сайт, хуудас нэмэх |
| [Хөгжүүлэгчийн портал (developer.*)](systems/DEVELOPER.md) | OAuth2 клиент бүртгэх, CA өргөдөл, SDK |

## Гадны системүүд

| Баримт | Юу хариулах вэ |
| --- | --- |
| [eID Mongolia](systems/EID.md) | Нэвтрэлтийн зам (QR, push, app-to-app), flow token, хариуны баталгаажуулалт, PAdES гарын үсэг |
| [Gerege eSign HSM](systems/ESIGN_HSM.md) | Сервер талын PDF гарын үсэг ба гэрчилгээний шалгалт |
| [Gerege Core лавлах](systems/GEREGE_CORE.md) | Регистрийн дугаараар байгууллага, хүнийг бөглөх; яагаад кэшгүй |
| [App Store бүртгэл](systems/APP_STORE.md) | Гарын үсэгтэй каталог, гурван эх сурвалж, цөмийн шинэ хувилбарын мэдэгдэл |
| [AI үйлчилгээ үзүүлэгчид](systems/AI.md) | Gemini, OpenAI, DeepSeek, Qwen, Anthropic; түлхүүр хаанаас, унавал юу харагдах |
| [Мэйл ба push](systems/NOTIFY.md) | Баталгаажуулах мэйл, тайлангийн SMTP, APNs push |

## Клиент

| Баримт | Юу хариулах вэ |
| --- | --- |
| [Bridge гэрээ](SHELL_CONTRACT.md) | Native бүрхүүл ба вэб shell хэрхэн ярилцдаг |
| [Mini App](MINI_APPS.md) | Бусдын аппыг frame-ээр ажиллуулах, Nexus-ийг бусдын платформ дотор mini app болгох |
| [Орчуулга](TRANSLATION.md) | Долоон хэл, гурван давхарга, орчуулгын үүсгэгч |

## Native Apps

| Баримт | Юу хариулах вэ |
| --- | --- |
| [Тойм](../native-apps/README.md) | Гурван клиент, нэг бүтээгдэхүүн: нэр, зарчим, нэвтрэлт, код хуваалцах |
| [macOS](native/MACOS.md) | SwiftUI апп, хуваалцсан давхаргууд, USB токен |
| [Windows](native/WINDOWS.md) | WinUI 3 апп, backend интеграцийн төлөв, программ токен |
| [iOS / iPadOS](native/IOS.md) | xcodegen, app-to-app нэвтрэлт, Keychain, брэнд |
| [Android](native/ANDROID.md) | Keystore, Swift-ээс үүсгэсэн өнгө/орчуулга, брэнд |
| [Bridge ба shell kit](native/SHELL_KIT.md) | `window.GeregeShell` хэрхэн үүсч inject хийгддэг, TLS pin, CI шалгалт |
| [Gerege Token Kit](native/TOKEN_KIT.md) | PKCS#11 токен, PSO HASH, CSR |

## Танилцуулга

| Хэл | Файл |
| --- | --- |
| Монгол (эх сурвалж) | [`../README.md`](../README.md) |
| العربية | [`README_AR.md`](README_AR.md) |
| 中文 | [`README_ZH.md`](README_ZH.md) |
| English | [`README_EN.md`](README_EN.md) |
| Français | [`README_FR.md`](README_FR.md) |
| Русский | [`README_RU.md`](README_RU.md) |
| Español | [`README_ES.md`](README_ES.md) |

## Төслийн журам

[Дотоод хөгжүүлэлт](../DEVELOPMENT.md) ([EN](DEVELOPMENT_EN.md)) ·
[Аюулгүй байдал](../SECURITY.md) ([EN](SECURITY_EN.md)) ·
[Өөрчлөлтийн түүх](../CHANGELOG.md)
