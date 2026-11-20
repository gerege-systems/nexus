/**
 * core — the organisation and the people in it.
 *
 * Terms here name what an organisation *is* rather than what any one app does
 * with it, so they are deliberately the plainest words available: a
 * registration number is called a registration number, not a "company code".
 */
export const core = {
  // The Organisation profile app's front page (/organisation/dashboard), the
  // organisation's counterpart of the person's /me and the operator's
  // /cp/profile: who this organisation is, and what has happened in it lately.
  "core.dashboard.lede": {
    mn: "Хэн бэ, хэдэн гишүүнтэй, ямар апп суулгасан, сүүлд юу болсон — нэг дор.",
    en: "Who it is, how many members and apps it has, and what happened lately — in one place.",
  },
  // The improved design's additions: the active organisation's figures, the
  // activity tab's chips and day groups, the profile tab's aside, the states.
  "core.dashboard.status": {
    mn: "Сүүлийн үйлдэл {when} · {members} гишүүн · {apps} апп",
    en: "Last action {when} · {members} members · {apps} apps",
  },
  "core.dashboard.ago_now": { mn: "саяхан", en: "just now" },
  "core.dashboard.ago_min": { mn: "{n} минутын өмнө", en: "{n} min ago" },
  "core.dashboard.ago_hour": { mn: "{n} цагийн өмнө", en: "{n} h ago" },
  "core.dashboard.fact.contact_t": { mn: "Холбоо барих", en: "Contact" },
  "core.dashboard.fact.parent": { mn: "Дээд байгууллага", en: "Parent organisation" },
  "core.dashboard.fact.join_on_request_long": { mn: "Хүсэлтээр — админ шийднэ", en: "On request — an admin decides" },
  "core.dashboard.fact.join_open_long": { mn: "Нээлттэй — шууд нэгдэнэ", en: "Open — people join directly" },
  "core.dashboard.cta.access": { mn: "Хандалт →", en: "Access →" },
  "core.dashboard.cta.manage": { mn: "Удирдах →", en: "Manage →" },
  "core.dashboard.cta.view": { mn: "Харах →", en: "View →" },
  "core.dashboard.unit.installed": { mn: "апп суусан", en: "apps installed" },
  "core.dashboard.unit.fields": { mn: "талбар", en: "fields" },
  "core.dashboard.note.printed": { mn: "Бүрэн — баримт, тайланд хэвлэгдэнэ", en: "Complete — printed on documents and reports" },
  "core.dashboard.week_per_day": { mn: "≈ {n} / өдөр", en: "≈ {n} / day" },
  "core.dashboard.week_note_active": { mn: "Бүх гишүүний аудитад бичигдсэн үйлдэл", en: "Every member's actions recorded in the audit" },
  "core.dashboard.setup.short": { mn: "Байгууллагаа тохируулъя", en: "Set up your organisation" },
  "core.dashboard.setup.next": { mn: "Дараагийнх:", en: "Next:" },
  "core.dashboard.kind.all": { mn: "Бүгд", en: "All" },
  "core.dashboard.kind.app": { mn: "Апп", en: "Apps" },
  "core.dashboard.kind.members": { mn: "Гишүүд", en: "Members" },
  "core.dashboard.kind.access": { mn: "Эрх", en: "Access" },
  "core.dashboard.kind.profile": { mn: "Мэдээлэл", en: "Details" },
  "core.dashboard.kind.auth": { mn: "Нэвтрэлт", en: "Sign-in" },
  "core.dashboard.kind.other": { mn: "Бусад", en: "Other" },
  "core.dashboard.search": { mn: "Хэн, юу гэж хайх…", en: "Search who or what…" },
  "core.dashboard.today": { mn: "Өнөөдөр", en: "Today" },
  "core.dashboard.yesterday": { mn: "Өчигдөр", en: "Yesterday" },
  "core.dashboard.n_actions": { mn: "{n} үйлдэл", en: "{n} actions" },
  "core.dashboard.showing": { mn: "Сүүлийн {total} үйлдлээс {n}-г харуулж байна", en: "Showing {n} of the last {total} actions" },
  "core.dashboard.no_match": { mn: "Тохирох үйлдэл алга.", en: "No matching actions." },
  "core.dashboard.detail.target_type": { mn: "Объектын төрөл", en: "Target type" },
  "core.dashboard.detail.target": { mn: "Объект", en: "Target" },
  "core.dashboard.error_t": { mn: "Самбарыг ачаалж чадсангүй", en: "The dashboard could not be loaded" },
  "core.dashboard.error_d": {
    mn: "Сервертэй холбогдоход алдаа гарлаа. Таны өгөгдөл хэвээр байгаа.",
    en: "Something went wrong reaching the server. Your data is unchanged.",
  },
  "core.profile.banner_b": { mn: "Регистрийн дугаараа оруулбал", en: "Enter the registration number" },
  "core.profile.banner_d": {
    mn: "«ХУР-аас дуудаж шинэчлэх» нээгдэж, нэр, хаягийг улсын бүртгэлээс автоматаар татна.",
    en: "and «Update from Core» fills the name and address from the state register.",
  },
  "core.profile.completeness": { mn: "Профайл бүрэн байдал", en: "Profile completeness" },
  "core.profile.filled": { mn: "{total} талбараас {n} нь бөглөгдсөн", en: "{n} of {total} filled in" },
  "core.profile.no_changes": { mn: "Хадгалаагүй өөрчлөлт алга", en: "No unsaved changes" },
  "core.profile.changes": { mn: "{n} өөрчлөлт хадгалаагүй", en: "{n} unsaved changes" },
  "core.profile.save_note": {
    mn: "Баримт бичиг, тайланд хэвлэгдэнэ. Зөвхөн өөрчилсөн талбарыг илгээнэ.",
    en: "Printed on documents and reports. Only the fields you changed are sent.",
  },
  "core.profile.defaults_note": {
    mn: "Хэн нэгэн өөрөөр заагаагүй үед ашиглагдана — хүн өөрийн хэлийг сонгож болно.",
    en: "Used where nobody chose otherwise — each person can pick their own language.",
  },
  // The greeting above the name, by the reader's hour.
  "core.dashboard.greet_morning": { mn: "Өглөөний мэнд, {name}", en: "Good morning, {name}" },
  "core.dashboard.greet_day": { mn: "Өдрийн мэнд, {name}", en: "Good afternoon, {name}" },
  "core.dashboard.greet_evening": { mn: "Оройн мэнд, {name}", en: "Good evening, {name}" },
  "core.dashboard.invite": { mn: "Гишүүн урих", en: "Invite members" },
  // Getting started: four steps, each read from the organisation as it is.
  "core.dashboard.setup.eyebrow": { mn: "ЭХЛЭЛ", en: "GETTING STARTED" },
  "core.dashboard.setup.title": { mn: "Байгууллагаа бүрэн тохируулъя", en: "Let's finish setting up your organisation" },
  "core.dashboard.setup.created_t": { mn: "Байгууллага үүссэн", en: "Organisation created" },
  "core.dashboard.setup.created_d": { mn: "Нэр, slug, цагийн бүс тохирсон.", en: "Name, slug and time zone are set." },
  "core.dashboard.setup.profile_t": { mn: "Профайлаа бөглөх", en: "Complete the profile" },
  "core.dashboard.setup.profile_d": {
    mn: "Регистр, татвар, хаяг — баримт, тайланд хэвлэгдэнэ.",
    en: "Registration, tax number, address — printed on documents and reports.",
  },
  "core.dashboard.setup.members_t": { mn: "Гишүүдээ урих", en: "Invite your members" },
  "core.dashboard.setup.members_d": { mn: "Нэгдэх хүсэлтийг батлах эсвэл холбоос илгээх.", en: "Approve join requests or send a link." },
  "core.dashboard.setup.app_t": { mn: "Эхний аппаа суулгах", en: "Install your first app" },
  "core.dashboard.setup.app_d": { mn: "App Store-оос гарын үсэгтэй апп сонгоно.", en: "Choose a signed app from the App Store." },
  "core.dashboard.setup.done": { mn: "Дууссан", en: "Done" },
  "core.dashboard.cta.fill": { mn: "Бөглөх →", en: "Fill in →" },
  "core.dashboard.cta.invite": { mn: "Урих →", en: "Invite →" },
  "core.dashboard.cta.store": { mn: "App Store →", en: "App Store →" },
  "core.dashboard.cta.activity": { mn: "Үйл явдал →", en: "Activity →" },
  "core.dashboard.cta.all": { mn: "Бүгдийг харах →", en: "See all →" },
  // The identity card's facts.
  "core.dashboard.fact.reg_no": { mn: "Улсын бүртгэлийн дугаар", en: "State registration number" },
  "core.dashboard.fact.tax_no": { mn: "Татвар төлөгчийн дугаар", en: "Taxpayer number" },
  "core.dashboard.fact.address": { mn: "Хаяг", en: "Address" },
  "core.dashboard.fact.contact": { mn: "Утас · имэйл", en: "Phone · email" },
  "core.dashboard.fact.legal_name": { mn: "Хууль ёсны нэр", en: "Legal name" },
  "core.dashboard.fact.join": { mn: "Нэгдэх журам", en: "How people join" },
  "core.dashboard.fact.join_on_request": { mn: "Хүсэлтээр", en: "On request" },
  "core.dashboard.fact.join_open": { mn: "Нээлттэй", en: "Open" },
  "core.dashboard.fact.join_closed": { mn: "Хаалттай", en: "Closed" },
  "core.dashboard.fact.none": { mn: "Нэмээгүй", en: "Not added" },
  "core.dashboard.edit_profile": { mn: "Профайл засах", en: "Edit profile" },
  "core.dashboard.access": { mn: "Хандалт", en: "Access" },
  // The figures.
  "core.dashboard.unit.people": { mn: "хүн", en: "people" },
  "core.dashboard.unit.apps": { mn: "апп", en: "apps" },
  "core.dashboard.unit.complete": { mn: "% бүрэн", en: "% complete" },
  "core.dashboard.unit.actions": { mn: "үйлдэл", en: "actions" },
  "core.dashboard.note.only_you": { mn: "Зөвхөн та байна", en: "Only you so far" },
  "core.dashboard.note.members": { mn: "{n} идэвхтэй гишүүн", en: "{n} active members" },
  "core.dashboard.note.no_apps": { mn: "Одоогоор суулгаагүй", en: "None installed yet" },
  "core.dashboard.note.apps": { mn: "Суулгасан апп", en: "Installed" },
  "core.dashboard.note.missing": { mn: "{n} талбар дутуу", en: "{n} fields missing" },
  "core.dashboard.note.complete": { mn: "Бүрэн бөглөгдсөн", en: "All filled in" },
  "core.dashboard.profile": { mn: "Мэдээлэл", en: "Details" },
  "core.dashboard.overview": { mn: "Тойм", en: "Overview" },
  "core.dashboard.week": { mn: "Сүүлийн 7 хоног", en: "The last 7 days" },
  "core.dashboard.week_note": {
    mn: "Гишүүд аппаа ашиглаж эхлэхэд энд тоологдоно.",
    en: "Counted here once members start using their apps.",
  },
  // The trail, for anybody who is not its reader.
  "core.dashboard.admin_badge": { mn: "Админд харагдана", en: "Visible to admins" },
  "core.dashboard.locked_t": { mn: "Үйл явдлын бүртгэлийг админ уншина", en: "The activity log is read by admins" },
  "core.dashboard.locked_d": {
    mn: "Энэ нь бүх гишүүний үйлдэл — тиймээс зөвхөн байгууллагын админд нээлттэй. Тоог нь та дээрээс харж байна.",
    en: "It is every member's actions, so it is open to the organisation's admins only. You can see the count above.",
  },
  // Quick links.
  // «Багц ба хязгаар» (portals/org/organisation/plan-limits): the operator's limits for the organisation.
  "core.plan.title": { mn: "Багц ба хязгаар", en: "Plan and limits" },
  "core.plan.sub": { mn: "Танай багцын хязгаар ба энэ сарын хэрэглээ", en: "Your plan's limits and this month's use" },
  "core.plan.users": { mn: "Хэрэглэгч", en: "Users" },
  "core.plan.storage_mb": { mn: "Хадгалах сан", en: "Storage" },
  "core.plan.ai_calls": { mn: "AI дуудлага (энэ сар)", en: "AI calls (this month)" },
  "core.plan.unlimited": { mn: "Хязгааргүй", en: "Unlimited" },
  "core.plan.of": { mn: "{used} / {max}", en: "{used} of {max}" },
  "core.plan.hard": { mn: "Хязгаарт хүрэхэд шинээр нэмэхийг зөвшөөрөхгүй.", en: "At a limit, nothing more is admitted." },
  "core.plan.soft": { mn: "Хязгаар давахад анхааруулна, хаахгүй.", en: "Past a limit you are warned, not stopped." },
  "core.plan.actions": { mn: "Энэ сарын үйлдэл", en: "Actions this month" },
  "core.plan.note": {
    mn: "Багц, хязгаарыг платформын оператор тогтооно. Өөрчлүүлэх бол оператортой холбогдоно уу.",
    en: "The plan and its limits are set by the platform's operator. Ask them to change it.",
  },
  "core.dashboard.members": { mn: "Гишүүд", en: "Members" },
  "core.dashboard.apps": { mn: "Идэвхтэй апп", en: "Active apps" },
  "core.dashboard.actions_7d": { mn: "Сүүлийн 7 хоногийн үйлдэл", en: "Actions in the last 7 days" },
  "core.dashboard.recent": { mn: "Сүүлийн үйлдлүүд", en: "Recent activity" },
  "core.dashboard.no_activity": { mn: "Сүүлийн үед үйлдэл бүртгэгдээгүй.", en: "Nothing has been recorded lately." },
  "core.dashboard.admin_only": {
    mn: "Байгууллагын бүртгэлийг зөвхөн админ уншина.",
    en: "Only an administrator reads the organisation's trail.",
  },
  "core.dashboard.registered": { mn: "Улсын бүртгэлтэй", en: "Registered" },
  "core.dashboard.unregistered": { mn: "Регистргүй", en: "No registration number" },
  "core.dashboard.field.action": { mn: "Үйлдэл", en: "Action" },
  "core.dashboard.field.target": { mn: "Объект", en: "Target" },
  "core.dashboard.field.who": { mn: "Хэн", en: "Who" },
  "core.dashboard.field.when": { mn: "Хэзээ", en: "When" },
  // Байгууллага юуг олон нийтэд зарлаж байгаа (00090). Хүсэлт хүлээж авах нь
  // дотоод шийдвэр, лавлахад гарах нь гадаад амлалт — тиймээс тусдаа дэлгэц.
  "core.view.services_title": { mn: "Нийтэлсэн үйлчилгээ", en: "Published services" },
  "core.view.services_hint": {
    mn: "Эдгээр нь суурилуулалт даяарх лавлахад гарч, иргэн танайхыг олж хүсэлт гаргана. Дотоод кодоо (local.) нийтлэх боломжгүй.",
    en: "These appear in the deployment-wide directory, where a citizen can find you and ask. Your own local. codes cannot be published.",
  },
  "core.message.no_services": { mn: "Нийтэлсэн үйлчилгээ алга.", en: "Nothing published yet." },
  "core.field.service_code": { mn: "код", en: "code" },
  "core.field.service_title": { mn: "юу гэж нэрлэх вэ", en: "what you call it" },
  "core.action.publish": { mn: "Нийтлэх", en: "Publish" },
  "core.action.withdraw": { mn: "Хасах", en: "Withdraw" },
  "core.view.organisation_title": { mn: "Байгууллага", en: "Organisation" },
  "core.view.organisation_subtitle": {
    mn: "Байгууллагын албан ёсны мэдээлэл — баримт бичиг, тайланд хэвлэгдэнэ",
    en: "The organisation's official details — printed on documents and reports",
  },
  "core.view.people_title": { mn: "Ажилтнууд", en: "People" },
  "core.view.people_subtitle": {
    mn: "Энэ байгууллагад ажиллаж буй хүмүүс, тэдний албан тушаал, харьяалал",
    en: "Who works in this organisation, their job title and where they belong",
  },
  "core.view.departments_title": { mn: "Хэлтэс, нэгж", en: "Departments" },
  "core.view.departments_subtitle": {
    mn: "Байгууллагын бүтэц — аль нэгж хэнд харьяалагдахыг тодорхойлно",
    en: "How the organisation is arranged — which unit reports to which",
  },
  "core.view.archived": { mn: "Архивласан нэгж ({count})", en: "Archived units ({count})" },

  "core.group.identity": { mn: "Албан ёсны нэр, бүртгэл", en: "Legal identity" },
  "core.group.address": { mn: "Хаяг", en: "Address" },
  "core.group.contact": { mn: "Холбоо барих", en: "Contact" },
  // Not "settings": these are what the organisation uses when nobody has said
  // otherwise, and a person may still choose their own language over them.
  "core.group.defaults": { mn: "Үндсэн тохиргоо", en: "Defaults" },
  "core.group.affiliation": { mn: "Харьяалал", en: "Affiliation" },

  "core.field.name": { mn: "Платформд харагдах нэр", en: "Name on the platform" },
  "core.field.legal_name": { mn: "Албан ёсны нэр (улсын бүртгэлд)", en: "Legal name (as registered)" },
  "core.field.registration_number": { mn: "Улсын бүртгэлийн дугаар", en: "Registration number" },
  "core.field.tax_number": { mn: "Татвар төлөгчийн дугаар", en: "Tax number" },
  "core.field.province": { mn: "Аймаг / нийслэл", en: "Province / city" },
  "core.field.district": { mn: "Сум / дүүрэг", en: "District" },
  "core.field.khoroo": { mn: "Баг / хороо", en: "Khoroo" },
  "core.field.address_line": { mn: "Дэлгэрэнгүй хаяг", en: "Address" },
  "core.field.admin_code": { mn: "Засаг захиргааны код", en: "Administrative unit code" },
  // The profile's «register» and «join» buttons, side by side (portals/me/profile/organisations-section).
  "me.view.found_short": { mn: "Бүртгүүлэх", en: "Register" },
  "me.view.ask_short": { mn: "Нэгдэх", en: "Join" },
  "core.unit.search": { mn: "Нэрээр хайх…", en: "Search by name…" },
  "core.unit.none": { mn: "Олдсонгүй", en: "No match" },
  "core.unit.unavailable": { mn: "Жагсаалт ачаалагдсангүй", en: "The list did not load" },
  "core.field.postal_code": { mn: "Шуудангийн код", en: "Postal code" },
  "core.field.website": { mn: "Вэб хуудас", en: "Website" },
  "core.field.logo_url": { mn: "Лого (URL)", en: "Logo URL" },
  "core.field.timezone": { mn: "Цагийн бүс", en: "Time zone" },
  "core.field.currency": { mn: "Валют", en: "Currency" },

  "core.field.code": { mn: "Код", en: "Code" },
  "core.field.parent": { mn: "Харьяалагдах нэгж", en: "Reports to" },
  "core.field.parent_organisation": { mn: "Дээд байгууллага", en: "Parent organisation" },
  "core.state.independent": { mn: "Бие даасан", en: "Independent" },
  "core.state.join_on_request": {
    mn: "Хүсэлтээр — админ шийднэ",
    en: "On request — an administrator decides",
  },
  "core.state.join_open": {
    mn: "Нээлттэй — шууд нэгдэнэ",
    en: "Open — they join at once",
  },
  "core.field.manager": { mn: "Хариуцсан ажилтан", en: "Manager" },
  "core.field.people_count": { mn: "{count} ажилтан", en: "{count} people" },
  "core.field.job_title": { mn: "Албан тушаал", en: "Job title" },
  "core.field.department": { mn: "Хэлтэс, нэгж", en: "Department" },
  "core.field.organisation": { mn: "Байгууллага", en: "Organisation" },
  "core.field.roles": { mn: "Эрх", en: "Roles" },
  "core.label.admin": { mn: "Админ", en: "Admin" },

  "core.action.deactivate": { mn: "Идэвхгүй болгох", en: "Deactivate" },
  "core.action.reactivate": { mn: "Сэргээх", en: "Reactivate" },
  "core.action.archive": { mn: "Архивлах", en: "Archive" },
  // Its own term rather than reusing the people one: in Mongolian both are
  // "Сэргээх", but a person is reactivated and a unit is restored, and the
  // languages that distinguish the two should be allowed to.
  "core.action.restore": { mn: "Сэргээх", en: "Restore" },

  // Named, because "are you sure?" is a question nobody can answer without
  // being told what they are about to lose.
  "core.message.confirm_delete": {
    mn: "{name} нэгжийг устгах уу? Энэ үйлдлийг буцаах боломжгүй — түүхээ хадгалах бол оронд нь архивлана уу.",
    en: "Delete {name}? This cannot be undone — archive it instead to keep its history.",
  },
  "core.action.core_sync": { mn: "ХУР-аас дуудаж шинэчлэх", en: "Refresh from the register" },
  "core.hint.core_sync": {
    mn: "Регистрийн дугаараар ХУР-аас албан ёсны нэр, хаяг, холбоо барих мэдээллийг дуудаж шинэчилнэ. Регистрд байхгүй талбарыг хөндөхгүй.",
    en: "Looks the organisation up in Gerege Core by its registration number and refreshes the legal name, address and contact details. A field the register does not hold is left alone.",
  },
  "core.message.core_synced": {
    mn: "Байгууллагын мэдээллийг ХУР-аас шинэчиллээ.",
    en: "The organisation was refreshed from the Gerege Core register.",
  },
  "core.message.saved": { mn: "Байгууллагын мэдээлэл хадгалагдлаа", en: "The organisation's details were saved" },
  // Says what this is and, just as importantly, what it is not: recording a
  // parent grants nobody anything.
  "core.state.join_closed": { mn: "Хаалттай — иргэд хүсэлт гаргахгүй", en: "Closed — citizens cannot ask" },
  "core.message.join_closed_note": {
    mn: "Байгууллага нэгдэх жагсаалтад харагдахгүй, QR болон богино нэрээр хүсэлт гаргах боломжгүй. Гишүүдийг зөвхөн админ нэмж, урина.",
    en: "The organisation is not listed to join, and neither its QR nor its short name takes a request. Only an administrator adds or invites members.",
  },
  "core.message.join_open_note": {
    mn: "QR уншуулсан эсвэл богино нэрийг мэдсэн хэн ч гишүүн болно. Шинэ гишүүн платформын анхдагч «user» ролийг авдаг тул суусан аппуудын уншиж болох мэдээллийг шууд харна — хүсэлтийг зөвшөөрсөнтэй ижил.",
    en: "Anybody who scans the QR or knows the short name becomes a member. A new member receives the platform's default «user» role, so they can read what the installed apps allow — exactly as an approved request would.",
  },

  "core.message.parent_hint": {
    mn: "Салбар, нэгжийг Хэлтэс, нэгж хэсэгт бүртгэнэ. Энд зөвхөн тусдаа хуулийн этгээд болох толгой байгууллагаа заана — өөрийн ажилладаг байгууллагуудаас сонгоно. Энэ нь мэдээллийн хандалтыг өөрчлөхгүй.",
    en: "Branches and offices are departments. This is for a parent that is a separate legal entity, chosen from the organisations you work in. Recording it changes nothing about who can see what.",
  },
  // Said once, at the bottom, rather than as a disabled "Add person" button:
  // the button would suggest the screen could do it and is merely refusing.
  "core.message.people_hint": {
    mn: "Шинэ ажилтныг Тохиргоо → Хандалтын эрх хэсгээс урина. Ажилтныг устгахгүй, идэвхгүй болгодог — түүний хийсэн ажлын түүх хэвээр үлдэнэ.",
    en: "Invite somebody from Settings → Access control. People are deactivated rather than deleted, so what they did stays readable.",
  },
  // The 2026-10 organisation dashboard (src/shell/theme `dashboard: "v2"`).
  "core.dashboard.v2.requests": { mn: "Нэгдэх хүсэлт", en: "Join requests" },
  "core.dashboard.v2.approve": { mn: "Батлах", en: "Approve" },
  "core.dashboard.v2.decline": { mn: "Татгалзах", en: "Decline" },
  "core.dashboard.v2.facts": { mn: "Байгууллагын мэдээлэл", en: "Organisation details" },
  "core.dashboard.v2.edit": { mn: "Засах", en: "Edit" },
  "core.dashboard.v2.missing_list": { mn: "Дутуу: {list}", en: "Missing: {list}" },
  "core.dashboard.v2.registered": { mn: "Улсын бүртгэлтэй", en: "State-registered" },
  "core.dashboard.v2.install_app": { mn: "Апп суулгах", en: "Install an app" },
  "core.dashboard.v2.setup": { mn: "Тохиргоо {done} / {total}", en: "Setup {done} / {total}" },
  "core.dashboard.v2.col_action": { mn: "Үйлдэл", en: "Action" },
  "core.dashboard.v2.col_who": { mn: "Хэн", en: "Who" },
  "core.dashboard.v2.col_when": { mn: "Цаг", en: "When" },
  "core.dashboard.v2.tz_currency": { mn: "Цагийн бүс · валют", en: "Time zone · currency" },
} as const;
