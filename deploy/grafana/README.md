# Хэрэглэгчийн Grafana — загвар

Байгууллага ба хүн өөрийн workspace-ийн шууд үзүүлэлтийг хардаг Grafana. Платформ бүр **яг энэ хавтсыг**
өөртөө build хийж суулгана — ялгаа нь зөвхөн орчны хувьсагч. Хуваалцах нь загвар, instance биш:
операторын дотоод Grafana-д (лог, дэд бүтэц) хэрэглэгч хэзээ ч орохгүй.

Юу, яагаад: [docs/systems/MONITORING.md](../../docs/systems/MONITORING.md#хэрэглэгчийн-grafana-ба-загвар-самбарууд).

| Файл | Юу |
| --- | --- |
| `Dockerfile` | Grafana + Infinity datasource (хувилбар бэхэлсэн, image-д суусан) |
| `grafana.ini` | Нэвтрэлт зөвхөн платформын OIDC-ээр; бүгд Viewer; Explore, alerting, snapshot унтраалттай |
| `provisioning/` | Ганц datasource (платформын API, хүний токеноор) ба `monitor` хавтас |
| `boards.mjs` | Самбарууд кодоор: `node deploy/grafana/boards.mjs` → `dashboards/*.json` |
| `dashboards/` | Үүссэн самбарууд — гараар засахгүй, commit хийнэ |

## Хувьсагч

| Хувьсагч | Жишээ | Юу |
| --- | --- | --- |
| `MONITOR_GRAFANA_URL` | `https://grafana.example.com` | Grafana-гийн өөрийн хаяг |
| `MONITOR_APP_URL` | `https://example.com` | Гарахад буцах платформын хаяг |
| `MONITOR_BRAND` | `Gerege Nexus` | Нэвтрэх товчны нэр |
| `MONITOR_COOKIE_SECURE` | `true` | Local-д `false` |
| `MONITOR_GRAFANA_ADMIN_PASSWORD` | — | Backend-ийнхтэй ижил |
| `MONITOR_OAUTH_CLIENT_ID` | `nexus-monitor` | Backend-ийн бүртгэдэг client |
| `MONITOR_OAUTH_SECRET` | — | Backend-ийнхтэй ижил |
| `MONITOR_IDP_URL` | `https://example.com` | Хөтөч нээх issuer (`/oauth2/auth`) |
| `MONITOR_IDP_INTERNAL_URL` | `http://backend:8080` | Grafana-гийн сервер дуудах хаяг (`/oauth2/token`, `/oauth2/userinfo`) |
| `MONITOR_API_URL` | `http://backend:8080/api/v1/monitoring/grafana` | Datasource |

Local: `make dev-grafana` (репогийн үндсээс).

## Самбар нэмэх

`boards.mjs`-ийн `BOARDS` хүснэгтэд мөр нэмээд дахин үүсгэнэ. Шинэ үзүүлэлт бол шинэ самбар биш,
байгаа самбарт мөр. Цуваа нь backend-д байх ёстой
(`backend/internal/workspace/monitor/series.go`; тест барина). Distribution өөрийн хуулбарт өөрийн
API-ийн цуваан дээр самбар нэмнэ.
