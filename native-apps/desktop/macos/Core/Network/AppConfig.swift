import Foundation

/// Холболтын тохиргоо — **first-party** desktop app.
///
/// iOS app-тай ижил зарчмаар энэ app RP биш: RP secret, RP UUID зэрэг
/// юу ч агуулахгүй. Бүх дуудлага өөрийн web backend-ийн нийтийн
/// `/api/*` route-уудаар дамжина (browser-тэй яг ижил зам) — Go RP-API-ийн
/// secret зөвхөн web серверийн орчинд үлдэнэ.
///
/// Серверийн хаягийн эх сурвалж: Debug build-д environment variable
/// (`API_BASE_URL`) → Info.plist `BrandHost` → default. Release build-д
/// environment variable УНШИГДАХГҮЙ — хаяг нь build-ийнх.
enum AppConfig {

    /// Энэ байрлуулалт өөрийгөө юу гэж нэрлэх вэ.
    ///
    /// Кодод бичсэн нэр нь тэр нэрийг образ дагуулна — платформын
    /// `BRAND_NAME`-тэй яг ижил шалтгаанаар энд тогтмол биш, орчноос
    /// уншигдана. Тавигдаагүй үеийн утга нь энэ байрлуулалтынх.
    /// Дараалал: env `BRAND_NAME` → Info.plist `BrandName` (iOS-ийн Brand.xcconfig) → анхдагч.
    static var brandName: String {
        let env = ProcessInfo.processInfo.environment["BRAND_NAME"] ?? ""
        let trimmed = env.trimmingCharacters(in: .whitespaces)
        return trimmed.isEmpty ? (info("BrandName") ?? "Nexus Work") : trimmed
    }

    /// Nexus Messenger (docs/native/MESSENGER.md): the same code started at the messenger, with its own
    /// mark and words on the sign-in screen.
    static var isMessenger: Bool { info("StartPath") == "/account/messages" }

    /// The user agent's mark for the web: `NexusMessenger/<version>` (shell/messenger-app.ts reads it).
    static var messengerUserAgent: String {
        "NexusMessenger/" + ((Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String) ?? "1")
    }

    /// The mark on the sign-in screen: the messenger's bubble, or Nexus's nodes.
    static var logoImage: String { isMessenger ? "MessengerLogo" : "Logo" }

    /// The sign-in form's small heading and the sentence under the welcome (macOS), Mongolian and English.
    static var pitch: (eyebrow: (String, String), line: (String, String)) {
        isMessenger
            ? (("МЕССЕНЖЕР", "MESSENGER"),
               ("Иргэн, байгууллага, хамт ажиллагчидтайгаа нэг дор. Файл серверт хадгалагдахгүй — таны төхөөрөмжөөс шууд очно.",
                "Citizens, organisations and colleagues in one place. Files are not kept on a server — they go straight from your device."))
            : (("АЖЛЫН ТУСЛАХ", "WORK ASSISTANT"),
               ("Юу хэрэгтэйгээ хэлээрэй — Nexus төлөвлөж, гүйцэтгэж, үр дүнг нь хүргэнэ.",
                "Say what you need — Nexus plans it, does it and delivers the result."))
    }

    /// The sign-in form's three cards (macOS): what the app is for, in three steps.
    static var steps: [(title: (String, String), line: (String, String))] {
        isMessenger
            ? [(("Бичнэ", "Write"), ("Иргэн, байгууллага, хамт ажиллагчиддаа", "To citizens, organisations and colleagues")),
               (("Илгээнэ", "Send"), ("Дурын файл — серверт хадгалагдахгүй", "Any file — never kept on a server")),
               (("Хүрнэ", "Reach"), ("Уншсан, бичиж байгааг шууд харна", "See at once who read and who is typing"))]
            : [(("Та хэлнэ", "You say"), ("Бичээд эсвэл дуугаар даалгавар өгнө", "Type or speak the task")),
               (("Nexus хийнэ", "Nexus does it"), ("Таны аппуудаар алхам алхмаар гүйцэтгэнэ", "Step by step, through your apps")),
               (("Та батална", "You confirm"), ("Чухал алхам бүрийг e-ID-аар зөвшөөрнө", "Approve every key step with your e-ID"))]
    }

    /// The two lines under the name on the sign-in screen, Mongolian and English.
    static var tagline: (mn: (String, String), en: (String, String)) {
        isMessenger
            ? (("Хүмүүстэйгээ шууд.\n", "Файл таны төхөөрөмжөөс."), ("Straight to your people.\n", "Files from your own device."))
            : (("Ажлаа даатга.\n", "Шийдвэр таны гарт."), ("Hand over the work.\n", "The decisions stay yours."))
    }

