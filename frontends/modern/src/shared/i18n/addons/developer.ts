/**
 * developer.gerege.mn — the words the console's goals share with the kit the
 * OAuth2 client screens still use (dev-kit). The console's own are dev_console.ts and dev_reference.ts; those screens
 * keep their own `sso_clients.*` words.
 */
export const developer = {
  "developer.ca.status.PENDING": { mn: "Хянаж байна", en: "In review" },
  "developer.ca.status.APPROVED": { mn: "Батлагдсан", en: "Approved" },
  "developer.ca.status.REJECTED": { mn: "Татгалзсан", en: "Rejected" },
  "developer.kit.understood": { mn: "Ойлголоо", en: "Got it" },
  "developer.kit.copied": { mn: "Хууллаа", en: "Copied" },
  "developer.docs.open_guides": { mn: "Гарын авлага нээх", en: "Open the guides" },
  "developer.ca.org_name": { mn: "Байгууллагын нэр", en: "Organisation name" },
  "developer.ca.org_register": { mn: "Регистрийн дугаар", en: "Registration number" },
  "developer.ca.contact_name": { mn: "Холбоо барих хүн", en: "Contact person" },
  "developer.ca.contact_email": { mn: "И-мэйл", en: "E-mail" },
  "developer.ca.contact_phone": { mn: "Утас (сонголт)", en: "Phone (optional)" },
  "developer.ca.website": { mn: "Вэб сайт (сонголт)", en: "Website (optional)" },
  "developer.ca.purpose": { mn: "Зорилго", en: "Purpose" },
  "developer.ca.purpose_auth": { mn: "Баталгаажуулалт (AUTH)", en: "Authentication (AUTH)" },
  "developer.ca.purpose_sign": { mn: "Гарын үсэг (SIGN)", en: "Signing (SIGN)" },
  "developer.ca.purpose_both": { mn: "Хоёулаа (AUTH, SIGN)", en: "Both (AUTH, SIGN)" },
  "developer.ca.callback_hosts": {
    mn: "App2App буцах host-ууд (сонголт, таслалаар)",
    en: "App2App callback hosts (optional, comma-separated)",
  },
  "developer.ca.cert_subject": { mn: "mTLS клиент сертификатын subject (сонголт)", en: "mTLS client certificate subject (optional)" },
  "developer.ca.note": { mn: "Тайлбар (сонголт)", en: "Note (optional)" },
  "developer.ca.submit": { mn: "Өргөдөл илгээх", en: "Submit application" },
  "developer.ca.mine": { mn: "Миний өргөдлүүд", en: "My applications" },
  "developer.ca.empty": { mn: "Өргөдөл өгөөгүй байна.", en: "No applications yet." },
  "developer.docs.empty": { mn: "Одоогоор бүртгэгдсэн зүйл алга.", en: "Nothing is registered yet." },
} as const;
