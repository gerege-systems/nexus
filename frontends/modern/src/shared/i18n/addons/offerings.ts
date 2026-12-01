/**
 * offerings — who an organisation's services are for (/org/settings/services) and
 * other organisations' services on «Үйлчилгээ» (src/portals/me/home).
 */
export const offerings = {
  "offerings.audience.staff": { mn: "Ажилтан", en: "Staff" },
  "offerings.audience.partners": { mn: "Харилцагч", en: "Connections" },
  "offerings.audience.public": { mn: "Нийтийн", en: "Public" },
  "offerings.view.title": { mn: "Бусад байгууллагын үйлчилгээ", en: "Other organisations' services" },
  "offerings.action.ask": { mn: "Хүсэлт илгээх", en: "Send a request" },
  "offerings.action.send": { mn: "Илгээх", en: "Send" },
  "offerings.field.note": { mn: "Юу хүсэж байна вэ", en: "What would you like" },
  "offerings.message.sent": {
    mn: "Хүсэлт илгээгдлээ. Явцыг «Харилцаа» › «Илгээсэн хүсэлт»-ээс харна.",
    en: "Request sent. Follow it under «Communication» › «Sent requests».",
  },
  "offerings.error.gone": { mn: "Энэ үйлчилгээ танд нээлттэй байхаа больжээ", en: "This service is no longer open to you" },
  "offerings.settings.title": { mn: "Үйлчилгээний хүртээл", en: "Service access" },
  "offerings.settings.subtitle": {
    mn: "Байгууллагын үйлчилгээ бүрийг хэнд нээхээ сонгоно уу",
    en: "Choose who each of the organisation's services is for",
  },
  "offerings.settings.base": { mn: "Суурь үйлчилгээ", en: "Base services" },
  "offerings.settings.apps": { mn: "Аппуудын үйлчилгээ", en: "Apps' services" },
  "offerings.settings.who": { mn: "хэнд", en: "who for" },
  "offerings.settings.none": {
    mn: "Суулгасан аппуудад үйлчилгээ алга. Апп Дэлгүүрээс үйлчилгээтэй апп суулгаарай.",
    en: "Your installed apps offer no services. Install one from the App Store.",
  },
  "offerings.settings.hint": {
    mn: "Ажилтан: зөвхөн танай ажилтан. Харилцагч: идэвхтэй харилцагчид. Нийтийн: платформын бүх хүн, байгууллага. Гадныхан хүсэлт илгээж ашиглана; хүсэлт «Ирсэн хүсэлт»-д ирнэ.",
    en: "Staff: your own people. Connections: active connections. Public: everyone on the platform. Outsiders use a service by sending a request, which arrives in «Received».",
  },
  "offerings.request.title": { mn: "Үйлчилгээний хүсэлт", en: "Service request" },
} as const;
