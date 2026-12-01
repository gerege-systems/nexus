/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console's words on a phone (the 2026-10 mobile prototype's screens),
// registered with the console's own (src/shared/i18n/apps/cp.ts). Each
// screen's keys are a block of their own.
export const cpMobile = {
  // ── the console's Inbox (src/portals/admin/console/operator-dashboard.tsx OperatorInbox)
  "cp.section.inbox": { mn: "Ирсэн", en: "Inbox" },
  "cp.inbox.no_requests": { mn: "Хүлээгдэж буй хүсэлт алга.", en: "Nothing is waiting for a decision." },
  "cp.inbox.sub": { mn: "Платформын анхаарах ёстой дохиолол, нэг дор.", en: "What the platform needs you to look at, in one place." },
  // ── operators (src/portals/admin/console/phone/operators-phone.tsx)
  "cp.m.ops.sub": { mn: "Платформыг удирдах эрхтэй хүмүүс", en: "The people allowed to run the platform" },
  "cp.m.ops.invite": { mn: "Урих", en: "Invite" },
  "cp.m.ops.search": { mn: "Нэр, и-мэйлээр хайх", en: "Search by name or e-mail" },
  "cp.m.ops.total": { mn: "Нийт", en: "Total" },
  "cp.m.ops.invites": { mn: "Урилга", en: "Invites" },
  "cp.m.ops.count": { mn: "{n} оператор", en: "{n} operators" },
  "cp.m.ops.pending": { mn: "Хүлээгдэж буй урилга", en: "Pending invites" },
  "cp.m.ops.pending_row": { mn: "{role} · Хүлээгдэж байна", en: "{role} · Pending" },
  "cp.m.ops.no_invites": { mn: "Урилга алга", en: "No invites" },
  "cp.m.ops.no_invites_note": {
    mn: "Регистрээр нь хайж олоод оператор болгож урина уу.",
    en: "Look somebody up by registration number and invite them as an operator.",
  },
  "cp.m.ops.levels": { mn: "Эрхийн түвшин", en: "Roles" },
  "cp.m.ops.level.superadmin": {
    mn: "Бүх тохиргоо, оператор, байгууллагыг удирдана.",
    en: "Runs every setting, operator and organisation.",
  },
  "cp.m.ops.level.operator": {
    mn: "Байгууллага үүсгэж, түр зогсоож, тохиргоо, мэдэгдлийг удирдана.",
    en: "Creates and suspends organisations, runs settings and announcements.",
  },
  "cp.m.ops.level.support": {
    mn: "Хэрэглэгчдэд тусалж, байгууллагын дотор нэвтэрч харна.",
    en: "Helps users and can step into an organisation.",
  },
  "cp.m.ops.level.auditor": { mn: "Бүгдийг уншина, юу ч өөрчлөхгүй.", en: "Reads everything, changes nothing." },
  "cp.m.ops.invite_title": { mn: "Оператор урих", en: "Invite an operator" },
  "cp.m.ops.invite_note": {
    mn: "Нууц үг ба баталгаажуулагчийн түлхүүрийг дараагийн цонхонд ганц удаа харуулна.",
    en: "The password and the authenticator secret are shown once, on the next screen.",
  },
  "cp.m.ops.change_role": { mn: "Эрх өөрчлөх", en: "Change role" },
  "cp.m.ops.events": { mn: "Үйл явдал", en: "Activity" },
  "cp.m.ops.suspend": { mn: "Түдгэлзүүлэх", en: "Suspend" },
  // ── people (src/portals/admin/console/phone/people-phone.tsx)
  "cp.m.people.sub": { mn: "Платформын бүх данс", en: "Every account on the platform" },
  "cp.m.people.count": { mn: "{n} хэрэглэгч", en: "{n} users" },
  "cp.m.people.empty": { mn: "Хэрэглэгч олдсонгүй", en: "No users found" },
  "cp.m.people.empty_note": { mn: "Шүүлтүүр эсвэл хайлтаа өөрчилнө үү.", en: "Change the filter or the search." },
  "cp.m.people.linked": { mn: "Холбоотой", en: "Linked" },
  "cp.m.people.unlinked": { mn: "Холбоогүй", en: "Not linked" },
  "cp.m.people.last_active": { mn: "Сүүлд идэвхтэй", en: "Last active" },
  "cp.m.people.details": { mn: "Дэлгэрэнгүй", en: "Details" },
  // ── organisations (src/portals/admin/console/phone/tenants-phone.tsx)
  "cp.m.tenants.sub": { mn: "Платформд бүртгэлтэй tenant-ууд", en: "The tenants registered on the platform" },
  "cp.m.tenants.add": { mn: "Нэмэх", en: "Add" },
  "cp.m.tenants.count": { mn: "{n} байгууллага", en: "{n} organisations" },
  "cp.m.tenants.no_reg": { mn: "Регистргүй", en: "No registration" },
  "cp.m.tenants.members": { mn: "Гишүүн", en: "Members" },
  "cp.m.tenants.apps": { mn: "Апп", en: "Apps" },
  "cp.m.tenants.last_active": { mn: "Сүүлд идэвхтэй", en: "Last active" },
  "cp.m.tenants.open": { mn: "Самбар нээх", en: "Open" },
  "cp.m.tenants.none_here": { mn: "Энэ ангилалд байгууллага алга", en: "No organisations in this state" },
  "cp.m.tenants.other_filter": { mn: "Өөр шүүлтүүр сонгоно уу.", en: "Choose another filter." },
  // ── RP applications (src/portals/admin/console/phone/rp-phone.tsx)
  "cp.m.rp.sub": { mn: "Relying party холболтын хүсэлтүүд", en: "Requests to connect as a relying party" },
  "cp.m.rp.count": { mn: "{n} өргөдөл", en: "{n} applications" },
  "cp.m.rp.none_pending": { mn: "Хүлээгдэж буй өргөдөл алга", en: "No pending applications" },
  "cp.m.rp.empty_note": {
    mn: "Гадны систем Gerege Nexus-ээр нэвтрэлт холбохыг хүсэхэд энд харагдана.",
    en: "An outside system asking to sign people in with Gerege Nexus shows up here.",
  },
  // ── health (src/portals/admin/console/phone/health-phone.tsx)
  "cp.m.health.api": { mn: "API", en: "API" },
  "cp.m.health.checked": { mn: "Сүүлд шалгасан {time}", en: "Checked at {time}" },
  // ── settings (src/portals/admin/console/phone/settings-phone.tsx)
  "cp.m.settings.dark": { mn: "Харанхуй горим", en: "Dark mode" },
  "cp.m.settings.eid": { mn: "e-ID Mongolia", en: "e-ID Mongolia" },
  "cp.m.settings.history": { mn: "Үйл явдлын түүх", en: "Activity history" },
  "cp.m.settings.platform_config": { mn: "Платформын тохиргоо", en: "Platform settings" },
  // ── who may use an app (src/portals/admin/console/app-audience.tsx)
  "cp.apps.audience.button": { mn: "Эрх", en: "Access" },
  "cp.apps.audience.title": { mn: "Хэн ашиглах вэ", en: "Who may use it" },
  "cp.apps.audience.everyone": { mn: "Бүгд", en: "Everyone" },
  "cp.apps.audience.listed": { mn: "Зөвхөн сонгосон", en: "Only those listed" },
  "cp.apps.audience.everyone_hint": {
    mn: "Энэ deployment-ийн бүх байгууллага, хувь хүн ашиглаж болно.",
    en: "Every organisation and person on this deployment may use it.",
  },
  "cp.apps.audience.listed_hint": {
    mn: "Доор сонгосон байгууллага, хүнээс бусад нь харахгүй, суулгахгүй, нээхгүй. Өгөгдөл нь хэвээр үлдэнэ.",
    en: "Everyone not listed below cannot see, install or open it. Their data stays.",
  },
  "cp.apps.audience.core": { mn: "Суурь апп", en: "Core app" },
  "cp.apps.audience.core_hint": {
    mn: "Бүх байгууллага, хувь хүнд өөрөө суугдана. Админ нь унтрааж, устгаж чадахгүй.",
    en: "Installed for every organisation and person without asking. No administrator can switch it off or remove it.",
  },
  "cp.apps.audience.organisations": { mn: "Байгууллага", en: "Organisations" },
  "cp.apps.audience.people": { mn: "Хувь хүн", en: "People" },
  "cp.apps.audience.search": { mn: "Нэр, имэйлээр хайх", en: "Search by name or email" },
  "cp.apps.audience.nothing": { mn: "Олдсонгүй", en: "Nothing found" },
  "cp.apps.audience.save": { mn: "Хадгалах", en: "Save" },
  "cp.apps.audience.saved": { mn: "{app}: эрх хадгалагдлаа", en: "{app}: access saved" },
  "cp.apps.audience.restricted": { mn: "Хязгаарлагдсан", en: "Restricted" },
} as const;
