/**
 * home — the person's home after sign-in (/account/dashboard, src/features/home).
 *
 * The platform's own screen, so these are core words, compiled into
 * TranslationKey like auth's. They are not in auth.ts on purpose: everything
 * there is exported to the native clients' sign-in catalogues
 * (scripts/export-native-auth-i18n.mjs), and a dashboard heading is not a
 * sign-in string.
 */
export const home = {
  "home.received.title": { mn: "AI-аас ирсэн", en: "From AI" },
  "home.received.subtitle": {
    mn: "Claude, ChatGPT, Gemini-д «Nexus руу явуул» гэж хэлсэн зүйлс",
    en: "What you asked Claude, ChatGPT or Gemini to send to Nexus",
  },
  "home.received.empty": { mn: "Одоохондоо юу ч ирээгүй.", en: "Nothing has arrived yet." },
  "home.received.new": { mn: "Шинэ", en: "New" },
  "home.received.copy": { mn: "Хуулах", en: "Copy" },
  "home.received.delete": { mn: "Устгах", en: "Delete" },
  "home.received.back": { mn: "Бүгд", en: "All" },
  "home.received.connect": { mn: "AI туслахаа холбох", en: "Connect your AI assistant" },
  "home.received.guide": { mn: "Дэлгэрэнгүй заавар", en: "Full guide" },
  "home.received.connect_d": {
    mn: "Туслахдаа энэ хаягийг connector болгон нэмээд, Nexus-ээр нэг удаа нэвтэрнэ.",
    en: "Add this address to your assistant as a connector and sign in with Nexus once.",
  },
  "home.received.claude": {
    mn: "Settings → Connectors → Add custom connector, хаягаа тавиад Connect.",
    en: "Settings → Connectors → Add custom connector, paste the address, then Connect.",
  },
  "home.received.chatgpt": {
    mn: "Settings → Apps → Advanced settings-д Developer mode асаагаад Create app, хаягаа тавиад OAuth сонгоно.",
    en: "Settings → Apps → Advanced settings: turn on Developer mode, then Create app with the address and OAuth.",
  },
  "home.received.gemini": {
    mn: "Gemini CLI: gemini mcp add --transport http nexus <хаяг>, дараа нь /mcp auth nexus. (Gemini вэб апп өөрийн connector нэмэхийг дэмждэггүй.)",
    en: "Gemini CLI: gemini mcp add --transport http nexus <address>, then /mcp auth nexus. (The Gemini web app does not take custom connectors.)",
  },
  "home.received.then": {
    mn: "Дараа нь чатад «үүнийг Nexus руу явуул» гэхэд энд ирж, хонхонд мэдэгдэл гарна.",
    en: "Then say «send this to Nexus» in a chat: it arrives here and rings your bell.",
  },
  "home.view.greeting": { mn: "Сайн байна уу, {name}", en: "Hello, {name}" },
  "home.m.hello": { mn: "Сайн байна уу,", en: "Hello," },
  "home.m.sections": { mn: "Нүүрийн хэсгүүд", en: "Home sections" },
  "home.m.home": { mn: "Нүүр", en: "Home" },
  "home.m.security": { mn: "Аюулгүй байдал", en: "Security" },
  "home.m.eid_linked": { mn: "e-ID Mongolia холбогдсон", en: "e-ID Mongolia linked" },
  "home.m.eid_unlinked": { mn: "eID холбоогүй", en: "eID not linked" },
  "home.m.eid_unlinked_d": {
    mn: "Холбовол гарын үсэг зурж, байгууллагаа бүртгэнэ.",
    en: "Link it to sign documents and register your organisation.",
  },
  "home.m.eid_link": { mn: "Холбох", en: "Link" },
  "home.m.add_app": { mn: "Апп нэмэх", en: "Add an app" },
  "home.m.my_eid": { mn: "Миний eID", en: "My eID" },
  "home.m.settings": { mn: "Тохиргоо", en: "Settings" },
  "home.m.activity": { mn: "Үйл явдал", en: "Activity" },
  "home.m.figures": {
    mn: "{orgs} байгууллага · {apps} апп · 7 хоногт {actions} үйлдэл",
    en: "{orgs} organisations · {apps} apps · {actions} actions this week",
  },
  "home.m.notifications": { mn: "Мэдэгдэл", en: "Notifications" },
  "home.m.recent": { mn: "Сүүлийн үйлдэл", en: "Recent activity" },
  "home.m.see_all": { mn: "Бүгдийг харах", en: "See all" },
  "home.view.subtitle": {
    mn: "Таны аппууд, таних тэмдэг, сүүлийн үйлдлүүд — нэг дор.",
    en: "Your apps, identities and recent activity — in one place.",
  },

  "home.tab.label": { mn: "Хянах самбарын хэсгүүд", en: "Dashboard sections" },
  "home.tab.overview": { mn: "Тойм", en: "Overview" },
  "home.tab.apps": { mn: "Аппууд", en: "Apps" },
  "home.tab.activity": { mn: "Үйл явдал", en: "Activity" },
  "home.tab.profile": { mn: "Профайл", en: "Profile" },
  "home.tab.eid": { mn: "Миний eID", en: "My eID" },

  // The reference's «Live Update»: the page reads itself again every minute
  // while it is in front of the person, and when they come back to it.
  "home.live.label": { mn: "Шууд шинэчлэгдэнэ", en: "Live update" },
  "home.live.updated": { mn: "Сүүлд шинэчилсэн: {time}. Одоо шинэчлэх", en: "Last updated {time}. Refresh now" },

  "home.account.title": { mn: "Миний данс", en: "My account" },
  "home.account.member_since": { mn: "Бүртгүүлсэн: {day}", en: "Member since {day}" },
  "home.action.profile": { mn: "Профайл", en: "Profile" },
  "home.action.apps": { mn: "Аппууд", en: "Apps" },
  "home.action.security": { mn: "Аюулгүй байдал", en: "Security" },

  "home.stat.organisations_hint": { mn: "Таны харьяалагдах байгууллага", en: "Organisations you belong to" },
  "home.stat.identities_hint": { mn: "Таны нэвтэрдэг арга", en: "Ways you sign in" },
  "home.stat.sessions_hint": { mn: "Таны нэрээр нэвтэрсэн төхөөрөмж", en: "Devices signed in as you" },

  "home.apps.hint": { mn: "Аппаа сонгоод шууд нээнэ.", en: "Pick an app to open it." },
  "home.apps.none": { mn: "Танд одоогоор апп суугаагүй байна.", en: "No apps are installed for you yet." },
  "home.activity.week_hint": { mn: "Сүүлийн 7 хоногт таны хийсэн үйлдэл", en: "What you did over the last 7 days" },
  "home.see_all": { mn: "Бүгдийг харах", en: "See all" },

  "home.identity.title": { mn: "Таних тэмдэг ба аюулгүй байдал", en: "Identity and security" },
  "home.identity.verified": { mn: "eID-ээр баталгаажсан", en: "Verified with eID" },
  "home.identity.unverified": { mn: "eID холбоогүй", en: "eID not linked" },
  "home.identity.detail": { mn: "{provider} · сүүлд {day}", en: "{provider} · last used {day}" },
  "home.identity.link": { mn: "eID-ээ холбох", en: "Link eID" },
  // «Миний гэр (нэгтгэсэн)».
  "home.account.joined": { mn: "{day}-нд бүртгүүлсэн", en: "joined {day}" },
  "home.account.settings": { mn: "Бүх тохиргоо →", en: "All settings →" },
  "home.security.title": { mn: "Дансны хамгаалалт", en: "Account protection" },
  "home.security.weak": { mn: "сул", en: "weak" },
  "home.security.fair": { mn: "дунд", en: "fair" },
  "home.security.strong": { mn: "сайн", en: "strong" },
  "home.security.weak_hint": {
    mn: "Нэвтрэх ганц арга алдагдвал данс руугаа орж чадахгүй",
    en: "Lose your one way in and you lose the account",
  },
  "home.security.fair_hint": { mn: "Нэмэлт арга нэмбэл данс тань илүү найдвартай", en: "Another way in makes the account safer" },
  "home.stat.apps": { mn: "Апп", en: "Apps" },
  "home.cta.view": { mn: "Харах →", en: "View →" },
  "home.cta.add": { mn: "Нэмэх →", en: "Add →" },
  "home.cta.all": { mn: "Бүгд →", en: "All →" },
  "home.apps.title": { mn: "Миний аппууд", en: "My apps" },
  "home.apps.none_d": {
    mn: "Өөртөө зориулсан аппыг App Store-оос нэмнэ. Байгууллагын аппууд тухайн байгууллагад орж ирэхэд нээгдэнэ.",
    en: "Add apps for yourself from the App Store. An organisation's apps open in that organisation.",
  },
  "home.apps.none_full": {
    mn: "Энд зөвхөн таны өөрөө суулгасан аппууд харагдана. Байгууллагын аппууд тухайн байгууллагын ажлын талбарт байдаг.",
    en: "Only the apps you installed yourself are here. An organisation's apps are in its own workspace.",
  },
  "home.apps.add": { mn: "App Store-оос нэмэх", en: "Add from the App Store" },
  "home.activity.week_count": { mn: "7 хоногт {n}", en: "{n} this week" },
  "home.notifications.none_t": { mn: "Шинэ мэдэгдэл алга", en: "No new notifications" },
  "home.notifications.none_d": {
    mn: "Байгууллагын хүсэлт, баримтын гарын үсэг зэрэг танд хамаатай зүйл энд ирнэ.",
    en: "Requests from organisations, documents to sign and the like arrive here.",
  },
  "home.profile.identities_sub": { mn: "Эдгээрээр та энэ платформд нэвтэрдэг", en: "The ways you sign in to this platform" },
  "home.profile.methods_sub": {
    mn: "Суулгац зөвшөөрсөн үед eID-гүйгээр нэвтрэх нэмэлт арга",
    en: "Other ways in, where this installation allows them",
  },
  "home.eid.none_t": { mn: "e-ID Mongolia холбоогүй байна", en: "e-ID Mongolia is not linked" },
  "home.eid.gain_1": { mn: "Гэрэгэ дугаар тань энэ дансанд бүртгэгдэнэ", en: "Your Gerege number is recorded on this account" },
  "home.eid.gain_2": {
    mn: "Байгууллагууд хүсэлтийн хариуг тэр дугаараар тань олно",
    en: "Organisations find their answers to you by that number",
  },
  "home.eid.gain_3": { mn: "Нууц үггүйгээр, утаснаасаа батлан нэвтэрнэ", en: "Sign in from your phone, with no password" },
  // The 2026-10 home (src/features/home/PersonHomeV2).
  "home.todo.title": { mn: "Танд хийх зүйл", en: "To do" },
  "home.todo.eid_d": { mn: "Таны данс одоогоор eID холбоогүй", en: "Your account has no eID linked yet" },
  "home.todo.passkey_t": { mn: "Passkey нэмэх", en: "Add a passkey" },
  "home.todo.passkey_d": { mn: "Хурууны хээ, царай эсвэл PIN-ээр нэвтэрнэ", en: "Sign in with a fingerprint, your face or a PIN" },
  "home.todo.password_t": { mn: "Нууц үг тохируулах", en: "Set a password" },
  "home.todo.password_d": { mn: "Нэвтрэх нэмэлт арга", en: "Another way to sign in" },
  "home.todo.none": { mn: "Хийх зүйл алга — данс тань бүрэн тохируулагдсан.", en: "Nothing to do — your account is all set." },
  "home.todo.link": { mn: "Холбох", en: "Link" },
  "home.todo.add": { mn: "Нэмэх", en: "Add" },
  "home.band.title": {
    mn: "Нэвтрэх нэр, нууц үг, Passkey, хоёр шатлалт баталгаажуулалт",
    en: "Username, password, passkeys and two-step verification",
  },
  "home.band.sub": {
    mn: "Нээлттэй {n} session · Бүртгэлээ устгах — бүгд доорх хэсэгт",
    en: "{n} open sessions · Deleting the account — all in the section below",
  },
  "home.band.go": { mn: "Аюулгүй байдал руу", en: "Go to security" },
  "home.back": { mn: "← Нүүр", en: "← Home" },
  // The «багангүй» v2 home (src/features/home/PersonHomeV2).
  "home.v2.todo.eid_d": { mn: "Бүртгэлээ баталгаажуулна", en: "Verify your account" },
  "home.v2.todo.passkey_d": { mn: "Нууц үггүйгээр нэвтэрнэ · хамгаалалт {n}/4", en: "Sign in without a password · protection {n}/4" },
  "home.v2.all": { mn: "Бүгд", en: "All" },
  "home.v2.open": { mn: "Нээх", en: "Open" },
  "home.v2.feed.activity": { mn: "Миний үйлдэл", en: "My activity" },
  "home.v2.orgs": { mn: "Байгууллагууд", en: "Organisations" },
  "home.v2.orgs.join": { mn: "Нэгдэх", en: "Join" },
  "home.v2.orgs.found": { mn: "Бүртгүүлэх", en: "Register" },
  "home.v2.orgs.none": { mn: "Та одоогоор байгууллагад харьяалагдаагүй байна.", en: "You belong to no organisation yet." },
  // The 2026-11 «Work» home (src/features/work, src/shell/theme `dashboard: "v3"`).
  "home.work.ask": { mn: "Өнөөдөр юуг хийж дуусгах вэ?", en: "What can I get done for you today?" },
  "home.work.task_label": { mn: "Даалгавар", en: "Task" },
  "home.work.placeholder": { mn: "Даалгавраа бичнэ үү, эсвэл дуугаар хэлнэ үү", en: "Describe a task, or say it" },
  "home.work.followup": { mn: "Нэмэлт заавар бичих…", en: "Add an instruction…" },
  "home.work.queue": { mn: "Дараалалд нэмэх…", en: "Add to the queue…" },
  "home.work.listening": { mn: "Сонсож байна…", en: "Listening…" },
  "home.work.send": { mn: "Эхлүүлэх", en: "Start" },
  "home.work.apps": { mn: "{n} апп", en: "{n} apps" },
  "home.work.audited": { mn: "Үйлдэл бүр Audit логт бичигдэнэ", en: "Every action goes to the audit log" },
  "home.work.waiting": { mn: "Таныг {n} зүйл хүлээж байна", en: "{n} things are waiting for you" },
  "home.work.open": { mn: "Харах", en: "Open" },
  "home.work.ideas": { mn: "Санал болгох ажлууд", en: "Ideas" },
  "home.work.more_ideas": { mn: "Өөр санаа", en: "More ideas" },
  "home.work.idea.inbox": {
    mn: "Энэ долоо хоногийн ирсэн хүсэлтүүдийг ангилж, батлах ёстойг нь гарга",
    en: "Sort this week's requests and show which need my approval",
  },
  "home.work.idea.report": { mn: "Audit логоос сүүлийн сарын тойм бэлд", en: "Summarise last month from the audit log" },
  "home.work.idea.invite": { mn: "Шинэ ажилтныг байгууллагад хэрхэн урих вэ?", en: "How do I invite a new member to my organisation?" },
  "home.work.idea.brief": { mn: "Уншаагүй мэдэгдлүүдийг минь товчил", en: "Brief me on my unread notifications" },
  "home.work.idea.access": { mn: "Аль аппууд миний мэдээлэлд хандах эрхтэй вэ?", en: "Which apps can reach my data?" },
  "home.work.idea.signins": { mn: "Сүүлийн 30 хоногийн нэвтрэлтийг шалга", en: "Check my sign-ins over the last 30 days" },
  "home.work.idea.roles": { mn: "Миний байгууллага дахь үүргүүдийг жагсаа", en: "List my roles in my organisations" },
  "home.work.idea.apps": { mn: "Надад хэрэгтэй апп App Store-оос санал болго", en: "Suggest an app from the App Store for me" },
  "home.work.running": { mn: "Ажиллаж байна", en: "Working" },
  "home.work.done": { mn: "Хариулсан", en: "Answered" },
  "home.work.new": { mn: "Шинэ ажил", en: "New task" },
  "home.work.steps": { mn: "Хийсэн алхам ({n})", en: "Steps taken ({n})" },
  "home.work.thinking": { mn: "Бодож байна…", en: "Thinking…" },
  "home.work.verify": { mn: "Туслахын гаргасан үр дүнг шалгаж байгаарай.", en: "Check what the assistant gives you." },
};
