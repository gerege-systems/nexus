/**
 * contact-verify — «Утас баталгаажуулах» and «Имэйл баталгаажуулах»: the person proving their
 * own phone number (SMS) and e-mail address (a mailed code), each a row of «Миний тохиргоо».
 */
export const contactVerify = {
  "profile.email.verify": { mn: "Баталгаажуулах", en: "Verify" },
  "profile.email.verify_title": { mn: "Имэйл баталгаажуулах", en: "Verify your e-mail address" },
  "profile.email.verified_done": { mn: "{email} баталгаажлаа.", en: "{email} is verified." },
  "profile.email.page_sub": {
    mn: "Нэвтрэх болон мэдэгдэл хүлээн авах хаягаа кодоор баталгаажуулна.",
    en: "Prove the address you sign in with and receive notices at, with a code.",
  },

  // Профайлын утас: SMS-ээр илгээсэн кодоор баталгаажуулна
  // (portals/me/profile/phone-row.tsx, backend/internal/workspace/profile/phone.go).
  "profile.phone.label": { mn: "Утас", en: "Phone" },
  "profile.phone.page_sub": {
    mn: "Утасны дугаараа SMS-ээр ирсэн кодоор баталгаажуулна. Баталгаажсан дугаар нэг л хүнийх байна.",
    en: "Prove your phone number with a code sent by SMS. A verified number belongs to one person only.",
  },
  "profile.phone.not_set": { mn: "Утас тохируулаагүй", en: "No phone number yet" },
  "profile.phone.unverified": { mn: "Баталгаажаагүй", en: "Not verified" },
  "profile.phone.verify": { mn: "Баталгаажуулах", en: "Verify" },
  "profile.phone.remove": { mn: "Устгах", en: "Remove" },
  "profile.phone.title": { mn: "Утас баталгаажуулах", en: "Verify your phone number" },
  "profile.phone.number_label": { mn: "Утасны дугаар", en: "Phone number" },
  "profile.phone.pending": { mn: "{phone} руу илгээсэн кодыг хүлээж байна.", en: "Waiting for the code sent to {phone}." },
  "profile.phone.code_sent": {
    mn: "{phone} руу 6 оронтой код SMS-ээр илгээлээ. {minutes} минутын дотор оруулна уу.",
    en: "We sent a 6-digit code to {phone} by SMS. Enter it within {minutes} minutes.",
  },
  "profile.phone.other_number": { mn: "Өөр дугаар", en: "Another number" },
  "profile.phone.done": { mn: "{phone} баталгаажлаа.", en: "{phone} is verified." },
  "profile.phone.invalid": {
    mn: "Монгол гар утасны дугаар 8 оронтой, 6, 7, 8 эсвэл 9-өөр эхэлнэ.",
    en: "A Mongolian mobile number has eight digits and starts with 6, 7, 8 or 9.",
  },
  "profile.phone.already": { mn: "Энэ дугаар тань аль хэдийн баталгаажсан.", en: "This number is already verified for you." },
  "profile.phone.unavailable": {
    mn: "Энэ суулгац SMS илгээх тохиргоогүй тул утсаа энд баталгаажуулах боломжгүй.",
    en: "This deployment cannot send SMS, so the number cannot be verified here.",
  },
  "profile.phone.sms_failed": { mn: "Код илгээж чадсангүй. Дахин оролдоно уу.", en: "The code could not be sent. Try again." },
};
