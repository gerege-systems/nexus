/**
 * auth — Signing in through Gerege ID, plus the administrator's password
 * fallback.
 */
export const auth = {
  // Дахин нэвтрэх sheet — аюултай үйлдэл хуучин session-д 403
  // fresh_sign_in_required авбал (src/features/auth/fresh-sign-in-sheet.tsx).
  "auth.fresh.title": { mn: "Дахин нэвтэрнэ үү", en: "Sign in again" },
  "auth.fresh.lede": {
    mn: "Энэ үйлдэл аюулгүй байдлын үүднээс саяхны нэвтрэлт шаардана. Нэвтэрмэгц үйлдэл тань үргэлжилнэ.",
    en: "For your security this needs a recent sign-in. Once you have signed in, your action carries on.",
  },
  "auth.fresh.passkey": { mn: "Passkey-ээр нэвтрэх", en: "Sign in with a passkey" },
  "auth.fresh.eid": { mn: "эсвэл e-ID аппаараа QR кодыг уншуулна уу", en: "or scan the QR code with your e-ID app" },
  "auth.fresh.failed": { mn: "Нэвтэрч чадсангүй. Дахин оролдоно уу.", en: "That sign-in did not work. Try again." },
  "auth.fresh.required": {
    mn: "Энэ үйлдэлд дахин нэвтрэх шаардлагатай.",
    en: "This needs you to sign in again.",
  },
  "auth.view.set_password_code": { mn: "Нууц үгээ тохируулах", en: "Choose your password" },
  "auth.hint.set_password_code": {
    mn: "Урилга эсвэл нууц үг сэргээх хүсэлтийн дагуу и-мэйлээр ирсэн 6 оронтой кодоо оруулаад шинэ нууц үгээ сонгоно уу.",
    en: "Enter the 6-digit code mailed to you for your invitation or reset, then choose your new password.",
  },
  "auth.field.mailed_code": { mn: "И-мэйлээр ирсэн код", en: "Code from the e-mail" },
  "auth.message.code_wrong": { mn: "Код буруу байна. Дахин оролдоно уу.", en: "That code is not right. Try again." },
  "auth.message.code_dead": {
    mn: "Код буруу эсвэл хүчингүй болсон байна. Шалгаад дахин оролдоно уу, эсвэл админаас шинэ код хүснэ үү.",
    en: "That code is not right or is no longer valid. Check it and try again, or ask your administrator for a new one.",
  },
  "auth.action.have_code": { mn: "Урилга эсвэл сэргээх код ирсэн үү?", en: "Got an invitation or reset code?" },
  "auth.field.new_password": { mn: "Шинэ нууц үг", en: "New password" },
  "auth.field.repeat_password": { mn: "Дахин бичих", en: "Repeat it" },
  "auth.action.save_password": { mn: "Хадгалах", en: "Save" },
  "auth.hint.password_length": {
    mn: "Дор хаяж 10 тэмдэгт. Урт нь нарийн төвөгтэйгээс илүү чухал.",
    en: "At least 10 characters. Length matters more than punctuation.",
  },
  "auth.message.password_mismatch": { mn: "Хоёр нууц үг тохирохгүй байна.", en: "The two passwords are not the same." },
  "auth.message.password_failed": { mn: "Хадгалж чадсангүй.", en: "That could not be saved." },
  "auth.message.password_saved": {
    mn: "Хадгаллаа. Нэвтрэх дэлгэц рүү шилжиж байна…",
    en: "Saved. Taking you to the sign-in screen…",
  },
  "auth.message.link_dead": {
    mn: "Энэ холбоос хэрэглэгдсэн эсвэл хугацаа нь дууссан байна. Шинийг хүсэлт гаргана уу.",
    en: "That link has already been used or has expired. Ask for a new one.",
  },
  "auth.message.impersonation_starting": {
    mn: "Байгууллага руу орж байна…",
    en: "Stepping into the organisation…",
  },
  "auth.view.eyebrow": { mn: "ҮНДЭСНИЙ ЦАХИМ ТАНИЛТ", en: "NATIONAL DIGITAL IDENTITY" },
  // The headline highlights its middle phrase, so it is stored in parts
  // rather than as markup inside a translation.
  "auth.view.title_lead": { mn: "Баталгаатай identity.", en: "Verified identity." },
  "auth.view.title_highlight": { mn: "Нэг удаагийн", en: "Sign in" },
  "auth.view.title_tail": { mn: "нэвтрэлт.", en: "once." },
  "auth.view.lede": {
    mn: "{eid} апп дээр хүсэлтийг зөвшөөрөхөд {brand} болон холбогдсон SSO аппууд таны баталгаажсан session-ийг ашиглана.",
    en: "Approve the request in the {eid} app and {brand} — along with every connected SSO app — uses that verified session.",
  },
  "auth.view.point_push": { mn: "Регистрийн дугаараар push хүсэлт", en: "Push request by registration number" },
  "auth.view.point_qr": { mn: "QR болон mobile App2App", en: "QR and mobile App2App" },
  "auth.view.point_rbac": { mn: "Tenant RBAC ба audit хамгаалалт", en: "Tenant RBAC and audit protection" },

  // Нэгдсэн нэвтрэлтийн карт. Толгой мөр нь "хэн асууж байна"-г хэлнэ:
  // authorization хүсэлтээс ирсэн бол тухайн аппын нэр, эс бөгөөс платформ өөрөө.
  "auth.view.platform_name": { mn: "{brand}", en: "{brand}" },
  "auth.signin.asker_note": {
    mn: "{brand} — нэгдсэн нэвтрэлтээр нэвтрэх гэж байна",
    en: "{brand} — signing you in through the unified login",
  },
  "auth.signin.title": { mn: "Нэвтрэх", en: "Sign in" },
  "auth.signin.lede": { mn: "{eid} App-аар нэвтрэх", en: "Sign in with the {eid} app" },
  "auth.signin.lede_password": {
    mn: "Нэвтрэх нэр эсвэл и-мэйл, нууц үгээрээ нэвтэрнэ үү.",
    en: "Sign in with your username or e-mail and password.",
  },
  "auth.signin.eid": { mn: "e-ID-ээр нэвтрэх", en: "Sign in with e-ID" },
  "auth.signin.or": { mn: "эсвэл", en: "or" },
  "auth.signin.google": { mn: "Google-ээр нэвтрэх", en: "Sign in with Google" },
  "auth.signin.apple": { mn: "Apple-ээр нэвтрэх", en: "Sign in with Apple" },
  "auth.signin.facebook": { mn: "Facebook-ээр нэвтрэх", en: "Sign in with Facebook" },
  "auth.signin.x": { mn: "X-ээр нэвтрэх", en: "Sign in with X" },
  "auth.signin.github": { mn: "GitHub-ээр нэвтрэх", en: "Sign in with GitHub" },
  "auth.signin.google_soon": { mn: "Google нэвтрэлт удахгүй", en: "Google sign-in is coming soon" },
  "auth.signin.help": { mn: "Тусламж хэрэгтэй юу?", en: "Need help?" },

  "auth.eid.title": { mn: "{eid}", en: "{eid}" },
  "auth.eid.subtitle": { mn: "Үндэсний цахим үнэмлэхээр баталгаажна", en: "Verified by the national digital ID" },
  "auth.eid.tab_id": { mn: "Регистрийн дугаар", en: "Registration number" },
  "auth.eid.tab_qr": { mn: "QR код", en: "QR code" },
  "auth.eid.reg_number": { mn: "Регистрийн дугаар", en: "Registration number" },
  "auth.eid.reg_number_placeholder": { mn: "АА00112233", en: "AA00112233" },
  "auth.eid.in_app_hint": {
    mn: "Энэ хуудас апп доторх browser-т нээгдсэн байна. Нэвтрэлт саадгүй болохын тулд Chrome эсвэл Safari-д нээнэ үү.",
    en: "This page is open inside another app. For a smooth sign-in, open it in Chrome or Safari.",
  },
  "auth.eid.send_request": { mn: "e-ID апп руу хүсэлт илгээх", en: "Send a request to the e-ID app" },
  "auth.eid.verification_code": { mn: "Баталгаажуулах код", en: "Verification code" },
  "auth.eid.confirm_hint": { mn: "Апп дээрх кодтой тулгаад зөвшөөрнө үү", en: "Match the code shown in the app, then approve" },
  "auth.eid.footer": {
    mn: "Нууц үг дамжуулахгүй · Баталгаажуулалт e-ID апп дотор хийгдэнэ",
    en: "No password is sent · Approval happens inside the e-ID app",
  },

  "auth.action.retry": { mn: "Дахин оролдох", en: "Try again" },
  "auth.action.cancel": { mn: "Цуцлах", en: "Cancel" },
  "auth.action.admin_disclosure": { mn: "Системийн админ нэвтрэлт", en: "System administrator sign-in" },
  "auth.action.admin_sign_in": { mn: "Админаар нэвтрэх", en: "Sign in as administrator" },
  "auth.field.email": { mn: "И-мэйл", en: "Email" },
  // Нэвтрэх картын хоёр таб: e-ID ба нэвтрэх нэр/нууц үг (консолын тохиргоо).
  "auth.tab.eid": { mn: "e-ID", en: "e-ID" },
  "auth.tab.username": { mn: "Нэвтрэх нэр", en: "Username" },
  "auth.field.login": { mn: "Нэвтрэх нэр эсвэл и-мэйл", en: "Username or email" },
  "auth.action.sign_in_password": { mn: "Нэвтрэх", en: "Sign in" },
  "auth.field.password": { mn: "Нууц үг", en: "Password" },
  "auth.action.app_to_app": { mn: "e-ID апп-аар шууд нэвтрэх", en: "Open the e-ID app" },
  "auth.action.staff_sign_in": { mn: "Ээлжийн ажилтнаар нэвтрэх", en: "Sign in as shift staff" },

  "auth.message.starting": { mn: "Хүсэлт үүсгэж байна…", en: "Creating the request…" },
  "auth.message.scan_qr": { mn: "{eid} апп-аар QR кодыг уншуулна уу.", en: "Scan the QR code with the {eid} app." },
  "auth.message.sent_push": { mn: "Таны {eid} апп руу хүсэлт илгээлээ.", en: "A request has been sent to your {eid} app." },
  "auth.message.expires_in": { mn: "Хүсэлтийн хугацаа: {time}", en: "Request expires in {time}" },
  "auth.message.expired": { mn: "Хүсэлтийн хугацаа дууслаа.", en: "The request has expired." },
  "auth.message.refused": { mn: "Та нэвтрэх хүсэлтийг татгалзлаа.", en: "You declined the sign-in request." },
  "auth.message.success": { mn: "Амжилттай. Систем рүү шилжиж байна…", en: "Signed in. Taking you to the platform…" },
  "auth.message.error_link": {
    mn: "e-ID баталгаажуулалтыг {brand} хэрэглэгчтэй холбож чадсангүй",
    en: "The e-ID verification could not be linked to a {brand} user",
  },
  "auth.message.error_service": {
    mn: "{eid} үйлчилгээтэй холбогдож чадсангүй",
    en: "Could not reach the {eid} service",
  },
  // The page the e-ID app returns the browser to.
  "auth.callback.verifying": { mn: "Нэвтрэлтийг баталгаажуулж байна", en: "Confirming your sign-in" },
  "auth.callback.checking": { mn: "{eid} апп-аас ирсэн хүсэлтийг шалгаж байна…", en: "Checking the request from the {eid} app…" },
  "auth.callback.missing": { mn: "Нэвтрэх хүсэлт олдсонгүй.", en: "No sign-in request was found." },
  "auth.callback.foreign": {
    mn: "Энэ хүсэлтийг өөр хөтчөөс эхлүүлсэн байна. Эхлүүлсэн цонх руугаа буцна уу, эсвэл шинээр нэвтэрнэ үү.",
    en: "This request was started in another browser. Go back to the window you started in, or sign in again.",
  },
  "auth.callback.again": { mn: "Дахин нэвтрэх", en: "Sign in again" },
  "auth.message.error_password": { mn: "Нэвтрэх боломжгүй байна", en: "Could not sign in" },
  // Нууц үгийн дараах хоёр дахь алхам — backend/internal/workspace/auth/secondfactor.go.
  "auth.view.second_factor": { mn: "Баталгаажуулах код", en: "Verification code" },
  "auth.hint.second_factor": {
    mn: "Authenticator апп дээрх 6 оронтой кодыг, эсвэл нөөц кодоо оруулна уу.",
    en: "Enter the 6-digit code from your authenticator app, or one of your recovery codes.",
  },
  "auth.field.code": { mn: "Код", en: "Code" },
  "auth.action.verify": { mn: "Баталгаажуулах", en: "Verify" },
  "auth.action.back": { mn: "Буцах", en: "Back" },
  "auth.signin.passkey": { mn: "Passkey-ээр нэвтрэх", en: "Sign in with a passkey" },
  "auth.message.passkey_failed": {
    mn: "Passkey-ээр нэвтэрч чадсангүй. Энэ төхөөрөмж дээр passkey бүртгэсэн эсэхээ шалгана уу.",
    en: "Could not sign in with a passkey. Check that one is registered for this account on this device.",
  },
  "auth.message.code_invalid": { mn: "Код буруу байна.", en: "That code is not right." },
  "auth.message.challenge_expired": {
    mn: "Хугацаа дууссан. Нууц үгээ дахин оруулна уу.",
    en: "That took too long. Enter your password again.",
  },
  // 403 sign_in_method_disabled — консол энэ нэвтрэх аргыг унтраасан
  // (backend/internal/workspace/auth/signin_methods.go).
  "auth.message.sign_in_method_disabled": {
    mn: "Энэ суулгац дээр энэ аргаар нэвтрэхийг хаасан байна. Өөр аргаар нэвтэрнэ үү.",
    en: "This way of signing in is switched off here. Use another way to sign in.",
  },

  // Энэ суулгац өөрөө биш, өөр SSO провайдер таньдаг үе. {provider} нь тухайн
  // провайдерийн нэр — орчуулгын мөрөнд үлдээж, дэлгэц дээр орлуулна.
  "auth.sso.checking": { mn: "Нэвтрэх аргыг тодруулж байна…", en: "Working out how to sign you in…" },
  "auth.sso.redirecting": { mn: "{provider} рүү шилжиж байна…", en: "Taking you to {provider}…" },
  "auth.sso.lede": {
    mn: "Энэ суулгац хэн болохыг тань {provider} дээр баталгаажуулна. Тэнд нэвтэрсэн бол дахин асуухгүй.",
    en: "This deployment confirms who you are at {provider}. If you are already signed in there, you will not be asked again.",
  },
  "auth.sso.card_title": { mn: "{provider}-ээр нэвтэрнэ", en: "Sign in through {provider}" },
  "auth.sso.card_body": {
    mn: "Нууц үг энд оруулахгүй. {provider} таныг баталгаажуулаад буцаана.",
    en: "No password is entered here. {provider} confirms you and sends you back.",
  },
  "auth.sso.sign_in": { mn: "{provider}-ээр үргэлжлүүлэх", en: "Continue with {provider}" },
  "auth.sso.error_generic": {
    mn: "Нэвтрэлт дуусгаж чадсангүй. Дахин оролдоно уу.",
    en: "The sign-in could not be completed. Please try again.",
  },
  "auth.sso.error_stale": {
    mn: "Нэвтрэх хүсэлтийн хугацаа дууссан байна. Дахин эхлүүлнэ үү.",
    en: "That sign-in attempt has expired. Please start again.",
  },
  "auth.sso.error_unreachable": {
    mn: "Нэвтрэлтийн провайдертай холбогдож чадсангүй.",
    en: "The sign-in provider could not be reached.",
  },
  "auth.sso.error_denied": { mn: "Нэвтрэх хүсэлт зөвшөөрөгдсөнгүй.", en: "The sign-in request was not approved." },
  "auth.sso.error_email_unverified": {
    mn: "Google таны и-мэйл хаягийг баталгаажуулаагүй байна.",
    en: "Google has not verified that email address.",
  },
  "auth.sso.error_domain_not_allowed": {
    mn: "Энэ и-мэйлийн домэйнд нэвтрэх эрх нээгээгүй байна.",
    en: "Sign-in is not open to that email domain.",
  },
  // Анх удаа нэвтэрч буй хүн: бүртгэл нь байхгүй нь **зөв**, тэр яг одоо
  // үүсэх гэж байсан. Тиймээс "админдаа хандана уу" гэж хэлэх нь худал —
  // баталгаажуулалтын дэлгэц рүү хүрч чадаагүй нь л асуудал.
  "auth.sso.error_binding": {
    mn: "Баталгаажуулалтыг эхлүүлж чадсангүй. Түр хүлээгээд дахин оролдоно уу.",
    en: "The verification step could not be started. Please try again in a moment.",
  },
  // Хувийн профайл.
  "profile.loading": { mn: "Ачаалж байна…", en: "Loading…" },
  "profile.link_eid": { mn: "e-ID-ээ холбох", en: "Link your e-ID" },
  "profile.link_eid_note": {
    mn: "e-ID холбосноор Гэрэгэ дугаар тань энэ дансанд бүртгэгдэнэ. Байгууллагууд таны хүсэлтийн хариуг тэр дугаараар тань олж мэдэгддэг тул үүнгүйгээр хариу ирэхгүй.",
    en: "Linking your e-ID records your Gerege number on this account. Organisations answer a request by that number, so without it their answer has nowhere to arrive.",
  },
  // Гишүүнчлэлгүй хүнд энэ жагсаалт хоосон байх нь ердийн байдал — 00085-аас
  // хойш тэр хүн гэртээ ажилладаг.
  "profile.message.no_organisations": {
    mn: "Та ямар нэг байгууллагад харьяалагдаагүй байна.",
    en: "You do not belong to any organisation.",
  },

  // /me хянах самбарын «Сүүлийн үйлдлүүд» хүснэгт.
  "me.field.action": { mn: "Үйлдэл", en: "Action" },
  "me.field.target": { mn: "Зорилт", en: "Target" },
  "me.field.when": { mn: "Хэзээ", en: "When" },

  // Байгууллагад орох хүсэлт — «Харьяалагдах байгууллага» хэсгийн товч, зөвхөн
  // гэрийн хэрэглэгчид. Устсан «Миний хүсэлтүүд» дэлгэцээс сэргээгдсэн.
  "me.view.requests_title": { mn: "Миний хүсэлтүүд", en: "My requests" },
  "me.view.ask_title": { mn: "Байгууллагад нэгдэх", en: "Join an organisation" },
  "me.view.ask_subtitle": {
    mn: "Байгууллагын нэрийг (хаяган дахь богино нэр) бичээд хүсэлт илгээнэ. Тэдний админ хариулна.",
    en: "Give the organisation's short name — the one in its address — and ask. Their administrator answers.",
  },
  "me.message.joined": {
    mn: "{name}-д нэгдлээ.",
    en: "You are now a member of {name}.",
  },
  "me.action.open_workspace": { mn: "Тийш нь орох", en: "Go there" },
  // A person's sandbox organisation (POST /me/sandbox): test mode with no legal
  // entity. The subtitle says what it is not, because that is what decides
  // whether somebody needs it — live payments need the real organisation.
  "me.view.sandbox_title": { mn: "Хувийн байгууллага", en: "Personal organisation" },
  "me.view.sandbox_subtitle": {
    mn: "Хуулийн этгээдгүйгээр апп, төлбөрийг зөвхөн test горимд туршина. Live болохын тулд жинхэнэ байгууллагаа бүртгүүлнэ.",
    en: "Try apps and payments in test mode only, with no legal entity. Going live needs your real organisation.",
  },
  "me.action.found_sandbox": { mn: "Хувийн байгууллага нээх", en: "Open a personal organisation" },
  "me.action.open_sandbox": { mn: "Нээх", en: "Open" },
  "me.error.sandbox_tenant": {
    mn: "Хувийн байгууллагад хуулийн нэр, регистр, ТТД оруулахгүй. Live болохын тулд жинхэнэ байгууллагаа бүртгүүлнэ үү.",
    en: "A sandbox organisation has no legal name, registration or tax number. Register your real organisation to go live.",
  },
  "me.field.slug_placeholder": { mn: "байгууллагын богино нэр", en: "organisation short name" },
  "me.field.message_placeholder": { mn: "Хэн болохоо танилцуулна уу (заавал биш)", en: "Say who you are (optional)" },
  "me.action.ask": { mn: "Хүсэлт илгээх", en: "Ask" },
  "me.view.lookup_hint": {
    mn: "Хэнд хандахаа мэдэхгүй бол үйлчилгээгээрээ хайна уу.",
    en: "If you do not know who to ask, look the service up.",
  },
  "me.field.lookup_placeholder": { mn: "үйлчилгээний нэр эсвэл код", en: "service name or code" },
  "me.action.lookup": { mn: "Хайх", en: "Look up" },
  "me.action.choose": { mn: "Сонгох", en: "Choose" },
  "me.message.no_providers": {
    mn: "Ийм үйлчилгээг нийтэлсэн байгууллага алга.",
    en: "No organisation has published that service.",
  },

  // Төлөөлөгч байгууллагаа өөрөө бүртгүүлэх — e-ID-ийн төлөөллийн жагсаалтаас.
  "me.view.leave_title": { mn: "Устгах", en: "Delete" },
  "me.action.delete_organisation": { mn: "Байгууллагаа устгах", en: "Delete organisation" },
  "me.action.restore_organisation": { mn: "Сэргээх", en: "Restore" },
  "me.action.delete_account": { mn: "Бүртгэлээ устгах", en: "Delete my account" },
  "me.message.deletion_on": { mn: "{date}-нд устна", en: "Deleted on {date}" },
  "me.message.delete_account_note": {
    mn: "Бүртгэл 30 хоногийн дараа устна; тэр хооронд дахин нэвтэрвэл цуцлагдана.",
    en: "Your account is deleted after 30 days; signing in again before then cancels it.",
  },
  "me.message.delete_account_confirm": {
    mn: "Бүх төхөөрөмжөөс гарна. 30 хоногийн дараа бүртгэл, хувийн гэр тань бүрмөсөн устна. Тэр хооронд дахин нэвтэрвэл устгал цуцлагдана.",
    en: "You are signed out everywhere. After 30 days your account and personal home are deleted for good. Signing in before then cancels it.",
  },
  "me.message.delete_organisation_confirm": {
    mn: "Байгууллага шууд түдгэлзэж, гишүүд нь гарна. 30 хоногийн дараа бүх өгөгдөлтэйгээ устна; тэр хүртэл эндээс сэргээж болно.",
    en: "The organisation is suspended at once and its members are signed out. After 30 days it is deleted with all its data; until then you can restore it here.",
  },
  "me.error.not_founder": {
    mn: "Зөвхөн байгууллагыг үүсгэсэн хүн үүнийг хийнэ.",
    en: "Only the person who founded this organisation can do that.",
  },
  "me.error.already_scheduled": {
    mn: "Энэ байгууллага устгалд аль хэдийн товлогдсон.",
    en: "This organisation is already scheduled for deletion.",
  },
  "me.error.sole_admin": {
    mn: "Та ганц админ нь байгаа байгууллага байна. Эхлээд түүнийг устгах эсвэл өөр админ томилно уу.",
    en: "You are the only admin of an organisation. Delete it or name another admin first.",
  },
  "me.view.found_title": { mn: "Байгууллага бүртгүүлэх", en: "Register an organisation" },
  "me.view.representations_title": { mn: "e-ID-тэй холбоотой байгууллага", en: "Organisations linked to your e-ID" },
  "me.view.found_subtitle": {
    mn: "e-ID-д таныг төлөөлөх эрхтэй гэж бүртгэсэн байгууллагууд. Сонгосон байгууллагаа нээж, анхны админ нь болно.",
    en: "The organisations e-ID lists you as able to represent. Open one and become its first administrator.",
  },
  "me.message.no_representations": {
    mn: "e-ID-д таныг ямар нэг байгууллагыг төлөөлөх эрхтэй гэж бүртгээгүй байна.",
    en: "e-ID does not list you as a representative of any organisation.",
  },
  "me.message.not_admin_right": {
    mn: "Зөвхөн админ эрхтэй, хүчинтэй төлөөлөгч бүртгүүлнэ",
    en: "Only a current representative with the administrator right can register it",
  },
  "me.field.found_slug": { mn: "Хаяг (богино нэр)", en: "Address (short name)" },
  "me.field.found_slug_hint": {
    mn: "Жижиг латин үсэг, тоо, зураас; 3–64 тэмдэгт.",
    en: "Lowercase letters, digits and dashes; 3–64 characters.",
  },
  "me.action.found": { mn: "Бүртгүүлэх", en: "Register" },
  "me.action.open_organisation": { mn: "Нээх", en: "Open" },
  "me.message.already_registered": {
    mn: "Платформд бүртгэлтэй — админаас нь урилга хүснэ үү",
    en: "Already registered — ask its administrator to add you",
  },
  "me.error.register_taken": {
    mn: "Энэ байгууллага платформд аль хэдийн бүртгэлтэй. Админаас нь урилга хүснэ үү.",
    en: "This organisation is already registered. Ask its administrator to add you.",
  },
  "me.error.slug_taken": {
    mn: "Энэ хаягийг өөр байгууллага ашиглаж байна. Өөр хаяг сонгоно уу.",
    en: "That address is taken. Choose another.",
  },
  "me.error.not_representative": {
    mn: "e-ID-д таныг энэ байгууллагын админ эрхтэй төлөөлөгч гэж бүртгээгүй байна.",
    en: "e-ID does not list you as an administrator of this organisation.",
  },
  "me.error.no_eid": { mn: "Байгууллага бүртгүүлэхийн тулд e-ID-ээр нэвтэрнэ үү.", en: "Sign in with e-ID to register an organisation." },
  "me.message.founded": { mn: "{name} бүртгэгдлээ. Та түүний админ.", en: "{name} is registered. You are its administrator." },

  "profile.stat.organisations": { mn: "Байгууллага", en: "Organisations" },
  "profile.stat.sessions": { mn: "Нээлттэй session", en: "Open sessions" },
  // Хуудсыг нэрлэх нэр — цэс болон толгой хэсгийн товч хоёулаа үүнийг хэлнэ.
  // "Таны таних тэмдгүүд" нь доторх нэг л хэсгийн гарчиг: тэрийг цэсэнд тавихад
  // хүн статистик, байгууллага, session-оо тэндээс олохоо мэдэхгүй өнгөрдөг.
  "profile.title": { mn: "Миний профайл", en: "My profile" },
  "profile.identities": { mn: "Таны таних тэмдгүүд", en: "Your identities" },
  "profile.identities_lede": {
    mn: "Эдгээрээр та энэ платформд нэвтэрдэг. Провайдер бүрийн юу хэлснийг доор нь харж болно.",
    en: "These are how you sign in here. What each provider said is below it.",
  },
  "profile.linked_provider": { mn: "Холбогдсон {provider}", en: "{provider}, connected" },
  "profile.verified": { mn: "Баталгаажсан", en: "Verified" },
  "profile.link_error.session_expired": {
    mn: "Нэвтрэлт дуусжээ. Дахин нэвтэрч байж холбоно уу.",
    en: "Your session ended. Sign in again, then connect.",
  },
  "profile.link_error.already_linked_elsewhere": {
    mn: "Тэр бүртгэл (Google, Apple г.м.) энд өөр хүнд холбогдсон байна. Тэндээс нь салгаж байж энд холбоно.",
    en: "That account (Google, Apple, …) belongs to another record here. Unlink it there first.",
  },
  "profile.link_error.google_not_configured": {
    mn: "Энэ платформ дээр Google-ээр нэвтрэх тохируулаагүй байна.",
    en: "Google sign-in is not configured on this deployment.",
  },
  "profile.link_error.sso_required": {
    mn: "Энэ платформ нь өөрийн SSO провайдераар нэвтэрдэг тул өөр бүртгэл холбох боломжгүй.",
    en: "This deployment signs in through its SSO provider, so no other account can be connected.",
  },
  "profile.link_error.provider_unreachable": {
    mn: "Провайдертай холбогдож чадсангүй. Дараа дахин оролдоно уу.",
    en: "Could not reach the provider. Try again shortly.",
  },
  "profile.link_error.email_unverified": {
    mn: "Google тэр хаягийг баталгаажуулаагүй байна.",
    en: "Google has not verified that address.",
  },
  "profile.link_error.domain_not_allowed": {
    mn: "Тэр хаягийн домэйныг энэ платформ зөвшөөрдөггүй.",
    en: "That address's domain is not allowed here.",
  },
  "profile.link_error.provider_not_configured": {
    mn: "Энэ платформ дээр тэр провайдераар нэвтрэх тохируулаагүй байна.",
    en: "That provider is not configured on this deployment.",
  },
  "profile.link_error.unknown": {
    mn: "Холбож чадсангүй ({code}).",
    en: "Could not connect ({code}).",
  },
  "profile.link_google": { mn: "Google хаягаа холбох", en: "Connect your Google account" },
  "profile.link_apple": { mn: "Apple бүртгэлээ холбох", en: "Connect your Apple account" },
  "profile.link_facebook": { mn: "Facebook бүртгэлээ холбох", en: "Connect your Facebook account" },
  "profile.link_x": { mn: "X бүртгэлээ холбох", en: "Connect your X account" },
  "profile.link_github": { mn: "GitHub бүртгэлээ холбох", en: "Connect your GitHub account" },
  "profile.link_google_note": {
    mn: "Та хэн болохоо аль хэдийн баталсан тул зөвхөн Google дээрээ зөвшөөрөл өгнө. Дараа нь Google-ээр шууд нэвтэрч болно.",
    en: "You have already proved who you are, so this only asks Google. Afterwards you can sign in with Google directly.",
  },
  "profile.unlink": { mn: "Салгах", en: "Unlink" },
  "profile.unlinking": { mn: "Салгаж байна…", en: "Unlinking…" },
  "profile.unlink_confirm": {
    mn: "{provider}-ийг салгах уу? Дараа нь түүгээр нэвтрэхэд эхнийх шигээ e-ID-ээр баталгаажуулна.",
    en: "Unlink {provider}? Signing in with it again will ask for e-ID, as the first time did.",
  },
  "profile.linked_at": { mn: "Холбогдсон", en: "Linked" },
  "profile.last_seen": { mn: "Сүүлд", en: "Last used" },
  "profile.show_claims": { mn: "{count} мэдээллийг харах", en: "Show {count} fields" },
  "profile.hide_claims": { mn: "Нуух", en: "Hide" },
  "profile.no_identities": { mn: "Холбогдсон таних тэмдэг алга.", en: "No identities are linked yet." },
  "profile.organisations": { mn: "Харьяалагдах байгууллага", en: "Your organisations" },

  // /me — консолын өөрийнх нь дэлгэц (/cp/profile) ямар логикоор бүтсэн,
  // тэр ижил логикоор тухайн хүний ажлын байран дээр: сүүлийн үйлдлүүд,
  // аюулгүй байдал (нууц үг, e-ID), дараа нь /profile-той хуваалцдаг
  // таних тэмдэг/байгууллагын хэсгүүд.
  "profile.dashboard.eid": { mn: "e-ID", en: "e-ID" },
  "profile.dashboard.eid_linked": { mn: "Холбоотой", en: "Linked" },
  "profile.dashboard.eid_not_linked": { mn: "Холбоогүй", en: "Not linked" },
  "profile.dashboard.actions_7d": { mn: "7 хоногийн үйлдэл", en: "Actions in 7 days" },
  "profile.dashboard.recent": { mn: "Сүүлийн үйлдлүүд", en: "Recent activity" },
  "profile.dashboard.no_activity": { mn: "Одоогоор үйлдэл алга.", en: "No activity yet." },
  // The person's own apps (person-surface apps the shell has a screen for —
  // src/shared/person-screens.ts). The way in to them, since a person has no store.
  "profile.dashboard.apps": { mn: "Миний аппууд", en: "My apps" },
  "profile.dashboard.apps_open": { mn: "{name} нээх", en: "Open {name}" },

  // Аюулгүй байдлын хэсэг: нууц үг солих, e-ID-ийн төлөв.
  "profile.security.title": { mn: "Аюулгүй байдал", en: "Security" },
  "profile.security.password_hint": {
    mn: "Дансныхаа нууц үгийг эндээс солино.",
    en: "Change your account's password here.",
  },
  "profile.security.change_password": { mn: "Нууц үг солих", en: "Change password" },
  "profile.security.eid_hint": {
    mn: "e-ID холбоотой бол дараагийн удаа түүгээрээ шууд нэвтэрч болно.",
    en: "With e-ID linked, you can sign in with it directly next time.",
  },

  // Нууц үг солих цонх.
  "profile.password.title": { mn: "Нууц үг солих", en: "Change password" },
  "profile.password.current": { mn: "Одоогийн нууц үг", en: "Current password" },
  "profile.password.set_title": { mn: "Нууц үг тохируулах", en: "Set a password" },
  "profile.password.set_saved": { mn: "Нууц үгээ тохирууллаа.", en: "Your password has been set." },
  "profile.password.label": { mn: "Нууц үг", en: "Password" },
  "profile.password.is_set": { mn: "Тохируулсан", en: "Set" },
  "profile.password.not_set": { mn: "Тохируулаагүй", en: "Not set" },
  // Анхны нууц үгийг зөвхөн сүүлийн 10 минутад e-ID-ээр нэвтэрсэн session
  // тохируулна — backend/internal/workspace/profile/password.go.
  "profile.password.fresh_sign_in_required": {
    mn: "Аюулгүй байдлын үүднээс анхны нууц үгээ тохируулахын өмнө e-ID-ээр дахин нэвтэрч, 10 минутын дотор тохируулна уу.",
    en: "For your security, sign in again with e-ID and set your first password within 10 minutes.",
  },

  // Профайлын «Хоёр шатлалт баталгаажуулалт» хэсэг — profile/twofactor.go.
  "profile.twofactor.title": { mn: "Хоёр шатлалт баталгаажуулалт", en: "Two-step verification" },
  "profile.twofactor.lede": {
    mn: "Нууц үгээр нэвтрэхэд authenticator аппын код нэмж асууна. e-ID-аар нэвтрэхэд нөлөөгүй.",
    en: "Asks for a code from an authenticator app when you sign in with your password. e-ID sign-in is unaffected.",
  },
  "profile.twofactor.on": { mn: "Асаалттай", en: "On" },
  "profile.twofactor.off": { mn: "Унтраалттай", en: "Off" },
  "profile.twofactor.remaining": { mn: "Үлдсэн нөөц код: {count}", en: "Recovery codes left: {count}" },
  "profile.twofactor.enable": { mn: "Асаах", en: "Turn on" },
  "profile.twofactor.disable": { mn: "Унтраах", en: "Turn off" },
  "profile.twofactor.scan": {
    mn: "Authenticator аппаараа (Google Authenticator, Microsoft Authenticator г.м.) QR кодыг уншуулаад, гарч ирсэн 6 оронтой кодыг оруулна уу.",
    en: "Scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, …) and enter the 6-digit code it shows.",
  },
  "profile.twofactor.manual": { mn: "Эсвэл гараар оруулах түлхүүр:", en: "Or enter this key by hand:" },
  "profile.twofactor.recovery_title": { mn: "Нөөц кодууд", en: "Recovery codes" },
  "profile.twofactor.recovery_note": {
    mn: "Утсаа алдвал эдгээрээр нэвтэрнэ. Код бүр нэг удаа. Одоо хадгалж аваарай — дахин харагдахгүй.",
    en: "Use these if you lose your phone. Each works once. Save them now — they will not be shown again.",
  },
  "profile.twofactor.disable_prompt": {
    mn: "Унтраахын тулд authenticator-ийн код эсвэл нөөц код оруулна уу.",
    en: "To turn it off, enter a code from your authenticator or a recovery code.",
  },
  "profile.twofactor.done": { mn: "Болсон", en: "Done" },
  "profile.twofactor.fresh_sign_in_required": {
    mn: "Аюулгүй байдлын үүднээс гарч дахин нэвтэрч, 10 минутын дотор асаана уу.",
    en: "For your security, sign out and back in, then turn it on within 10 minutes.",
  },

  // Профайлын «Passkey» хэсэг — backend/internal/workspace/auth/passkey.go.
  "profile.passkeys.title": { mn: "Passkey", en: "Passkeys" },
  "profile.passkeys.lede": {
    mn: "Утас, компьютерийнхаа хурууны хээ, царай эсвэл PIN-ээр нууц үггүйгээр нэвтэрнэ.",
    en: "Sign in with your phone's or computer's fingerprint, face or PIN — no password.",
  },
  "profile.passkeys.none": { mn: "Passkey бүртгээгүй байна.", en: "No passkeys yet." },
  "profile.passkeys.add": { mn: "Passkey нэмэх", en: "Add a passkey" },
  "profile.passkeys.name": { mn: "Нэр (жишээ: Миний утас)", en: "Name (e.g. My phone)" },
  "profile.passkeys.remove": { mn: "Устгах", en: "Remove" },
  "profile.passkeys.last_used": { mn: "Сүүлд: {date}", en: "Last used {date}" },
  "profile.passkeys.never_used": { mn: "Ашиглаагүй", en: "Not used yet" },
  "profile.passkeys.unsupported": {
    mn: "Энэ хөтөч passkey дэмждэггүй.",
    en: "This browser does not support passkeys.",
  },
  "profile.passkeys.failed": { mn: "Passkey нэмж чадсангүй.", en: "The passkey could not be added." },
  "profile.passkeys.fresh_sign_in_required": {
    mn: "Аюулгүй байдлын үүднээс гарч дахин нэвтэрч, 10 минутын дотор нэмнэ үү.",
    en: "For your security, sign out and back in, then add it within 10 minutes.",
  },

  // Профайлын «Нэвтрэх нэр ба нууц үг» хэсэг.
  "profile.credentials.title": { mn: "Нэвтрэх нэр ба нууц үг", en: "Username and password" },
  "profile.credentials.lede": {
    mn: "Нэвтрэх нэр, нууц үгээ тохируулбал суулгац зөвшөөрсөн үед e-ID-гүйгээр нэвтэрч болно.",
    en: "With a username and password set, you can sign in without e-ID where this deployment allows it.",
  },
  "profile.username.label": { mn: "Нэвтрэх нэр", en: "Username" },
  "profile.username.not_set": { mn: "Тохируулаагүй", en: "Not set" },
  "profile.username.hint": {
    mn: "3–32 тэмдэгт: a-z, 0-9, цэг, доогуур зураас, зураас.",
    en: "3–32 characters: a-z, 0-9, dot, underscore, hyphen.",
  },
  "profile.username.saved": { mn: "Нэвтрэх нэрээ хадгаллаа.", en: "Your username has been saved." },
  "profile.username.taken": { mn: "Энэ нэвтрэх нэрийг өөр хүн авсан байна.", en: "That username is taken." },
  "profile.username.invalid": {
    mn: "Нэвтрэх нэр 3–32 тэмдэгт бөгөөд зөвхөн a-z, 0-9, «.», «_», «-» агуулна.",
    en: "A username is 3–32 characters of a-z, 0-9, “.”, “_” or “-”.",
  },

  // Профайлын и-мэйл: шинэ хаяг руу илгээсэн кодоор солино
  // (components/profile/EmailRow.tsx, backend/internal/workspace/profile/email.go).
  "profile.email.label": { mn: "И-мэйл", en: "E-mail" },
  "profile.email.not_set": { mn: "И-мэйл тохируулаагүй", en: "No e-mail address yet" },
  "profile.email.verified": { mn: "Баталгаажсан", en: "Verified" },
  "profile.email.add": { mn: "Нэмэх", en: "Add" },
  "profile.email.change": { mn: "Солих", en: "Change" },
  "profile.email.pending": { mn: "{email} руу илгээсэн кодыг хүлээж байна.", en: "Waiting for the code sent to {email}." },
  "profile.email.enter_code": { mn: "Код оруулах", en: "Enter the code" },
  "profile.email.unavailable": {
    mn: "Энэ суулгац и-мэйл илгээх тохиргоогүй тул и-мэйлээ энд солих боломжгүй.",
    en: "This deployment cannot send e-mail, so the address cannot be changed here.",
  },
  "profile.email.eid_link": {
    mn: "e-ID-ээр дахин нэг нэвтэрсний дараа и-мэйлээ сольж болно.",
    en: "Sign in with e-ID once more, then you can change your address.",
  },
  "profile.email.title_add": { mn: "И-мэйл нэмэх", en: "Add an e-mail address" },
  "profile.email.title_change": { mn: "И-мэйл солих", en: "Change your e-mail address" },
  "profile.email.new_label": { mn: "Шинэ и-мэйл", en: "New e-mail address" },
  "profile.email.send_code": { mn: "Код илгээх", en: "Send code" },
  "profile.email.code_sent": {
    mn: "{email} руу 6 оронтой код илгээлээ. {minutes} минутын дотор оруулна уу.",
    en: "We sent a 6-digit code to {email}. Enter it within {minutes} minutes.",
  },
  "profile.email.code_label": { mn: "Код", en: "Code" },
  "profile.email.confirm": { mn: "Баталгаажуулах", en: "Confirm" },
  "profile.email.resend": { mn: "Дахин илгээх", en: "Send again" },
  "profile.email.resend_in": { mn: "{seconds} секундын дараа дахин илгээж болно.", en: "You can ask again in {seconds} seconds." },
  "profile.email.other_address": { mn: "Өөр хаяг", en: "Another address" },
  "profile.email.changed": {
    mn: "И-мэйл тань {email} боллоо. Бусад төхөөрөмж дээрх нэвтрэлт гарлаа.",
    en: "Your address is now {email}. You have been signed out on your other devices.",
  },
  "profile.email.invalid": {
    mn: "Энэ хаяг руу код илгээх боломжгүй. Энгийн и-мэйл хаяг оруулна уу.",
    en: "A code cannot be sent to that address. Enter a plain e-mail address.",
  },
  "profile.email.unchanged": { mn: "Энэ бол таны одоогийн хаяг.", en: "That is the address you already have." },
  "profile.email.taken": { mn: "Энэ хаяг өөр дансанд бүртгэлтэй байна.", en: "That address belongs to another account." },
  "profile.email.code_wrong": { mn: "Код буруу байна. {left} оролдлого үлдлээ.", en: "That code is not right. {left} tries left." },
  "profile.email.code_spent": {
    mn: "Энэ кодын хугацаа эсвэл оролдлого дууссан. Шинэ код авна уу.",
    en: "That code is no longer valid. Ask for a new one.",
  },
  "profile.email.rate_limited": {
    mn: "Түр хүлээгээд дахин оролдоно уу ({seconds} секунд).",
    en: "Wait a moment before asking again ({seconds} seconds).",
  },
  "profile.email.mail_failed": { mn: "Кодыг илгээж чадсангүй. Дахин оролдоно уу.", en: "The code could not be sent. Try again." },
  "profile.email.fresh_sign_in_required": {
    mn: "Аюулгүй байдлын үүднээс гарч дахин нэвтэрч, 10 минутын дотор и-мэйлээ солино уу.",
    en: "For your security, sign out and back in, then change your address within 10 minutes.",
  },
  "profile.email.workspace_required": { mn: "Эхлээд ажлын орчноо нээнэ үү.", en: "Open a workspace first." },

  // Профайлын «И-мэйлээр ирэх мэдэгдэл» (components/profile/NotificationMailSection.tsx).
  "profile.mail.title": { mn: "И-мэйлээр ирэх мэдэгдэл", en: "E-mail notifications" },
  "profile.mail.lede": {
    mn: "Баталгаажсан и-мэйл рүү ямар мэдэгдэл давхар ирэхийг сонгоно. Хонхонд бүгд ирсээр байна.",
    en: "Choose which notifications also come to your verified e-mail address. Every one still rings the bell.",
  },
  "profile.mail.none": { mn: "Мэдэгдэл хараахан ирээгүй.", en: "No notifications yet." },
  "profile.mail.bell_only": { mn: "Зөвхөн хонхоор", en: "Bell only" },
  "profile.mail.by_email": { mn: "{title} — и-мэйлээр", en: "{title} — by e-mail" },
  "profile.password.saved": { mn: "Нууц үгээ солилоо.", en: "Your password has been changed." },
  "profile.password.too_short": {
    mn: "Шинэ нууц үг дор хаяж {min} тэмдэгт байх ёстой.",
    en: "The new password must be at least {min} characters.",
  },

  // Иргэний e-ID CA дахь өөрийн бүртгэл (/profile/eid): гэрчилгээ, төхөөрөмж,
  // үйл ажиллагаа, хүүхэд, төлөөлөл. Нэр томьёо нь CA-ийн DTO-той нэг мөр.
  //
  // profile.eid.open, .title, .lede-ийг ашигладаг товч тайлбар хэсэг
  // («Миний e-ID») /profile болон /me хоёуланд байхгүй болсон: e-ID холбоотой
  // эсэх нь одоо зөвхөн Аюулгүй байдлын хэсгийн нэг мөр. .title, .lede нь
  // /account/eid/*-ийн гарчиг/дэд гарчиг учир хэвээрээ.
  "profile.eid.title": { mn: "Миний e-ID", en: "My e-ID" },
  "profile.eid.lede": {
    mn: "{eid_ca} ({eid_host}) дээрх таны гэрчилгээ, холбоотой төхөөрөмж, энэ платформ дээрх үйл ажиллагаа, хүүхдийн бүртгэл, байгууллагын төлөөлөл.",
    en: "Your certificates, linked devices, activity on this platform, children and organisation mandates at {eid_ca} ({eid_host}).",
  },
  "profile.eid.back": { mn: "Профайл руу буцах", en: "Back to profile" },
  "profile.eid.stat.certs_valid": { mn: "Хүчинтэй гэрчилгээ", en: "Valid certificates" },
  "profile.eid.stat.auth": { mn: "Нэвтрэлт", en: "Sign-ins" },
  "profile.eid.stat.sign": { mn: "Гарын үсэг", en: "Signatures" },
  "profile.eid.stat.devices": { mn: "Идэвхтэй төхөөрөмж", en: "Active devices" },
  "profile.eid.stat.orgs": { mn: "Төлөөлдөг байгууллага", en: "Organisations represented" },
  "profile.eid.tab.certificates": { mn: "Гэрчилгээ", en: "Certificates" },
  "profile.eid.tab.devices": { mn: "Төхөөрөмж", en: "Devices" },
  "profile.eid.tab.activity": { mn: "Үйл ажиллагаа", en: "Activity" },
  "profile.eid.tab.children": { mn: "Хүүхдүүд", en: "Children" },
  "profile.eid.tab.representations": { mn: "Төлөөлөл", en: "Mandates" },
  "profile.eid.empty": { mn: "Бичлэг алга.", en: "Nothing here yet." },
  "profile.eid.error.not_linked": {
    mn: "Энэ дансанд e-ID холбогдоогүй байна. Профайл дээрээ e-ID-ээ холбоно уу.",
    en: "No e-ID is linked to this account. Link one on your profile.",
  },
  "profile.eid.error.forbidden": {
    mn: "{eid_ca} энэ платформд PKI_READ эрх олгоогүй байна — CA-ийн администратор олгоно.",
    en: "{eid_ca} has not granted this platform PKI_READ — the CA administrator can.",
  },
  "profile.eid.error.not_found": {
    mn: "{eid_ca} дээр таны бүртгэл олдсонгүй.",
    en: "{eid_ca} has no record of you.",
  },
  "profile.eid.error.unreachable": {
    mn: "{eid_ca}-тай холбогдож чадсангүй. Дараа дахин оролдоно уу.",
    en: "{eid_ca} could not be reached. Try again later.",
  },
  "profile.eid.cert.type.AUTH": { mn: "Нэвтрэх", en: "Authentication" },
  "profile.eid.cert.type.SIGN": { mn: "Гарын үсэг", en: "Signing" },
  "profile.eid.cert.type.SEAL": { mn: "Тамга", en: "Seal" },
  "profile.eid.cert.status.VALID": { mn: "Хүчинтэй", en: "Valid" },
  "profile.eid.cert.status.REVOKED": { mn: "Хүчингүй болгосон", en: "Revoked" },
  "profile.eid.cert.status.EXPIRED": { mn: "Хугацаа дууссан", en: "Expired" },
  "profile.eid.cert.status.SUSPENDED": { mn: "Түдгэлзүүлсэн", en: "Suspended" },
  "profile.eid.cert.serial": { mn: "Сериал", en: "Serial" },
  "profile.eid.cert.level": { mn: "Түвшин", en: "Level" },
  "profile.eid.cert.valid": { mn: "Хүчинтэй хугацаа", en: "Valid" },
  "profile.eid.cert.issuer": { mn: "Гаргагч", en: "Issuer" },
  "profile.eid.rep.register": { mn: "Регистр", en: "Registration number" },
  "profile.eid.cert.device": { mn: "Төхөөрөмж", en: "Device" },
  "profile.eid.cert.download": { mn: "Гэрчилгээ татах (.cer)", en: "Download certificate (.cer)" },
  "profile.eid.device.active": { mn: "Идэвхтэй", en: "Active" },
  "profile.eid.device.inactive": { mn: "Идэвхгүй", en: "Inactive" },
  "profile.eid.device.enrolled": { mn: "Бүртгэсэн", en: "Enrolled" },
  "profile.eid.device.deactivated": { mn: "Идэвхгүй болсон", en: "Deactivated" },
  "profile.eid.device.app": { mn: "Апп", en: "App" },
  "profile.eid.activity.all": { mn: "Бүгд", en: "All" },
  "profile.eid.activity.flow.AUTHENTICATION": { mn: "Нэвтрэлт", en: "Sign-in" },
  "profile.eid.activity.flow.SIGNATURE": { mn: "Гарын үсэг", en: "Signature" },
  "profile.eid.activity.outcome.OK": { mn: "Амжилттай", en: "OK" },
  "profile.eid.activity.note": {
    mn: "Зөвхөн энэ платформын үүсгэсэн session-ууд — бусад системд хийсэн нэвтрэлт, гарын үсэг энд харагдахгүй.",
    en: "Only sessions this platform created — what you did in other systems is not shown here.",
  },
  "profile.eid.activity.more": { mn: "Цааш үзэх", en: "Show more" },
  "profile.eid.child.registered": { mn: "Бүртгэлтэй", en: "Registered" },
  "profile.eid.child.pending": { mn: "Утсан дээрээ бүртгүүлээгүй", en: "Not yet enrolled on a phone" },
  "profile.eid.child.birth": { mn: "Төрсөн", en: "Born" },
  "profile.eid.child.until": { mn: "Гэрчилгээ хүчинтэй", en: "Certificate valid until" },
  "profile.eid.rep.role": { mn: "Албан тушаал", en: "Role" },
  "profile.eid.rep.right.ADMIN": { mn: "Админ", en: "Admin" },
  "profile.eid.rep.right.MANAGER": { mn: "Менежер", en: "Manager" },
  "profile.eid.rep.source.REGISTRY": { mn: "Улсын бүртгэл", en: "State registry" },
  "profile.eid.rep.source.MANUAL": { mn: "Гараар", en: "Manual" },
  "profile.eid.rep.open_ended": { mn: "хугацаагүй", en: "open-ended" },

  // Гадны провайдераар анх ирсэн хүнийг e-ID-ээр баталгаажуулах урсгал.
  "auth.bind.title": { mn: "Бүртгэл үүсгэх", en: "Set up your account" },
  "auth.bind.subtitle": {
    mn: "{provider}-ээр таныг баталгаажууллаа. Үлдсэн нэг алхам.",
    en: "{provider} has confirmed you. One step remains.",
  },
  "auth.bind.from_provider": { mn: "{provider}-ээс ирсэн", en: "From {provider}" },
  "auth.bind.from_eid": { mn: "{eid}-гаас авах", en: "From {eid}" },
  "auth.bind.consent_body": {
    mn: "Эдгээр мэдээллийг {brand}-д хадгалж, таны профайл дээр харуулна. Хэн болохыг тань e-ID баталгаажуулна — энэ нь зөвхөн нэг удаа.",
    en: "This is stored in {brand} and shown on your profile. e-ID confirms who you are — once only.",
  },
  "auth.bind.agree": { mn: "Зөвшөөрч, үргэлжлүүлэх", en: "Agree and continue" },
  "auth.bind.verify_title": { mn: "e-ID-ээр баталгаажуулах", en: "Confirm with e-ID" },
  "auth.bind.verify_lede": {
    mn: "Регистрийн дугаараа оруулах эсвэл QR уншуулна уу. Дараагийн удаад шууд нэвтэрнэ.",
    en: "Enter your registration number or scan the QR. Next time you will go straight in.",
  },
  "auth.bind.expired": {
    mn: "Энэ хүсэлтийн хугацаа дууссан байна. Дахин нэвтэрнэ үү.",
    en: "That attempt has expired. Please sign in again.",
  },

  "auth.sso.error_no_account": {
    mn: "Таныг баталгаажууллаа, гэхдээ энэ систем дээр танд бүртгэл алга. Байгууллагынхаа админд хандана уу.",
    en: "You are verified, but this deployment has no account for you. Ask your administrator.",
  },
  // «Нэвтрэх (landing + 3D)»: the sign-in page's side and its footer.
  "auth.frame.eyebrow": { mn: "Нэгдсэн нэвтрэлт", en: "One sign-in" },
  "auth.frame.title_1": { mn: "Нэг удаа нэвтэр.", en: "Sign in once." },
  "auth.frame.title_2": { mn: "Бүх системд хүр.", en: "Reach every system." },
  "auth.frame.lede": {
    mn: "Байгууллагын бүх апп нэг найдвартай цөм дээр ажилладаг — тиймээс та нэг л данстай, нэг л удаа нэвтэрнэ.",
    en: "Every app your organisation uses runs on one trusted core — so you have one account and sign in once.",
  },
  "auth.frame.trust_eid": { mn: "e-ID Mongolia", en: "e-ID Mongolia" },
  "auth.frame.trust_eid_d": { mn: "Нууц үггүй", en: "No password" },
  "auth.frame.trust_account": { mn: "Нэг данс", en: "One account" },
  "auth.frame.trust_account_d": { mn: "Бүх аппад", en: "For every app" },
  "auth.frame.trust_audit": { mn: "Аудит", en: "Audit" },
  "auth.frame.trust_audit_d": { mn: "Нэвтрэлт бүр бүртгэлтэй", en: "Every sign-in recorded" },
  "auth.frame.encrypted": { mn: "Шифрлэгдсэн холболт", en: "Encrypted connection" },
  "auth.frame.help": { mn: "Тусламж", en: "Help" },
  "auth.frame.card_eyebrow": { mn: "{brand} · Нэгдсэн нэвтрэлт", en: "{brand} · One sign-in" },
  "auth.frame.passkey": { mn: "Passkey", en: "Passkey" },
  "auth.frame.subtitle": {
    mn: "Өөрийн бүх байгууллага, апп руу нэг данснаас.",
    en: "Every organisation and app of yours, from one account.",
  },
  "auth.frame.enter": { mn: "Оруулах", en: "Enter" },
  "auth.frame.new_t": { mn: "Шинэ хэрэглэгч үү?", en: "New here?" },
  "auth.frame.new_d": {
    mn: "e-ID-ээр нэвтэрч байгууллагадаа нэгдэх хүсэлт гаргана, эсвэл админаас урилга авна.",
    en: "Sign in with e-ID and ask to join your organisation, or get an invitation from its administrator.",
  },
  "auth.frame.enter_code": { mn: "Кодоо оруулах", en: "Enter it" },
  // The sign-in picture's labels (src/features/auth/sign-in-scene.tsx).
  "auth.scene.signing": { mn: "ТООН ГАРЫН ҮСЭГ", en: "DIGITAL SIGNATURE" },
  "auth.scene.signing_d": { mn: "БАРИМТ · БАТЛАХ ДАРААЛАЛ", en: "DOCUMENTS · APPROVALS" },
  "auth.scene.orgs": { mn: "БАЙГУУЛЛАГА", en: "ORGANISATIONS" },
  "auth.scene.orgs_d": { mn: "ОЛОН TENANT · ЭРХ", en: "MULTI-TENANT · ROLES" },
  "auth.scene.eid": { mn: "EID MONGOLIA", en: "EID MONGOLIA" },
  "auth.scene.eid_d": { mn: "НЭВТРЭЛТ · ГАРЫН ҮСЭГ", en: "SIGN-IN · SIGNATURE" },
  "auth.scene.store": { mn: "APP STORE", en: "APP STORE" },
  "auth.scene.store_d": { mn: "ГАРЫН ҮСЭГТЭЙ КАТАЛОГ", en: "SIGNED CATALOGUE" },
  "auth.scene.audit": { mn: "АУДИТ", en: "AUDIT" },
  "auth.scene.audit_d": { mn: "ҮЙЛДЭЛ БҮР БҮРТГЭЛТЭЙ", en: "EVERY ACTION LOGGED" },
  "auth.scene.mobile": { mn: "MINI APP · NATIVE", en: "MINI APP · NATIVE" },
  "auth.scene.mobile_d": { mn: "ГАР УТАСНААС", en: "FROM YOUR PHONE" },
} as const;