    /// https холбоос нь ажлын мужид нээгдэх host-ууд (Universal Links): applinks
    /// domain ба шугам өөрөө. Зам нь үргэлж `baseURL` дээр ачаалагдана (`WorkAreaLink`).
    static var linkHosts: [String] {
        [info("BrandAppLinksHost"), URL(string: baseURL)?.host].compactMap { $0 }
    }

    /// Info.plist-ийн брэндийн түлхүүр (iOS: Brand.xcconfig). macOS-д байхгүй → nil.
    private static func info(_ key: String) -> String? {
        let v = (Bundle.main.object(forInfoDictionaryKey: key) as? String)?
            .trimmingCharacters(in: .whitespaces) ?? ""
        return v.isEmpty ? nil : v
    }

    /// Локал лог/самбарт харагдах шошго.
    ///
    /// Энэ нь RP-ийн нэр БИШ: session-ууд платформын өөрийн ганц RP-ээр үүсдэг
    /// (`rpclient.ts § RP_SELF`) бөгөөд иргэн утсан дээрээ ТЭР нэрийг харна.
    /// Энд байгаа нь зөвхөн энэ төхөөрөмжийн локал бүртгэлийн шошго тул
    /// байрлуулалтын брэндийг дагана.
    static var serviceName: String { brandName }

    /// App2App-ийн БУЦАХ хаяг — session эхлүүлэхэд `callbackUrl`-аар илгээнэ.
    ///
    /// Утсан дээр зөвшөөрөгч нь ӨӨРӨӨ тэр төхөөрөмж тул e-ID апп зөвшөөрөл авмагц
    /// энэ схемээр манай аппыг эргүүлж идэвхжүүлнэ (`?sessionId=…` залгаж өгнө;
    /// session-ий үр дүнг poll аль хэдийн барьж байгаа).
    ///
    /// Ширээн дээр ХООСОН байх нь санаатай: тэнд зөвшөөрөгч нь ӨӨР төхөөрөмж —
    /// буцах хаяг өгвөл e-ID апп ТЭР УТСАН дээр байхгүй аппыг нээхийг оролдоно.
    ///
    /// Nexus backend бүтэн URI-г `EID_APP_CALLBACKS`-аар, e-ID сервер
    /// түүний scheme-ийг RP-ийн `callback_hosts`-оор шалгана
    /// (`NormalizeCallback`). Аль нэгэнд бүртгэгдээгүй бол ЧИМЭЭГҮЙ хаягдана — app2app
    /// буцалт ажиллахгүй байвал хамгийн түрүүнд тэнд харна.
    static let appToAppCallback: String = {
        #if os(iOS)
        // https, not `gerege-nexus://`: the e-ID app does not open other apps'
        // schemes, and an associated domain (`applinks:`) brings this link back
        // here instead of Safari (`/.well-known/apple-app-site-association`).
        // The host must be PUBLIC_ORIGIN's (`validEIDCallback`). `to=app`: if
        // Safari opens it after all, that page sends it on to our scheme.
        return "https://\(info("BrandAppLinksHost") ?? "nexus.gerege.net")/auth/eid/callback?to=app"
        #else
        return ""
        #endif
    }()

    /// Web app-ын суурь URL (`/api/*` route-ууд энд байрлана).
    static var baseURL: String {
        #if DEBUG
        // Debug only. The native sign-in, the work area and the bridge's own
        // origin all follow this address: honoured in a Release build, whoever
        // launches the app with `API_BASE_URL` set chooses the server a person
        // signs in to and the page the bridge trusts.
        if let e = ProcessInfo.processInfo.environment["API_BASE_URL"], !e.isEmpty {
            return normalize(e)
        }
        #endif
        // Платформын НИЙТИЙН гарал — хөтөчтэй ЯГ ижил. Ажлын муж, native
        // дуудлага хоёр нэг origin дээр тул session cookie SameSite=Strict
        // хэвээр ажиллана. Бүрхүүл гэдгээ host биш webview-ийн User-Agent дахь
        // `GeregeShell/<шугам>` тэмдэгтээр хэлнэ (`frontends/classic/src/shell/device-line.ts`);
        // шугам бүрийн тусдаа host (desktop./mobile.) 2026-10-15-нд хасагдсан.
        //
        // Брэнд (distribution) өөрийн хостыг Info.plist `BrandHost`-оор өгнө.
        // Local backend: `API_BASE_URL=http://nexus.localhost:3000`
        // (not bare localhost: the tenant is resolved from the host).
        return "https://\(info("BrandHost") ?? "nexus.gerege.net")"
    }

    private static func normalize(_ url: String) -> String {
        var s = url.trimmingCharacters(in: .whitespaces)
        while s.hasSuffix("/") { s.removeLast() }
        return s
    }
}
