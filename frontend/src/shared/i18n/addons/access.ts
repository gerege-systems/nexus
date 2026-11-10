/**
 * access — Tenant access control — roles, rights and who holds them.
 */
export const access = {
  "access.view.eyebrow": { mn: "Хандалтын удирдлага · Байгууллагын аюулгүй байдал", en: "Access control · Organisation security" },
  "access.view.title": { mn: "Эрхийн тохиргоо", en: "Access rights" },
  "access.view.members_subtitle": {
    mn: "Байгууллагын гишүүд, тэдний дүр.",
    en: "The organisation's members and their roles.",
  },
  "access.view.subtitle": {
    mn: "Дүр бүрийн эрх болон хэрэглэгчдэд дүр оноохыг удирдана.",
    en: "Manage the additive rights of each role and who holds them.",
  },
  "access.view.tab_roles": { mn: "Дүр ба эрх", en: "Roles and rights" },
  "access.view.matrix_title": { mn: "Эрхийн матриц", en: "Role matrix" },
  "access.view.matrix_hint": {
    mn: "Бүх role-ийн эрхийг нэг дор: мөр нь эрх, багана нь role",
    en: "Every role's rights at once: a row per right, a column per role",
  },
  "access.view.matrix_permission": { mn: "Эрх", en: "Right" },
  "access.view.tab_members": { mn: "Хэрэглэгчид", en: "Members" },
  // Хаалган дээр хүлээж байгаа хүмүүс. «Гишүүд» табтай зэрэгцээ: нэг нь
  // дотор байгаа хүмүүс, нөгөө нь орохыг хүсэж байгаа хүмүүс.
  "access.view.tab_requests": { mn: "Хүсэлт", en: "Requests" },
  "access.view.requests_title": { mn: "Нэгдэх хүсэлтүүд", en: "Requests to join" },
  "access.view.requests_hint": {
    mn: "Эдгээр хүн танай байгууллагад нэгдэхийг хүссэн. Зөвшөөрвөл гишүүн болж, анхдагч эрхээ авна.",
    en: "These people asked to join your organisation. Accepting makes them a member with the default role.",
  },
  "access.message.no_requests": { mn: "Хүлээгдэж буй хүсэлт алга.", en: "Nobody is waiting." },
  "access.action.accept": { mn: "Зөвшөөрөх", en: "Accept" },
  "access.action.decline": { mn: "Татгалзах", en: "Decline" },
  "access.message.request_accepted": { mn: "{name} гишүүн боллоо.", en: "{name} is now a member." },
  "access.message.request_declined": { mn: "{name}-ийн хүсэлтээс татгалзлаа.", en: "{name}'s request was declined." },
  "access.message.error_decide": { mn: "Хүсэлтэд хариулж чадсангүй.", en: "Could not answer the request." },
  "access.view.create_role": { mn: "Шинэ role", en: "New role" },
  "access.view.members_title": { mn: "Хэрэглэгчийн role оноолт", en: "Role assignment" },
  "access.view.members_hint": {
    mn: "Олон role-ийн эрх нийлж үйлчилнэ. Өөрчлөлт шууд хадгалагдана.",
    en: "Rights from several roles add up. Changes save immediately.",
  },

  "access.field.code_placeholder": { mn: "sales_manager", en: "sales_manager" },
  "access.field.name_placeholder": { mn: "Борлуулалтын менежер", en: "Sales manager" },
  "access.field.description_placeholder": { mn: "Тайлбар", en: "Description" },

  "access.action.create_role": { mn: "Role нэмэх", en: "Add role" },
  "access.action.make_admin": { mn: "Админ болгох", en: "Make administrator" },

  "access.message.loading": { mn: "Эрхийн тохиргоо ачаалж байна…", en: "Loading access settings…" },
  "access.message.role_summary": { mn: "{count} эрх", en: "{count} rights" },
  "access.message.no_description": { mn: "Тайлбаргүй", en: "No description" },
  "access.message.admin_note": {
    mn: "Administrator role бүх эрхийг автоматаар эзэмшинэ.",
    en: "The administrator role always holds every right.",
  },
  "access.message.confirm_delete": { mn: "«{name}» дүрийг устгах уу?", en: "Delete the “{name}” role?" },
  "access.message.saved": { mn: "Эрхүүд хадгалагдлаа", en: "Rights saved" },
  "access.message.role_created": { mn: "Role үүслээ", en: "Role created" },
  "access.message.role_deleted": { mn: "Role устлаа", en: "Role deleted" },
  "access.message.confirm_admin": {
    mn: "{name}-г админ болгох уу? Админ нь гишүүд, эрх, тохиргоог удирдаж, байгууллагын бүх өгөгдөлд хүрнэ.",
    en: "Make {name} an administrator? An administrator manages members, roles and settings, and reaches everything the organisation keeps.",
  },
  "access.message.member_updated": { mn: "Хэрэглэгчийн role шинэчлэгдлээ", en: "Member roles updated" },
  "access.message.error_load": { mn: "Эрхийн мэдээлэл ачаалж чадсангүй", en: "Could not load access settings" },
  "access.message.error_save": { mn: "Хадгалж чадсангүй", en: "Could not save" },
  "access.message.error_create": { mn: "Role үүсгэж чадсангүй", en: "Could not create the role" },
  "access.message.error_delete": { mn: "Устгаж чадсангүй", en: "Could not delete" },
  "access.message.error_assign": { mn: "Role оноож чадсангүй", en: "Could not assign the role" },
  // The improved design (Эрхийн тохиргоо (сайжруулсан)): the role list's
  // lines, the editor's toolbar and the apps the rights belong to.
  "access.view.roles_list": { mn: "Role", en: "Roles" },
  "access.message.role_meta_admin": { mn: "Бүх эрх · автоматаар", en: "Every right · automatically" },
  "access.field.code": { mn: "Код", en: "Code" },
  "access.field.name": { mn: "Нэр", en: "Name" },
  "access.field.description": { mn: "Тайлбар", en: "Description" },
  "access.message.additive": {
    mn: "Эрхүүд {strong} үйлчилнэ — олон role-той хүнд бүх role-ийн эрх нийлнэ. Administrator бүх эрхийг автоматаар эзэмшинэ.",
    en: "Rights {strong} — someone with several roles holds all of their rights. The administrator holds every right automatically.",
  },
  "access.message.additive_strong": { mn: "нэмэгдэж", en: "add up" },
  "access.message.of_rights": { mn: "/ {total} эрх", en: "/ {total} rights" },
  "access.field.search": { mn: "Эрх хайх — нэр эсвэл код", en: "Search rights — name or code" },
  "access.filter.all": { mn: "Бүгд", en: "All" },
  "access.filter.on": { mn: "Сонгосон", en: "Granted" },
  "access.filter.off": { mn: "Сонгоогүй", en: "Not granted" },
  "access.message.unsaved": { mn: "{n} хадгалаагүй өөрчлөлт", en: "{n} unsaved changes" },
  "access.message.changed": { mn: "Өөрчлөгдсөн", en: "Changed" },
  "access.message.no_match": { mn: "Тохирох эрх алга.", en: "No matching rights." },
  "access.action.toggle_group": { mn: "{name} — бүх эрх", en: "{name} — every right" },
  "access.app.documents": { mn: "Баримт бичиг", en: "Documents" },
  "access.app.hrms": { mn: "Хүний нөөц", en: "Human resources" },
  "access.app.join_requests": { mn: "Нэгдэх хүсэлт", en: "Join requests" },
  "access.app.organisation": { mn: "Байгууллага", en: "Organisation" },
} as const;
