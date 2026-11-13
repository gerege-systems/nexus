/**
 * join — An organisation's door: its QR, its join form, and the public page a
 * person opens from the QR (app/join/[slug]). Migration 00153.
 */
export const join = {
  // The administrator's side, on the organisation's profile.
  "join.view.door_title": { mn: "Элсэх QR ба маягт", en: "Join QR and form" },
  "join.view.door_sub": {
    mn: "Хүмүүс байгууллагад хэрхэн элсэх: QR, холбоос, хүсэлтийн журам ба маягт.",
    en: "How people join the organisation: the QR, the link, the policy and the form.",
  },
  "join.view.door_hint": {
    mn: "Энэ QR кодыг хэвлэж наах, илгээх боломжтой. Уншуулсан хүн e-ID-ээр нэвтэрч, доорх маягтыг бөглөөд элсэх хүсэлт илгээнэ.",
    en: "Print or send this QR code. Whoever scans it signs in with e-ID, fills in the form below and asks to join.",
  },
  "join.action.copy_link": { mn: "Холбоос хуулах", en: "Copy link" },
  "join.action.download_qr": { mn: "QR татах", en: "Download QR" },
  "join.message.copied": { mn: "Хуулагдлаа", en: "Copied" },
  "join.view.form_title": { mn: "Нэмэлт мэдээлэл", en: "Additional information" },
  "join.view.form_hint": {
    mn: "e-ID-ээс овог нэр, регистр автоматаар ирнэ. Үүнээс гадна юу асуухаа энд нэмнэ.",
    en: "Name and registration number come from e-ID. Add what else you need to ask.",
  },
  "join.field.label": { mn: "Асуулт", en: "Question" },
  "join.field.type": { mn: "Төрөл", en: "Type" },
  "join.field.required": { mn: "Заавал", en: "Required" },
  "join.field.options": { mn: "Сонголтууд (таслалаар)", en: "Options (comma separated)" },
  "join.type.text": { mn: "Текст", en: "Text" },
  "join.type.textarea": { mn: "Урт текст", en: "Long text" },
  "join.type.phone": { mn: "Утас", en: "Phone" },
  "join.type.email": { mn: "И-мэйл", en: "E-mail" },
  "join.type.date": { mn: "Огноо", en: "Date" },
  "join.type.number": { mn: "Тоо", en: "Number" },
  "join.type.select": { mn: "Сонголт", en: "Choice" },
  "join.action.add_field": { mn: "Асуулт нэмэх", en: "Add a question" },
  "join.field.approval": { mn: "Элсэх хүсэлтийг", en: "Requests to join" },
  "join.action.save_door": { mn: "Хадгалах", en: "Save" },
  "join.message.form_saved": { mn: "Хадгалагдлаа.", en: "Saved." },
  "join.message.no_fields": { mn: "Нэмэлт асуулт алга — зөвхөн e-ID-ийн мэдээлэл авна.", en: "No extra questions — e-ID details only." },

  // The person's side: the public page.
  "join.view.eyebrow": { mn: "Байгууллагад элсэх", en: "Join an organisation" },
  "join.view.signin_hint": {
    mn: "Элсэх хүсэлт илгээхийн тулд e-ID-ээр нэвтэрнэ. Таны овог нэр, регистр e-ID-ээс автоматаар бөглөгдөнө.",
    en: "Sign in with e-ID to ask to join. Your name and registration number come from e-ID.",
  },
  "join.action.signin": { mn: "e-ID-ээр нэвтэрч үргэлжлүүлэх", en: "Continue with e-ID" },
  // A private platform opens no account at a first sign-in: an organisation takes new people by invitation.
  "join.message.invite_only": {
    mn: "Энэ байгууллагад зөвхөн урилгаар нэгдэнэ — админаас урилга авна уу.",
    en: "This organisation takes new members by invitation only — ask its administrator for an invitation.",
  },
  "join.action.signin_existing": { mn: "Бүртгэлтэй бол нэвтрэх", en: "Sign in if you already have an account" },
  // An organisation's invitation to somebody who already has an account: an offer they answer (invitation-offers.tsx).
  "join.offer.title": { mn: "Танд ирсэн урилга", en: "Invitations for you" },
  "join.offer.join": { mn: "Нэгдэх", en: "Join" },
  "join.offer.decline": { mn: "Татгалзах", en: "Decline" },
  "join.offer.member": { mn: "Энгийн гишүүн", en: "Member" },
  "join.offer.until": { mn: "{date} хүртэл", en: "Until {date}" },
  "join.offer.joined": { mn: "Та {name}-д нэгдлээ.", en: "You joined {name}." },
  "join.offer.failed": { mn: "Урилгуудыг ачаалж чадсангүй.", en: "Could not load your invitations." },
  "join.view.you": { mn: "Таны мэдээлэл (e-ID)", en: "You (from e-ID)" },
  "join.field.message": { mn: "Нэмэлт тайлбар (заавал биш)", en: "Note (optional)" },
  "join.action.send": { mn: "Элсэх хүсэлт илгээх", en: "Ask to join" },
  "join.message.joined": { mn: "Та {name}-ийн гишүүн боллоо.", en: "You are now a member of {name}." },
  "join.message.asked": {
    mn: "Хүсэлт тань {name}-д очлоо. Админ шийдэхэд мэдэгдэл ирнэ.",
    en: "Your request reached {name}. You will be told when an administrator decides.",
  },
  "join.action.open_workspace": { mn: "Ажлын орчин руу", en: "Go to the workspace" },
  "join.message.not_found": { mn: "Ийм байгууллага олдсонгүй.", en: "No organisation answers to this address." },
  "join.message.closed": { mn: "Энэ байгууллага одоогоор гишүүн авахгүй байна.", en: "This organisation is not taking members right now." },
  // Found dialog: an organisation e-ID lists that is already here, with this person in it.
  "me.message.registered_here": { mn: "Байгууллага бүртгэгдсэн — та гишүүн", en: "Organisation registered — you are a member" },
} as const;
