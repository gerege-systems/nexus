/**
 * pay — the public payment pages (app/pay): a «pay with the app» link
 * (/pay/<token>) and a terminal's sticker (/pay/t/<code>), as a computer or a
 * phone without the app sees them. Registered from app/pay/layout.tsx.
 */
export const pay = {
  "pay.view.eyebrow": { mn: "Төлбөр", en: "Payment" },
  "pay.view.terminal_eyebrow": { mn: "Төлбөрийн цэг", en: "Payment point" },
  "pay.state.loading": { mn: "Ачаалж байна…", en: "Loading…" },
  "pay.state.not_found": { mn: "Холбоос олдсонгүй", en: "Link not found" },
  "pay.state.not_found_hint": {
    mn: "Энэ төлбөрийн холбоос хүчингүй эсвэл байхгүй байна. Худалдагчаас шинэ холбоос авна уу.",
    en: "This payment link is not valid or no longer exists. Ask the merchant for a new one.",
  },
  "pay.state.error": { mn: "Төлбөрийн мэдээллийг уншиж чадсангүй.", en: "Could not read the payment." },
  "pay.action.retry": { mn: "Дахин оролдох", en: "Try again" },
  "pay.state.open": { mn: "Төлөхөд бэлэн", en: "Ready to pay" },
  "pay.state.confirming": { mn: "Утсаараа баталгаажуулна уу", en: "Confirm on your phone" },
  "pay.state.confirming_hint": {
    mn: "Төлбөрийг утсан дээрх аппаар баталгаажуулж байна.",
    en: "The payment is being confirmed in the app on a phone.",
  },
  "pay.state.paid": { mn: "Төлөгдлөө", en: "Paid" },
  "pay.state.ended": { mn: "Төлбөрийн хугацаа дууссан", en: "This payment has ended" },
  "pay.state.failed": { mn: "Төлбөр амжилтгүй боллоо", en: "The payment did not go through" },
  "pay.state.waiting": { mn: "Төлбөр хүлээгдэж байна", en: "Waiting for a payment" },
  "pay.state.waiting_hint": {
    mn: "Энэ цэгт одоогоор төлөх зүйл алга. Худалдан авалтаа сонгоход энд гарна.",
    en: "Nothing to pay here yet. It appears here once a purchase is chosen.",
  },
  "pay.badge.test": { mn: "Туршилтын төлбөр", en: "Test payment" },
  "pay.view.scan": { mn: "Утасныхаа камераар уншуулна уу", en: "Scan with your phone's camera" },
  "pay.view.scan_hint": {
    mn: "{brand} суусан утсанд төлбөр шууд нээгдэнэ.",
    en: "On a phone with {brand}, the payment opens straight away.",
  },
  "pay.action.open_app": { mn: "{brand}-аар нээх", en: "Open in {brand}" },
  "pay.action.get_app": { mn: "App Store-оос татах", en: "Get it on the App Store" },
  "pay.view.phone_hint": {
    mn: "Апп суусан бол төлбөр тэнд нээгдэнэ. Суугаагүй бол эхлээд татаж аваарай.",
    en: "With the app installed the payment opens there. Otherwise, get the app first.",
  },
  "pay.field.amount": { mn: "Дүн", en: "Amount" },
  "pay.field.merchant": { mn: "Худалдагч", en: "Merchant" },
  "pay.field.expires": { mn: "Хүчинтэй хугацаа", en: "Valid until" },
} as const;
