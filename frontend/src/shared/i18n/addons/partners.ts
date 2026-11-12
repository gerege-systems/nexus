/**
 * partners — «Түнш» (/account/partners, src/features/partners): consented
 * links between organisations and people.
 */
export const partners = {
  "partners.view.title": { mn: "Түншлэл", en: "Partnerships" },
  "partners.view.subtitle": {
    mn: "Харилцан зөвшөөрсөн байгууллага, хүмүүс. Түнш нь таны ажилтан биш: таны өгөгдөл, эрхэд хандахгүй.",
    en: "Organisations and people you agreed to work with. A partner is not your staff: they get no access to your data.",
  },
  "partners.tab.active": { mn: "Түншүүд", en: "Partners" },
  "partners.tab.incoming": { mn: "Түншлэх хүсэлт", en: "Requests" },
  "partners.tab.outgoing": { mn: "Илгээсэн", en: "Sent" },
  "partners.kind.organisation": { mn: "Байгууллага", en: "Organisation" },
  "partners.kind.personal": { mn: "Хувь хүн", en: "Person" },
  "partners.empty.active": { mn: "Одоогоор түнш алга", en: "No partners yet" },
  "partners.empty.active_hint": {
    mn: "Байгууллага эсвэл хүнд түншлэлийн хүсэлт илгээгээрэй. Тэд зөвшөөрвөл энд гарна.",
    en: "Send a partnership request to an organisation or a person. Once they accept, they show here.",
  },
  "partners.empty.incoming": { mn: "Хүлээгдэж буй хүсэлт алга", en: "No requests waiting" },
  "partners.empty.outgoing": { mn: "Илгээсэн хүсэлт алга", en: "No requests sent" },
  "partners.action.add": { mn: "Түнш нэмэх", en: "Add a partner" },
  "partners.action.send": { mn: "Хүсэлт илгээх", en: "Send request" },
  "partners.action.accept": { mn: "Зөвшөөрөх", en: "Accept" },
  "partners.action.decline": { mn: "Татгалзах", en: "Decline" },
  "partners.action.cancel": { mn: "Буцаах", en: "Withdraw" },
  "partners.action.end": { mn: "Түншлэл дуусгах", en: "End partnership" },
  "partners.settings.title": { mn: "Түншлэлийн хүсэлт", en: "Partnership requests" },
  "partners.settings.subtitle": {
    mn: "Бусад байгууллага, хүмүүс танай байгууллагатай хэрхэн түнш болох вэ",
    en: "How other organisations and people become this organisation's partners",
  },
  "partners.settings.saved": { mn: "Хадгалагдлаа", en: "Saved" },
  "partners.policy.title": { mn: "Түншлэлийн хүсэлтийг зөвшөөрөх", en: "Approving partnership requests" },
  "partners.policy.scope": {
    mn: "Зөвхөн түншлэлийн хүсэлтэд хамаарна. «Харилцаа»-ны элсэх, үйлчилгээний хүсэлтэд нөлөөлөхгүй.",
    en: "Partnership requests only. Join and service requests in «Communication» are not affected.",
  },
  "partners.policy.manual": { mn: "Админ, менежер бүгдийг зөвшөөрнө", en: "Admins and managers approve each one" },
  "partners.policy.manual_hint": {
    mn: "Хүсэлт бүр «Түншлэл» › «Түншлэх хүсэлт»-д хүлээгдэнэ. Анхдагч.",
    en: "Each request waits under «Partnerships» › «Requests». The default.",
  },
  "partners.policy.organisations": { mn: "Байгууллагаас ирснийг автоматаар", en: "Organisations automatically" },
  "partners.policy.organisations_hint": {
    mn: "Байгууллагын хүсэлт шууд түнш болно; хувь хүнийхийг админ, менежер зөвшөөрнө.",
    en: "An organisation's request is accepted at once; a person's is approved by an admin or a manager.",
  },
  "partners.policy.auto": { mn: "Бүгдийг автоматаар", en: "Everyone automatically" },
  "partners.policy.auto_hint": {
    mn: "Хүсэлт ирмэгц шууд түнш болно. Танай ажилтан түнш болохгүй дүрэм хэвээр.",
    en: "Every request is accepted as it arrives. Your own staff still cannot be partners.",
  },
  "partners.developer.title": { mn: "Хөгжүүлэгч байгууллага", en: "Developer organisation" },
  "partners.developer.text": {
    mn: "Платформыг бүтээж, ажиллуулдаг байгууллага. Түнш болж дэмжлэг, хамтын ажиллагаагаа шууд холбоорой.",
    en: "The organisation that builds and runs the platform. Become partners for support and working together.",
  },
  "partners.developer.ask": { mn: "Түнш болох хүсэлт илгээх", en: "Ask to be partners" },
  "partners.action.message": { mn: "Мессеж бичих", en: "Message" },
  "partners.action.save": { mn: "Хадгалах", en: "Save" },
  "partners.field.who": { mn: "Хэнтэй", en: "With whom" },
  "partners.field.organisation_hint": { mn: "Нэр эсвэл хаягаар хайж Enter дарна уу", en: "Search by name or address, then press Enter" },
  "partners.field.handle": { mn: "Хэрэглэгчийн нэр эсвэл утас", en: "Username or phone" },
  "partners.field.handle_hint": {
    mn: "@нэр эсвэл баталгаажсан утасны дугаар. Хүнийг нэрээр нь хайхгүй.",
    en: "@username or a verified phone number. People are not searchable by name.",
  },
  "partners.field.note": { mn: "Зурвас (заавал биш)", en: "Note (optional)" },
  "partners.field.label": { mn: "Таны шошго", en: "Your label" },
  "partners.field.label_hint": {
    mn: "Жишээ нь: Нийлүүлэгч, Харилцагч. Зөвхөн танай тал харна.",
    en: "E.g. Supplier, Customer. Only your side sees it.",
  },
  "partners.state.pending": { mn: "Хүлээгдэж буй", en: "Pending" },
  "partners.state.active": { mn: "Түнш", en: "Partner" },
  "partners.message.sent": { mn: "Хүсэлт илгээгдлээ", en: "Request sent" },
  "partners.message.now_partners": { mn: "Та одоо түншүүд боллоо", en: "You are now partners" },
  "partners.error.not_found": {
    mn: "Олдсонгүй. Хүнийг яг хэрэглэгчийн нэр эсвэл утсаар нь хайна.",
    en: "Not found. A person is found by their exact username or phone.",
  },
  "partners.error.staff": {
    mn: "Энэ хүн тухайн байгууллагын ажилтан тул түнш болохгүй.",
    en: "This person works at that organisation, so they are staff, not a partner.",
  },
  "partners.error.read_only": { mn: "Танд түншлэлийг удирдах эрх алга", en: "You may not manage partners here" },
  "partners.view.elsewhere": { mn: "Энэ хүсэлт өөр ажлын орчинд байна", en: "This request is in another workspace" },
  "partners.action.switch": { mn: "Шилжих", en: "Switch" },
  "partners.contact.show": { mn: "Холбоо барих мэдээлэл харах", en: "Show contact info" },
  "partners.contact.not_shared": {
    mn: "Энэ түнш холбоо барих мэдээллээ хуваалцаагүй байна",
    en: "This partner does not share their contact info",
  },
  "partners.contact.empty": { mn: "Холбоо барих мэдээлэл бөглөөгүй байна", en: "No contact info filled in" },
  "partners.contact.registration": { mn: "Регистр", en: "Registration" },
  "partners.contact.share_mine": { mn: "Миний холбоо барих мэдээллийг харуулах", en: "Show my contact info" },
  "partners.contact.sharing": {
    mn: "Энэ түнш таны утас, имэйл, хаягийг харна",
    en: "This partner sees your phone, email and address",
  },
  "partners.contact.not_sharing": {
    mn: "Энэ түнш таны холбоо барих мэдээллийг харахгүй",
    en: "This partner does not see your contact info",
  },
} as const;
