/**
 * web — The client shell — sidebar, header, user menu and the placeholder a
 * menu falls back to before its screen exists.
 */
export const web = {
  "web.message.impersonated": {
    mn: "Энэ бол платформын операторын түр хандалт. Таны бүртгэлээр хийгдэж буй үйлдлүүд байгууллагын бүртгэлд «операторын» тэмдэгтэйгээр үлдэнэ.",
    en: "A platform operator is working in this account. Everything done here is marked as theirs in your organisation's audit trail.",
  },
  "web.menu.app_store": { mn: "Апп Дэлгүүр", en: "App Store" },
  "web.menu.installed_apps": { mn: "Суулгасан аппууд", en: "Installed Apps" },
  "web.menu.settings": { mn: "Тохиргоо", en: "Settings" },
  "web.menu.organisation": { mn: "Байгууллага", en: "Organisation" },
  "web.menu.appearance": { mn: "Харагдац", en: "Appearance" },
  "web.menu.preferences": { mn: "Тохиргоо", en: "Preferences" },
  "web.menu.ai_settings": { mn: "AI тохиргоо", en: "AI settings" },
  "web.menu.email_verification": { mn: "И-мэйл баталгаажуулалт", en: "Email verification" },

  "web.group.modules": { mn: "Модулиуд", en: "Modules" },
  "web.group.settings": { mn: "Тохиргоо", en: "Settings" },

  "web.field.theme": { mn: "Загвар", en: "Theme" },

  "web.label.platform": { mn: "Платформ", en: "Platform" },
  "web.label.apps": { mn: "Аппууд", en: "Apps" },
  "web.label.app_menu": { mn: "Аппын цэс", en: "App menu" },
  "web.action.send": { mn: "Илгээх", en: "Send" },
  "web.action.record_voice": { mn: "Дуу хоолойгоор", en: "Record voice" },
  "web.action.stop_recording": { mn: "Бичлэг зогсоох", en: "Stop recording" },

  "web.action.logout": { mn: "Гарах", en: "Sign out" },
  "web.action.close_menu": { mn: "Цэс хаах", en: "Close menu" },
  "web.action.toggle_menu": { mn: "Цэс нээх, хаах", en: "Toggle menu" },
  "web.action.skip_to_content": { mn: "Агуулга руу очих", en: "Skip to content" },
  "web.action.more": { mn: "Бусад", en: "More" },
  "web.action.close_more": { mn: "Бусад аппыг хаах", en: "Close more apps" },
  "web.action.expand_all": { mn: "Бүгдийг нээх", en: "Expand all" },
  "web.action.collapse_all": { mn: "Бүгдийг хаах", en: "Collapse all" },
  "web.action.toggle_mode": { mn: "Гэрэл / харанхуй горим", en: "Light / dark mode" },
  "web.action.reload": { mn: "Дахин ачаалах", en: "Reload" },

  "web.notifications.title": { mn: "Мэдэгдэл", en: "Notifications" },
  "web.notifications.unread": { mn: "Мэдэгдэл, уншаагүй {count}", en: "Notifications, {count} unread" },
  "web.notifications.mark_all_read": { mn: "Бүгдийг уншсан", en: "Mark all read" },
  "web.notifications.n_new": { mn: "{n} шинэ", en: "{n} new" },
  "web.notifications.filter_requests": { mn: "Хүсэлт", en: "Requests" },
  "web.notifications.see_all": { mn: "Бүх мэдэгдэл харах →", en: "See all notifications →" },
  "web.notifications.empty": { mn: "Мэдэгдэл алга.", en: "No notifications." },
  "web.notifications.loading": { mn: "Ачаалж байна…", en: "Loading…" },
  "web.notifications.filter_all": { mn: "Бүгд", en: "All" },
  "web.notifications.filter_unread": { mn: "Уншаагүй", en: "Unread" },
  "web.notifications.empty_unread": { mn: "Уншаагүй мэдэгдэл алга", en: "Nothing unread" },

  "web.role.admin": { mn: "Админ", en: "Admin" },
  "web.role.member": { mn: "Гишүүн", en: "Member" },
  "web.label.breadcrumb": { mn: "Зам", en: "Breadcrumb" },
  "web.label.members_n": { mn: "{n} гишүүн", en: "{n} members" },
  "web.label.store_short": { mn: "Дэлгүүр", en: "Store" },
  "web.action.switch_tenant": { mn: "Байгууллага солих", en: "Switch organisation" },

  "web.view.tenants": { mn: "Байгууллагууд", en: "Organisations" },
  "web.view.more_apps": { mn: "Бусад апп", en: "More apps" },
  "web.view.search_placeholder": { mn: "Апп, цэс хайх...", en: "Search apps and menus..." },
  "web.miniapp.opening": { mn: "Апп нээж байна…", en: "Opening the app…" },
  "web.miniapp.consent_title": { mn: "{app} таны мэдээллийг хүсэж байна", en: "{app} is asking for your details" },
  "web.miniapp.consent_body": {
    mn: "Энэ апп өөр байгууллагын үйлчилгээ. Зөвшөөрвөл дараах мэдээлэл түүнд дамжина:",
    en: "This app is run by another organisation. If you allow it, it receives:",
  },
  "web.miniapp.scope.openid": { mn: "Таны бүртгэлийн дугаар (хэн болохыг тань таних)", en: "Your account id (to know it is you)" },
  "web.miniapp.scope.profile": { mn: "Нэр", en: "Your name" },
  "web.miniapp.scope.email": { mn: "И-мэйл хаяг", en: "Your email address" },
  "web.miniapp.scope.phone": { mn: "Утасны дугаар", en: "Your phone number" },
  "web.miniapp.scope.roles": { mn: "Байгууллага дахь таны эрх", en: "Your roles in the organisation" },
  "web.miniapp.scope.offline_access": { mn: "Таныг байхгүй үед хандах", en: "Access while you are away" },
  "web.miniapp.action.allow": { mn: "Зөвшөөрөх", en: "Allow" },
  "web.miniapp.action.decline": { mn: "Татгалзах", en: "Decline" },
  "web.miniapp.error": { mn: "Аппыг нээж чадсангүй.", en: "The app could not be opened." },
  "web.package.opening": { mn: "Апп ачаалж байна…", en: "Loading the app…" },
  "web.package.error": {
    mn: "Аппыг ачаалж чадсангүй. Суулгаагүй, эсвэл дөнгөж асаж байж магадгүй.",
    en: "The app could not be loaded. It may not be installed, or it may still be starting.",
  },
  "web.miniapp.not_found": {
    mn: "Энэ апп суулгагдаагүй эсвэл нээгдэх боломжгүй.",
    en: "This app is not installed or cannot be opened here.",
  },
  "web.embed.signing_in": { mn: "Нэвтэрч байна…", en: "Signing you in…" },
  "web.embed.via_eid": { mn: "eID Mongolia-аар нэвтэрнэ", en: "Signed in with eID Mongolia" },
  "web.embed.refused_title": { mn: "Нэвтрэх боломжгүй", en: "Cannot sign in" },
  "web.embed.error_title": { mn: "Нэвтэрч чадсангүй", en: "Could not sign in" },
  "web.embed.retry": { mn: "Дахин оролдох", en: "Try again" },
  "web.embed.secure": { mn: "Шифрлэгдсэн холболт", en: "Encrypted connection" },
  "web.embed.no_launch": {
    mn: "Энэ хаягийг Telegram эсвэл өөр платформын апп дотроос нээнэ. Шууд ашиглах бол үндсэн хаягаар орно уу.",
    en: "This address is opened from inside another platform's app. To use the platform directly, go to its main address.",
  },
  "web.embed.refused": { mn: "Энэ платформоос нэвтрэхийг зөвшөөрөөгүй байна.", en: "Signing in from this platform is not allowed." },
  "web.embed.error": {
    mn: "Холболт тасарсан эсвэл түр алдаа гарлаа. Дахин оролдоно уу.",
    en: "The connection dropped or something went wrong for a moment. Try again.",
  },
  "web.view.coming_soon": { mn: "Удахгүй", en: "Coming soon" },
  "web.view.roadmap": { mn: "төлөвлөгөө", en: "roadmap" },
  "web.view.coming_soon_body": {
    mn: "Энэ хэсэг хөгжүүлэлтийн шатанд байна. Бэлэн болмогц энд харагдана.",
    en: "This screen is still being built. It will appear here once it ships.",
  },

  "web.action.return_to": { mn: "{host} руу буцах", en: "Back to {host}" },
  "web.message.loading_platform": { mn: "Платформыг ачаалж байна...", en: "Loading {brand}..." },
  "web.message.search_empty": { mn: "Олдсонгүй", en: "Nothing found" },
  "web.message.organisation_only_title": { mn: "Энэ хуудас байгууллагад ажиллана", en: "This page works inside an organisation" },
  "web.message.organisation_only_body": {
    mn: "Та одоо хувийн гэртээ байна. Аль байгууллагаар нээхээ сонгоно уу.",
    en: "You are in your personal home. Choose the organisation to open it in.",
  },
  "web.message.organisation_only_none": {
    mn: "Та одоо хувийн гэртээ байна, харьяалагдах байгууллага алга.",
    en: "You are in your personal home and belong to no organisation.",
  },
  "web.message.only_tenant_hint": {
    mn: "Өөр байгууллага таныг урих эсвэл нэгдэх хүсэлтийг тань батлахад энд нэмэгдэнэ.",
    en: "Another organisation appears here once it invites you or approves your request to join.",
  },
  "web.message.tenant_switch_failed_t": { mn: "Шилжиж чадсангүй", en: "Could not switch" },
  "web.label.only_you": { mn: "Зөвхөн танд", en: "Just for you" },
  "web.action.search_tenants": { mn: "Байгууллага хайх…", en: "Search organisations…" },
  "web.message.only_tenant": { mn: "Та зөвхөн энэ байгууллагад харьяалагдаж байна", en: "You belong to this organisation only" },
  // Reading alongside is not switching, and the wording has to carry that or
  // somebody will tick a box expecting new records to land somewhere else.
  "web.label.read_alongside": { mn: "Хамт харах", en: "Read alongside" },
  // The switcher's second line for a personal workspace. Its slug is derived
  // from a user id and says nothing, so the row says what it is instead.
  "web.label.my_home": { mn: "Хувийн гэр", en: "Personal home" },
  // The organisation's «Тохиргоо» screen's two tabs (app/(organisation)/settings/layout.tsx).
  "web.settings.tabs": { mn: "Тохиргооны хэсгүүд", en: "Settings sections" },
  "web.settings.tab.general": { mn: "Ерөнхий", en: "General" },
  "web.settings.tab.access": { mn: "Хандалтын тохиргоо", en: "Access control" },
  "web.settings.tab.integrations": { mn: "Холболтууд", en: "Integrations" },
  // The person's own «Тохиргоо» (app/(account)/account/settings/layout.tsx).
  "web.settings.tab.appearance": { mn: "Харагдах байдал", en: "Appearance" },
  "web.settings.tab.account": { mn: "Бүртгэл", en: "Account" },
  "web.settings.prefs.title": { mn: "Хувийн тохиргоо", en: "Preferences" },
  "web.settings.prefs.sub": {
    mn: "Нэр, утас, хэл, цагийн бүс — имэйл, мэдэгдэл энэ хэлээр ирнэ.",
    en: "Name, phone, language, time zone — e-mails and notifications use this language.",
  },
  "web.settings.prefs.timezone": { mn: "Цагийн бүс", en: "Time zone" },
  "web.settings.prefs.saved": { mn: "Хадгаллаа.", en: "Saved." },
  "web.message.read_alongside_hint": {
    mn: "Сонгосон байгууллагуудын жагсаалтыг хамт харна. Шинэ бичлэг одоогийн байгууллагад л үүснэ.",
    en: "Lists span the organisations you tick. New records are still created in the one you are working in.",
  },
  "web.message.tenant_switch_failed": {
    mn: "Байгууллага солиж чадсангүй. Дахин оролдоно уу.",
    en: "Could not switch organisation. Please try again.",
  },

  // eID on the phone that holds the app (src/features/auth/eid-login.tsx,
  // app/auth/eid/callback). Here rather than in addons/auth.ts because that
  // file is exported whole to the native shells' bundles, and these are the
  // web's own: a native shell opens the link itself.
  "web.eid.open_app": { mn: "eID аппаар нээх", en: "Open in the eID app" },
  "web.eid.open_app_hint": {
    mn: "Энэ утсан дээрх {eid} аппаар хүсэлтийг зөвшөөрнө үү.",
    en: "Approve the request in the {eid} app on this phone.",
  },
  "web.eid.returned_elsewhere": {
    mn: "eID апп дээр баталгаажлаа. Нэвтрэлтийг эхлүүлсэн цонх руугаа буцна уу.",
    en: "Approved in the eID app. Go back to the window where you started signing in.",
  },
  // The dashboard design switcher (UserMenu) and the 2026-10 single-sidebar shell (components/ShellV2).
  "web.field.dashboard_design": { mn: "Самбарын загвар", en: "Dashboard design" },
  "web.design.classic": { mn: "Сонгодог", en: "Classic" },
  "web.design.v2": { mn: "Шинэ", en: "New" },
  "web.label.home": { mn: "Нүүр", en: "Home" },
  // The «багангүй» v2 sidebar's sections and the bar's search.
  "web.label.my_apps": { mn: "Миний аппууд", en: "My apps" },
  "web.label.org_settings": { mn: "Байгууллагын тохиргоо", en: "Organisation settings" },
  "web.label.my_settings": { mn: "Миний тохиргоо", en: "My settings" },
  "web.label.org_profile": { mn: "Байгууллагын профайл", en: "Organisation profile" },
  "web.label.home_sub": { mn: "Хэтэвч, eID, миний аппууд", en: "Wallet, eID, my apps" },
  "web.label.organisations_n": { mn: "Байгууллагууд · {n}", en: "Organisations · {n}" },
  "web.label.current_workspace": { mn: "Одоо байгаа", en: "Current" },
  "web.action.switch": { mn: "Солих", en: "Switch" },
  "web.label.profile_eid": { mn: "Профайл ба eID", en: "Profile and eID" },
  "web.label.security": { mn: "Нэвтрэлт ба аюулгүй байдал", en: "Sign-in and security" },
  "web.label.look_language": { mn: "Харагдах байдал ба хэл", en: "Appearance and language" },
  "web.label.system": { mn: "Системийн мэдээлэл", en: "System" },
  "web.label.system_status": { mn: "Төлөв", en: "Status" },
  "web.label.system_ok": { mn: "Бүх үйлчилгээ хэвийн", en: "All services normal" },
  "web.label.system_degraded": { mn: "Зарим үйлчилгээ саатаж байна", en: "Some services are degraded" },
  "web.label.system_version": { mn: "Хувилбар", en: "Version" },
  "web.label.system_server": { mn: "Сервер", en: "Server" },
  "web.view.global_search": { mn: "Апп, хуудас хайх…", en: "Search apps and pages…" },
  "web.label.personal": { mn: "Хувийн", en: "Personal" },
} as const;
