/**
 * setup — The first-run wizard: the screen a deployment is opened from, before
 * there is an operator or an organisation. Three steps — system check, the
 * console's first operator, its authenticator — then the console, where
 * everything else is set up (backend/internal/console/setup).
 */
export const setup = {
  "setup.view.title": { mn: "Анхны тохиргоо", en: "First-run setup" },
  "setup.view.subtitle": {
    mn: "Эхлээд удирдлагын консолын эзэн бүртгэлийг үүсгэнэ. e-ID, нэвтрэх арга, байгууллага, сайтыг нээх зэрэг бусад тохиргоог консолоос хийнэ.",
    en: "First the operator console's owner account. e-ID, sign-in methods, the organisation and opening the site are all done from the console.",
  },
  "setup.view.steps": { mn: "Тохиргооны алхмууд", en: "Setup steps" },
  "setup.view.step_of": { mn: "Алхам {n}/3", en: "Step {n} of 3" },
  "setup.view.step_check": { mn: "Системийн шалгалт", en: "System check" },
  "setup.view.step_account": { mn: "Консолын бүртгэл", en: "Console account" },
  "setup.view.step_totp": { mn: "Баталгаажуулагч", en: "Authenticator" },
  "setup.state.step_complete": { mn: "дууссан", en: "complete" },
  "setup.state.step_current": { mn: "одоогийн алхам", en: "current step" },
  "setup.state.step_upcoming": { mn: "дараагийн", en: "upcoming" },

  // 1 · Тохиргооны түлхүүр, системийн шалгалт
  "setup.token.lede": {
    mn: "Сервер асахдаа логтоо (WARN, «setup_token») нэг удаа хэвлэсэн тохиргооны түлхүүрийг оруулна уу. Тохиргоо дуусмагц түлхүүр хүчингүй болно.",
    en: "Enter the setup token the server printed once in its start-up log (WARN, “setup_token”). It stops working once setup is complete.",
  },
  "setup.field.token": { mn: "Тохиргооны түлхүүр", en: "Setup token" },
  "setup.message.token_required": { mn: "Тохиргооны түлхүүрээ оруулна уу.", en: "Enter the setup token." },
  "setup.message.token_wrong": {
    mn: "Түлхүүр буруу байна. Серверийн хамгийн сүүлд асахдаа хэвлэсэн түлхүүрийг оруулна уу.",
    en: "The token is not right. Enter the one the server printed when it last started.",
  },
  "setup.action.check": { mn: "Шалгах", en: "Check" },
  "setup.check.lede": {
    mn: "Суулгац ажиллахад шаардлагатай зүйлсийг шалгалаа. Улаан мөр байвал засаад дахин шалгана уу.",
    en: "What this deployment needs in order to run. Fix any red line and check again.",
  },
  "setup.check.database": { mn: "Өгөгдлийн сан", en: "Database" },
  "setup.check.schema": { mn: "Схемийн хувилбар", en: "Schema version" },
  "setup.check.redis": { mn: "Redis", en: "Redis" },
  "setup.check.encryption": { mn: "Шифрлэлтийн түлхүүр", en: "Encryption key" },
  "setup.check.origin": { mn: "Нийтийн хаяг", en: "Public address" },
  "setup.check.console": { mn: "Удирдлагын консол", en: "Operator console" },
  "setup.check.ok": { mn: "Хэвийн", en: "OK" },
  "setup.check.warning": { mn: "Анхаар", en: "Warning" },
  "setup.check.blocking": { mn: "Засах шаардлагатай", en: "Must be fixed" },
  "setup.check.blocked": {
    mn: "Улаан мөрийг засахгүйгээр үргэлжлүүлэх боломжгүй. Сервер дээрх тохиргоог засаад «Дахин шалгах»-г дарна уу.",
    en: "You cannot continue until the red lines are fixed. Fix the server's configuration and press “Check again”.",
  },
  "setup.action.recheck": { mn: "Дахин шалгах", en: "Check again" },

  // 2 · Консолын бүртгэл
  "setup.account.lede": {
    mn: "Консолын анхны супер админ. Дараагийн операторуудыг тэр консолоос урина.",
    en: "The console's first superadmin. Every other operator is invited from the console by them.",
  },
  "setup.field.name": { mn: "Нэр", en: "Name" },
  "setup.field.email": { mn: "И-мэйл", en: "E-mail" },
  "setup.field.password_again": { mn: "Нууц үгээ давтах", en: "Repeat the password" },
  "setup.message.password_rule": { mn: "Дор хаяж 12 тэмдэгт.", en: "At least 12 characters." },
  "setup.message.password_mismatch": { mn: "Хоёр нууц үг таарахгүй байна.", en: "The two passwords are not the same." },
  "setup.message.name_required": { mn: "Нэрээ оруулна уу.", en: "Enter your name." },
  "setup.message.email_invalid": { mn: "И-мэйл хаяг буруу байна.", en: "The e-mail address is not valid." },

  // 3 · Баталгаажуулагч
  "setup.totp.lede": {
    mn: "Консол бүх операторыг хоёр алхмаар нэвтрүүлдэг. Баталгаажуулагч апп-аараа (Google Authenticator, Aegis, 1Password) QR кодыг уншуулаад гарсан 6 оронтой кодыг оруулна уу.",
    en: "The console signs every operator in with a second factor. Scan the QR code with an authenticator app (Google Authenticator, Aegis, 1Password) and enter the 6-digit code it shows.",
  },
  "setup.totp.manual": { mn: "Уншуулж чадахгүй бол энэ түлхүүрийг гараар оруулна уу:", en: "Can't scan it? Enter this key by hand:" },
  "setup.field.code": { mn: "6 оронтой код", en: "6-digit code" },
  "setup.message.code_invalid": { mn: "6 оронтой кодыг оруулна уу.", en: "Enter the 6-digit code." },

  "setup.action.back": { mn: "Буцах", en: "Back" },
  "setup.action.next": { mn: "Дараах", en: "Next" },
  "setup.action.finish": { mn: "Бүртгэл үүсгэх", en: "Create the account" },
  "setup.action.console": { mn: "Консол руу орох", en: "Go to the console" },
  "setup.action.sign_in": { mn: "Нэвтрэх", en: "Sign in" },

  "setup.message.not_required": {
    mn: "Энэ суулгац аль хэдийн тохируулагдсан байна.",
    en: "This deployment has already been set up.",
  },
  "setup.message.done": {
    mn: "Консолын бүртгэл үүслээ. Консол руу нэвтэрч e-ID, нэвтрэх арга, хөгжүүлэгч байгууллагын админыг тохируулаад сайтаа нээнэ үү.",
    en: "The console account is ready. Sign in to the console to set up e-ID, the sign-in methods and the developer organisation's admin, then open the site.",
  },

  // The public site between the wizard and the console's launch.
  "setup.opening.title": { mn: "Тохиргоо хийгдэж байна", en: "Being set up" },
  "setup.opening.body": {
    mn: "Энэ сайтыг одоогоор тохируулж байна. Удахгүй нээгдэнэ — дараа дахин зочилно уу.",
    en: "This site is being set up and will open soon. Please come back later.",
  },
  "setup.opening.admin_hint": {
    mn: "Сайтын админ бол Админ консол руугаа орж тохиргоогоо хийнэ үү:",
    en: "If you run this site, sign in to the admin console to finish setting it up:",
  },
} as const;
