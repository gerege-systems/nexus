/**
 * miniappKeys — the developer console's API keys, webhook endpoints, sandbox
 * (claimless test payments and their simulation) and the two kinds of app
 * (mini app, merchant): the screens of the module's 1.7.0–1.10.0
 * (docs/developer-platform.md §3–§5 in geregeapp.mn).
 *
 * Its own file so that the console packages built side by side (C2a, C2b, C2c)
 * each add words without editing one another's; registered with the rest of
 * the app's in src/shared/i18n/apps/miniapp.ts. mn is the source, en the fallback, as
 * for addons/miniapp.ts.
 */
export const miniappKeys = {
  // --------------------------------------------------------------- the tabs
  "miniapp.tab.keys": { mn: "Түлхүүр", en: "API keys" },
  "miniapp.tab.endpoints": { mn: "Webhook", en: "Webhooks" },
  "miniapp.tab.terminals": { mn: "Терминал", en: "Terminals" },
  "miniapp.tab.sub_merchants": { mn: "Дэд худалдагч", en: "Sub-merchants" },
  "miniapp.tab.settlements": { mn: "Тооцоо", en: "Settlements" },
  "miniapp.tab.sandbox": { mn: "Sandbox", en: "Sandbox" },
  "miniapp.tab.go_live": { mn: "Live болох", en: "Go live" },
  "miniapp.pending.title": { mn: "«{tab}» удахгүй", en: "{tab} is coming" },
  "miniapp.pending.body": {
    mn: "Энэ хэсгийн дэлгэц консолын дараагийн хувилбарт орно. API нь одоо ч ажиллана — баримтыг үзнэ үү.",
    en: "This screen arrives in a later console release. The API already works — see the docs.",
  },

  // ---------------------------------------------------------------- kinds
  "miniapp.kind.miniapp": { mn: "Mini апп", en: "Mini app" },
  "miniapp.kind.merchant": { mn: "Худалдагч", en: "Merchant" },
  "miniapp.register.kind": { mn: "Юу бүртгэх вэ", en: "What are you registering" },
  "miniapp.register.kind_miniapp_hint": {
    mn: "Gerege App дотор нээгддэг вэб апп — entry URL, manifest-тэй.",
    en: "A web app that opens inside Gerege App — with an entry URL and a manifest.",
  },
  "miniapp.register.kind_merchant_hint": {
    mn: "Зөвхөн төлбөр авдаг систем — вэб дэлгүүр, kiosk, вендинг, касс. Entry URL хэрэггүй.",
    en: "A system that only takes payments — a web shop, a kiosk, a vending machine, a till. No entry URL.",
  },
  "miniapp.register.icon_hint": {
    mn: "Төлөх цонхонд харагдана: PNG 512×512, https. Дараа нь ч өөрчилж болно.",
    en: "Shown on the payment sheet: PNG 512×512, https. You can change it later.",
  },

  // ------------------------------------------------------ the environments
  "miniapp.env.switch": { mn: "Орчин", en: "Environment" },
  "miniapp.env.test_banner_title": { mn: "Test горим — мөнгө хөдлөхгүй", en: "Test mode — no money moves" },
  "miniapp.env.test_banner_body": {
    mn: "Test түлхүүр, test endpoint, test төлбөр нь live-аас бүрэн тусдаа. Live болох үед шинэ live түлхүүр ашиглана.",
    en: "Test keys, test endpoints and test payments are entirely separate from live. Going live uses new live keys.",
  },
  "miniapp.secret.download": { mn: "{file} татах", en: "Download {file}" },

  // --------------------------------------------------------------- API keys
  "miniapp.keys.title": { mn: "API түлхүүр", en: "API keys" },
  "miniapp.keys.subtitle": {
    mn: "Сервер бүрт өөрийн нэртэй, зөвхөн хэрэгтэй эрхтэй түлхүүр. Secret-ийг зөвхөн үүсгэх үед нэг удаа харуулна.",
    en: "One named key per server, with only the rights it needs. The secret is shown once, when it is made.",
  },
  "miniapp.keys.create": { mn: "Түлхүүр үүсгэх", en: "Create key" },
  "miniapp.keys.create_title": { mn: "Шинэ {env} түлхүүр", en: "New {env} key" },
  "miniapp.keys.create_subtitle": {
    mn: "Нэр, эрх, хаанаас ашиглахыг сонгоно уу.",
    en: "Choose a name, its rights and where it may be used from.",
  },
  "miniapp.keys.create_failed": { mn: "Түлхүүр үүсгэж чадсангүй.", en: "Could not create the key." },
  "miniapp.keys.count": { mn: "Идэвхтэй {count} / {limit}", en: "{count} of {limit} active" },
  "miniapp.keys.show_revoked": { mn: "Хүчингүй болсныг харуулах", en: "Show revoked" },
  "miniapp.keys.empty_test": {
    mn: "Test түлхүүр алга — нэгийг үүсгээд Quickstart-ыг дагана уу.",
    en: "No test keys yet — create one and follow the Quickstart.",
  },
  "miniapp.keys.empty_live": { mn: "Live түлхүүр алга.", en: "No live keys yet." },
  "miniapp.keys.quickstart": { mn: "Quickstart унших", en: "Read the Quickstart" },
  "miniapp.keys.live_until_approved": {
    mn: "Апп батлагдтал live түлхүүр ажиллахгүй (401) — үүсгэж бэлдэж болно.",
    en: "Live keys answer nothing (401) until the app is approved — you may prepare them now.",
  },
  "miniapp.keys.live_unavailable_title": { mn: "Live түлхүүр энд удахгүй", en: "Live keys here are coming" },
  "miniapp.keys.live_unavailable_body": {
    mn: "Live түлхүүр үүсгэх, солих нь дахин нэвтрэлт шаардах бөгөөд энэ суулгацад хараахан алга. Live secret-ийг доорх «Анхдагч түлхүүр»-ээс гаргана. Хүчингүй болгох, нэр солих одоо ч ажиллана.",
    en: "Creating or rolling a live key needs a fresh sign-in this deployment does not offer yet. Issue the live secret from the default key below. Revoking and renaming work now.",
  },
  "miniapp.keys.need_develop": {
    mn: "Test түлхүүр, endpoint, sandbox-д miniapp.develop эрх хэрэгтэй — админаасаа хүсээрэй.",
    en: "Test keys, endpoints and the sandbox need the miniapp.develop permission — ask an administrator.",
  },
  "miniapp.keys.need_keys_live": {
    mn: "Live түлхүүрт miniapp.keys.live эрх хэрэгтэй — байгууллагын админ олгоно.",
    en: "Live keys need the miniapp.keys.live permission — an administrator grants it.",
  },
  "miniapp.keys.default_title": { mn: "Анхдагч түлхүүр", en: "Default key" },
  "miniapp.keys.default_body": {
    mn: "Апп-ын анхны client id / secret хос. Review-д илгээхэд live secret эндээс шаардлагатай.",
    en: "The app's original client id and secret. Submitting for review needs its live secret.",
  },
  "miniapp.keys.status.active": { mn: "Идэвхтэй", en: "Active" },
  "miniapp.keys.status.expired": { mn: "Хугацаа дууссан", en: "Expired" },
  "miniapp.keys.status.revoked": { mn: "Хүчингүй", en: "Revoked" },
  "miniapp.keys.rolled": { mn: "Солигдсон — давхцлын дараа зогсоно", en: "Rolled — stops after the overlap" },
  "miniapp.keys.legacy": { mn: "Анхдагч", en: "Default" },
  "miniapp.keys.hint": { mn: "secret …{hint}", en: "secret …{hint}" },
  "miniapp.keys.created": { mn: "Үүсгэсэн {date}", en: "Created {date}" },
  "miniapp.keys.scopes": { mn: "Эрх (scope)", en: "Scopes" },
  "miniapp.keys.ips": { mn: "IP хязгаар", en: "IP allowlist" },
  "miniapp.keys.ips_any": { mn: "Хаанаас ч", en: "Anywhere" },
  "miniapp.keys.ips_hint": {
    mn: "Мөр бүрт нэг хаяг эсвэл CIDR, {max} хүртэл. Хоосон бол хаанаас ч.",
    en: "One address or CIDR per line, up to {max}. Empty is anywhere.",
  },
  "miniapp.keys.ips_live_step_up": {
    mn: "Live түлхүүрийн IP-г өөрчлөхөд дахин нэвтрэлт асууна.",
    en: "Changing a live key's allowlist asks you to sign in again.",
  },
  "miniapp.keys.ips_unavailable": {
    mn: "Энэ суулгацад IP хязгаар хараахан ажиллахгүй — хоосон үлдээнэ үү.",
    en: "IP allowlists don't work on this deployment yet — leave it empty.",
  },
  "miniapp.keys.last_used": { mn: "Сүүлд", en: "Last used" },
  "miniapp.keys.never_used": { mn: "Хэрэглээгүй", en: "Never" },
  "miniapp.keys.expires": { mn: "Дуусах", en: "Expires" },
  "miniapp.keys.no_expiry": { mn: "Хугацаагүй", en: "Never" },
  "miniapp.keys.revoked_at": { mn: "Хүчингүй болсон", en: "Revoked" },
  "miniapp.keys.days": { mn: "{count} хоног", en: "{count} days" },
  "miniapp.keys.name": { mn: "Нэр", en: "Name" },
  "miniapp.keys.name_hint": {
    mn: "Аль сервер дээр байгааг танихад: «vending-backend», «bi-readonly».",
    en: "To tell where it lives: “vending-backend”, “bi-readonly”.",
  },
  "miniapp.keys.preset": { mn: "Загвар", en: "Preset" },
  "miniapp.keys.preset_custom": { mn: "Өөрөө сонгох", en: "Custom" },
  "miniapp.keys.live_only": {
    mn: "Зөвхөн live түлхүүрт — test горимд бүртгэлийг консолоос өөрчилнө.",
    en: "Live keys only — in test, change the registry from the console.",
  },
  "miniapp.keys.lifetime": { mn: "Хугацаа", en: "Lifetime" },
  "miniapp.keys.live_step_up": {
    mn: "Live түлхүүрийн өмнө дахин нэвтрэхийг асууж магадгүй (passkey эсвэл eID).",
    en: "A live key may ask you to sign in again first (passkey or eID).",
  },
  "miniapp.keys.error_name": { mn: "Нэр 1–{max} тэмдэгт.", en: "The name is 1–{max} characters." },
  "miniapp.keys.error_scopes": { mn: "Дор хаяж нэг эрх сонгоно уу.", en: "Choose at least one scope." },
  "miniapp.keys.error_ips": { mn: "IP хаяг {max}-аас олонгүй.", en: "No more than {max} addresses." },
  "miniapp.keys.edit": { mn: "Засах", en: "Edit" },
  "miniapp.keys.edit_for": { mn: "{name} түлхүүрийг засах", en: "Edit key {name}" },
  "miniapp.keys.edit_title": { mn: "Түлхүүр засах", en: "Edit key" },
  "miniapp.keys.save": { mn: "Хадгалах", en: "Save" },
  "miniapp.keys.saved": { mn: "Хадгалагдлаа", en: "Saved" },
  "miniapp.keys.scopes_fixed": {
    mn: "Эрх өөрчлөгдөхгүй — өөр эрх хэрэгтэй бол шинэ түлхүүр үүсгээд хуучныг хүчингүй болгоно.",
    en: "Scopes never change — for other rights, create a new key and revoke this one.",
  },
  "miniapp.keys.roll": { mn: "Солих", en: "Roll" },
  "miniapp.keys.roll_for": { mn: "{name} түлхүүрийг солих", en: "Roll key {name}" },
  "miniapp.keys.roll_title": { mn: "«{name}»-ийг солих", en: "Roll “{name}”" },
  "miniapp.keys.roll_body": {
    mn: "Ижил нэр, эрх, IP-тэй шинэ түлхүүр гарна. Хуучин нь давхцлын хугацаанд ажилласаар — шинэ secret-ийг тасалдалгүй суулгана.",
    en: "A new key with the same name, scopes and allowlist. The old one keeps working for the overlap, so the new secret goes out with no outage.",
  },
  "miniapp.keys.overlap": { mn: "Хуучин нь хэр удаан ажиллах", en: "Keep the old one working for" },
  "miniapp.keys.overlap_0": { mn: "Шууд зогсоох", en: "Stop it now" },
  "miniapp.keys.overlap_3600": { mn: "1 цаг", en: "1 hour" },
  "miniapp.keys.overlap_86400": { mn: "24 цаг", en: "24 hours" },
  "miniapp.keys.overlap_259200": { mn: "3 хоног", en: "3 days" },
  "miniapp.keys.overlap_604800": { mn: "7 хоног", en: "7 days" },
  "miniapp.keys.overlap_hint": { mn: "Энэ хугацаанд хоёр secret хоёулаа ажиллана.", en: "Both secrets work meanwhile." },
  "miniapp.keys.overlap_none_hint": {
    mn: "Хуучин secret шууд зогсоно — алдагдсан түлхүүрт.",
    en: "The old secret stops at once — for a key that leaked.",
  },
  "miniapp.keys.rolled_until": { mn: "Хуучин түлхүүр {date} хүртэл ажиллана.", en: "The old key works until {date}." },
  "miniapp.keys.revoke": { mn: "Хүчингүй болгох", en: "Revoke" },
  "miniapp.keys.revoke_for": { mn: "{name} түлхүүрийг хүчингүй болгох", en: "Revoke key {name}" },
  "miniapp.keys.revoke_title": { mn: "«{name}»-ийг хүчингүй болгох", en: "Revoke “{name}”" },
  "miniapp.keys.revoke_body": {
    mn: "Түлхүүр шууд зогсоно, буцаахгүй. Үүнийг ашигладаг сервер 401 авна.",
    en: "The key stops at once and cannot be restored. Servers using it get 401.",
  },
  "miniapp.keys.revoke_reason": { mn: "Шалтгаан (audit-д хадгална)", en: "Reason (kept in the audit)" },
  "miniapp.keys.revoked_done": { mn: "Түлхүүр хүчингүй боллоо", en: "Key revoked" },
  "miniapp.keys.secret_title": { mn: "«{name}» түлхүүрийн secret", en: "Secret for “{name}”" },
  "miniapp.keys.env_lines": { mn: ".env мөр", en: ".env lines" },
  "miniapp.keys.copy_env": { mn: ".env мөрийг хуулах", en: "Copy the .env lines" },
  "miniapp.keys.curl": { mn: "Шалгах хүсэлт", en: "Try it" },
  "miniapp.keys.copy_curl": { mn: "curl жишээг хуулах", en: "Copy the curl example" },
  "miniapp.keys.refusal.fresh_sign_in_unavailable": {
    mn: "Live түлхүүрийг энд үүсгэх, солих нь энэ суулгацад хараахан боломжгүй — анхдагч түлхүүрээс live secret гаргана уу.",
    en: "Live keys can't be created or rolled here on this deployment yet — issue the live secret from the default key.",
  },
  "miniapp.keys.refusal.ip_allowlist_unavailable": {
    mn: "Энэ суулгацад IP хязгаар хараахан ажиллахгүй — хоосон үлдээнэ үү.",
    en: "IP allowlists don't work on this deployment yet — leave it empty.",
  },
  "miniapp.keys.refusal.permission_required": {
    mn: "Таны эрхэд энэ үйлдэл хамаарахгүй — байгууллагын админаас хүсээрэй.",
    en: "Your role doesn't cover this — ask an administrator of the organisation.",
  },
  "miniapp.keys.refusal.name_taken": {
    mn: "Энэ нэртэй идэвхтэй түлхүүр энэ орчинд аль хэдийн бий.",
    en: "An active key with this name already exists in this environment.",
  },
  "miniapp.keys.refusal.too_many_keys": {
    mn: "Нэг орчинд идэвхтэй түлхүүр хэт олон — хэрэггүйг нь хүчингүй болгоно уу.",
    en: "Too many active keys in this environment — revoke the ones you don't need.",
  },
  "miniapp.keys.refusal.scopes_immutable": {
    mn: "Түлхүүрийн эрх өөрчлөгдөхгүй — шинэ түлхүүр үүсгэнэ үү.",
    en: "A key's scopes never change — create a new key.",
  },
  "miniapp.keys.refusal.key_not_active": {
    mn: "Хүчингүй, хугацаа дууссан эсвэл солигдсон түлхүүрийг өөрчлөхгүй.",
    en: "A revoked, expired or rolled key cannot be changed.",
  },

  // -------------------------------------------------------------- endpoints
  "miniapp.endpoints.title": { mn: "Webhook endpoint", en: "Webhook endpoints" },
  "miniapp.endpoints.subtitle": {
    mn: "Орчин бүрт 5 хүртэл хаяг, тус бүр өөрийн event шүүлтүүр, secret, хүргэлтийн логтой.",
    en: "Up to five addresses per environment, each with its own event filter, secret and delivery log.",
  },
  "miniapp.endpoints.add": { mn: "Endpoint нэмэх", en: "Add endpoint" },
  "miniapp.endpoints.add_title": { mn: "Шинэ {env} endpoint", en: "New {env} endpoint" },
  "miniapp.endpoints.add_subtitle": { mn: "Secret-ийг нэмэх үед нэг удаа харуулна.", en: "Its secret is shown once, when it is added." },
  "miniapp.endpoints.count": { mn: "{count} / {limit}", en: "{count} of {limit}" },
  "miniapp.endpoints.empty": { mn: "Энэ орчинд endpoint алга", en: "No endpoints in this environment" },
  "miniapp.endpoints.empty_body": {
    mn: "Төлбөрийн event-ийг хүлээн авах https хаягаа нэмнэ үү.",
    en: "Add the https address that receives your payment events.",
  },
  "miniapp.endpoints.payments_required": {
    mn: "Төлбөр авдаг апп-д webhook заавал — review-д илгээхээс өмнө нэмнэ үү.",
    en: "An app that takes payments needs a webhook — add one before submitting for review.",
  },
  "miniapp.endpoints.need_keys_live": {
    mn: "Live endpoint-ийн хаяг, secret-д miniapp.keys.live эрх хэрэгтэй.",
    en: "A live endpoint's address and secret need the miniapp.keys.live permission.",
  },
  "miniapp.endpoints.status.active": { mn: "Идэвхтэй", en: "Active" },
  "miniapp.endpoints.status.disabled": { mn: "Идэвхгүй", en: "Disabled" },
  "miniapp.endpoints.status.auto_disabled": { mn: "Автоматаар унтарсан", en: "Turned off automatically" },
  "miniapp.endpoints.legacy": { mn: "№1 — хоёр орчинд", en: "No. 1 — both environments" },
  "miniapp.endpoints.legacy_hint": {
    mn: "Endpoint №1 нь апп-ын анхны webhook: хаяг, secret нь test ба live хоёуланд нэг. Энд солих нь хоёуланд нь солино.",
    en: "Endpoint No. 1 is the app's original webhook: one address and secret for test and live. Changing it here changes both.",
  },
  "miniapp.endpoints.success_rate": { mn: "24 цагт {rate}% амжилттай", en: "{rate}% delivered in 24 h" },
  "miniapp.endpoints.no_deliveries": { mn: "24 цагт хүргэлт алга", en: "No deliveries in 24 h" },
  "miniapp.endpoints.events": { mn: "Event", en: "Events" },
  "miniapp.endpoints.all_events": { mn: "Бүх event", en: "All events" },
  "miniapp.endpoints.events_all_hint": { mn: "Юу ч сонгоогүй бол бүх event ирнэ.", en: "With none ticked, every event is sent." },
  "miniapp.endpoints.events_some_hint": { mn: "Зөвхөн сонгосон {count} төрөл ирнэ.", en: "Only the {count} chosen types are sent." },
  "miniapp.endpoints.description": { mn: "Тайлбар", en: "Description" },
  "miniapp.endpoints.error_url": { mn: "https:// хаяг оруулна уу.", en: "Enter an https:// address." },
  "miniapp.endpoints.error_description": { mn: "Тайлбар {max} тэмдэгтээс ихгүй.", en: "No more than {max} characters." },
  "miniapp.endpoints.live_step_up": {
    mn: "Live endpoint-ийн хаяг, secret солиход дахин нэвтрэхийг асууж магадгүй.",
    en: "A live endpoint's address or secret may ask you to sign in again.",
  },
  "miniapp.endpoints.auto_disabled_title": { mn: "5 хоног амжилтгүй тул унтраасан", en: "Turned off after five days of failures" },
  "miniapp.endpoints.auto_disabled_body": {
    mn: "Энэ хугацааны event-ийг events API-аас татна уу. Засаад доор идэвхжүүлнэ.",
    en: "Fetch the events of that time from the events API. Fix it, then switch it back on below.",
  },
  "miniapp.endpoints.failing_since": {
    mn: "{date}-аас хойш бүх хүргэлт амжилтгүй — 5 хоног үргэлжилбэл унтарна.",
    en: "Every delivery has failed since {date} — after five days it is turned off.",
  },
  "miniapp.endpoints.previous_secret": {
    mn: "Хуучин secret {date} хүртэл хамт гарын үсэг зурна.",
    en: "The previous secret signs alongside until {date}.",
  },
  "miniapp.endpoints.active": { mn: "Идэвхтэй", en: "Active" },
  "miniapp.endpoints.reenable_hint": { mn: "Асаахад эрүүл байдлыг шинээр тоолж эхэлнэ.", en: "Switching it on starts its health afresh." },
  "miniapp.endpoints.enabled": { mn: "Endpoint асаалаа", en: "Endpoint on" },
  "miniapp.endpoints.disabled_done": { mn: "Endpoint унтраалаа", en: "Endpoint off" },
  "miniapp.endpoints.test": { mn: "Тест илгээх", en: "Send test" },
  "miniapp.endpoints.test_for": { mn: "{url} руу тест илгээх", en: "Send a test to {url}" },
  "miniapp.endpoints.edit": { mn: "Засах", en: "Edit" },
  "miniapp.endpoints.edit_for": { mn: "{url}-г засах", en: "Edit {url}" },
  "miniapp.endpoints.edit_title": { mn: "Endpoint засах", en: "Edit endpoint" },
  "miniapp.endpoints.save": { mn: "Хадгалах", en: "Save" },
  "miniapp.endpoints.saved": { mn: "Хадгалагдлаа", en: "Saved" },
  "miniapp.endpoints.rotate": { mn: "Secret солих", en: "Rotate secret" },
  "miniapp.endpoints.rotate_for": { mn: "{url}-ийн secret солих", en: "Rotate the secret of {url}" },
  "miniapp.endpoints.rotate_title": { mn: "Secret солих уу?", en: "Rotate the secret?" },
  "miniapp.endpoints.rotate_body": {
    mn: "Шинэ secret гарна; хуучин нь 24 цаг хамт гарын үсэг зурна — энэ хугацаанд шинийг суулгана.",
    en: "A new secret is issued; the old one keeps signing for 24 hours — deploy the new one meanwhile.",
  },
  "miniapp.endpoints.rotate_legacy_body": {
    mn: "Endpoint №1-ийн secret нь test ба live хоёуланд нэг тул хоёуланд нь солигдоно. Хуучин нь 24 цаг хамт ажиллана.",
    en: "Endpoint No. 1's secret is shared by test and live, so both change. The old one works alongside for 24 hours.",
  },
  "miniapp.endpoints.remove": { mn: "Устгах", en: "Delete" },
  "miniapp.endpoints.remove_for": { mn: "{url}-г устгах", en: "Delete {url}" },
  "miniapp.endpoints.remove_title": { mn: "Endpoint устгах уу?", en: "Delete the endpoint?" },
  "miniapp.endpoints.remove_body": {
    mn: "Endpoint ба түүний хүргэлтийн лог устна. Event цааш ирэхгүй.",
    en: "The endpoint and its delivery log are deleted. No more events go there.",
  },
  "miniapp.endpoints.remove_legacy_body": {
    mn: "Endpoint №1 бол апп-ын webhook — устгавал test ба live хоёуланд нь webhook URL арилна.",
    en: "Endpoint No. 1 is the app's webhook — deleting it removes the webhook URL in both test and live.",
  },
  "miniapp.endpoints.refusal.too_many_endpoints": {
    mn: "Нэг орчинд 5-аас олон endpoint байж болохгүй.",
    en: "No more than five endpoints per environment.",
  },
  "miniapp.endpoints.refusal.environment_mismatch": {
    mn: "Event ба endpoint өөр орчных.",
    en: "The event and the endpoint are of different environments.",
  },
  "miniapp.endpoints.refusal.live_only": {
    mn: "Энэ үйлдэл зөвхөн live түлхүүрээр эсвэл консолоос.",
    en: "This takes a live key, or the console.",
  },
  "miniapp.deliveries.filter_endpoint": { mn: "Endpoint-оор", en: "By endpoint" },
  "miniapp.deliveries.all_endpoints": { mn: "Бүх endpoint", en: "All endpoints" },
  "miniapp.deliveries.filter_type": { mn: "Event төрлөөр", en: "By event type" },
  "miniapp.deliveries.all_types": { mn: "Бүх төрөл", en: "All types" },
  "miniapp.deliveries.per_endpoint": { mn: "Endpoint бүрт", en: "To each endpoint" },
  "miniapp.deliveries.retry_to": { mn: "{url} руу дахин илгээх", en: "Send again to {url}" },

  // ---------------------------------------------------------------- sandbox
  "miniapp.sandbox.presentment": { mn: "Хэлбэр", en: "Presentment" },
  "miniapp.sandbox.presentment_app": { mn: "Mini апп дотор", en: "Inside a mini app" },
  "miniapp.sandbox.presentment_qr": { mn: "QR", en: "QR" },
  "miniapp.sandbox.presentment_redirect": { mn: "Redirect (вэб checkout)", en: "Redirect (web checkout)" },
  "miniapp.sandbox.presentment_terminal": { mn: "Терминал (sticker)", en: "Terminal (sticker)" },
  "miniapp.sandbox.terminal": { mn: "Терминал", en: "Terminal" },
  "miniapp.sandbox.pick_terminal": { mn: "Терминал сонгох", en: "Choose a terminal" },
  "miniapp.sandbox.no_terminals": {
    mn: "Терминал алга — «Терминал» табаас нэмнэ үү.",
    en: "No terminals yet — add one in the Terminals tab.",
  },
  "miniapp.sandbox.error_terminal": { mn: "Терминал сонгоно уу.", en: "Choose a terminal." },
  "miniapp.sandbox.return_url": { mn: "Буцах хаяг (return_url)", en: "Return URL" },
  "miniapp.sandbox.return_url_hint": {
    mn: "Test-д бүртгэлгүй host зөвшөөрнө; live-д баталгаажсан host л.",
    en: "Test allows any host; live only a verified one.",
  },
  "miniapp.sandbox.claimless_hint": {
    mn: "Үүсгэмэгц pay_url-ийг QR-аар харуулна — тест хэрэглэгчийн утсаар уншуулах эсвэл доороос симуляц хийнэ.",
    en: "Its pay_url is shown as a QR once created — scan it with a test user's phone, or simulate below.",
  },
  "miniapp.sandbox.as_tester": { mn: "Симуляц хэний нэрээр", en: "Simulate as" },
  "miniapp.sandbox.as_me": { mn: "Би өөрөө", en: "Me" },
  "miniapp.sandbox.tester_unnamed": { mn: "Нэргүй тест хэрэглэгч", en: "Unnamed test user" },
  "miniapp.sandbox.claimed": { mn: "Claim хийгдсэн", en: "Claimed" },
  "miniapp.sandbox.claim": { mn: "Уншуулав (claim)", en: "Scan (claim)" },
  "miniapp.sandbox.claim_for": { mn: "{id}-г тест хэрэглэгчээр claim хийх", en: "Claim {id} as a test user" },
  "miniapp.sandbox.confirm": { mn: "Баталгаажуулав", en: "Approve" },
  "miniapp.sandbox.confirm_for": { mn: "{id}-г баталгаажуулах", en: "Approve {id}" },
  "miniapp.sandbox.decline": { mn: "Татгалзав", en: "Decline" },
  "miniapp.sandbox.decline_for": { mn: "{id}-ээс татгалзах", en: "Decline {id}" },
  "miniapp.sandbox.expire": { mn: "Хугацааг дуусгах", en: "Expire" },
  "miniapp.sandbox.expire_for": { mn: "{id}-ийн хугацааг дуусгах", en: "Expire {id}" },
  "miniapp.sandbox.show_qr": { mn: "QR", en: "QR" },
  "miniapp.sandbox.show_qr_for": { mn: "{id}-ийн QR харуулах", en: "Show the QR of {id}" },
  "miniapp.sandbox.qr_title": { mn: "Утсаар уншуулах", en: "Scan with a phone" },
  "miniapp.sandbox.qr_hint": {
    mn: "Тест хэрэглэгчийн Gerege App-аар уншуулна. Холбоос нэг удаагийнх — эхэлж уншуулсан хүнийх болно.",
    en: "Scan it with a test user's Gerege App. The link works once — it belongs to the first phone that claims it.",
  },
  "miniapp.sandbox.copy_pay_url": { mn: "pay_url хуулах", en: "Copy pay_url" },
  "miniapp.sandbox.tap_title": { mn: "Sticker уншуулах (симуляц)", en: "Tap a sticker (simulated)" },
  "miniapp.sandbox.tap_body": {
    mn: "Терминалын нээлттэй test төлбөрийг утсаар уншуулсантай яг адил claim хийнэ. Эхлээд терминалд test intent үүсгэнэ.",
    en: "Claims the terminal's open test payment exactly as a phone at the sticker would. Create a test intent on the terminal first.",
  },
  "miniapp.sandbox.tap": { mn: "Уншуулах", en: "Tap" },
  "miniapp.sandbox.tap_for": { mn: "{label} дээр уншуулах", en: "Tap at {label}" },
  "miniapp.sandbox.tapped": { mn: "{label}: test төлбөр claim хийгдлээ", en: "{label}: test payment claimed" },
  "miniapp.sandbox.webhook_title": { mn: "Webhook тест", en: "Webhook test" },
  "miniapp.sandbox.webhook_body": {
    mn: "Жинхэнэ event-тэй ижил outbox, гарын үсгээр webhook.test илгээнэ.",
    en: "Sends a webhook.test through the same outbox and signature as a real event.",
  },
  "miniapp.sandbox.no_test_endpoint": { mn: "Идэвхтэй test endpoint алга.", en: "No active test endpoint." },
  "miniapp.sandbox.refusal.live_intent": { mn: "Симуляц зөвхөн test төлбөрт.", en: "Simulation is for test payments only." },
  "miniapp.sandbox.refusal.not_a_test_user": {
    mn: "Симуляц апп-ын тест хэрэглэгч эсвэл эзний нэрээр — эхлээд тест хэрэглэгч нэмнэ үү.",
    en: "Simulations play the app's owner or a test user — add a test user first.",
  },
  "miniapp.sandbox.refusal.not_claimless": {
    mn: "Зөвхөн QR, redirect, терминалын төлбөрийг claim хийнэ.",
    en: "Only QR, redirect and terminal payments are claimed.",
  },
  "miniapp.sandbox.refusal.not_claimed": {
    mn: "Хэн ч claim хийгээгүй — эхлээд уншуулна уу.",
    en: "Nobody has claimed it — scan it first.",
  },
  "miniapp.sandbox.refusal.not_expirable": { mn: "Энэ төлбөр хугацаа дуусах төлөвт алга.", en: "This payment cannot expire any more." },
  "miniapp.sandbox.refusal.nothing_pending": {
    mn: "Энэ терминалд test төлбөр алга — эхлээд test intent үүсгэнэ үү.",
    en: "No test payment on this terminal — create a test intent first.",
  },
  "miniapp.sandbox.refusal.already_claimed": { mn: "Өөр хүн claim хийсэн байна.", en: "Somebody else has claimed it." },
  "miniapp.sandbox.refusal.too_many_open_claims": {
    mn: "Энэ тест хэрэглэгчид баталгаажуулаагүй төлбөр олон — эхлээд шийднэ үү.",
    en: "This test user holds too many open payments — settle those first.",
  },
  "miniapp.sandbox.refusal.terminal_disabled": { mn: "Терминал идэвхгүй байна.", en: "The terminal is disabled." },
  "miniapp.sandbox.refusal.terminal_busy": { mn: "Терминалд нээлттэй төлбөр байна.", en: "The terminal already has an open payment." },
  "miniapp.sandbox.refusal.pay_url_unavailable": {
    mn: "Энэ суулгацад төлбөрийн холбоос үүсгэх боломжгүй (PUBLIC_ORIGIN).",
    en: "This deployment cannot make payment links (PUBLIC_ORIGIN).",
  },
  "miniapp.sandbox.refusal.dashboard_unavailable": {
    mn: "Энэ үйлдэл энэ суулгацад түр ажиллахгүй.",
    en: "This isn't available on this deployment right now.",
  },
};
