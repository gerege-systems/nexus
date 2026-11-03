import Foundation

/// Холболтын тохиргоо — **first-party** desktop app.
///
/// iOS app-тай ижил зарчмаар энэ app RP биш: RP secret, RP UUID зэрэг
/// юу ч агуулахгүй. Бүх дуудлага өөрийн web backend-ийн нийтийн
/// `/api/*` route-уудаар дамжина (browser-тэй яг ижил зам) — Go RP-API-ийн
/// secret зөвхөн web серверийн орчинд үлдэнэ.
///
/// Эх сурвалжийн дараалал (эхний хоосон биш нь ялна):
///   UserDefaults override (Settings UI) → environment variable → default.
enum AppConfig {

    /// UserDefaults key (Settings UI-тай хуваалцана).
    static let baseURLKey = "API_BASE_URL_OVERRIDE"

    /// Энэ байрлуулалт өөрийгөө юу гэж нэрлэх вэ.
    ///
    /// Кодод бичсэн нэр нь тэр нэрийг образ дагуулна — платформын
    /// `BRAND_NAME`-тэй яг ижил шалтгаанаар энд тогтмол биш, орчноос
    /// уншигдана. Тавигдаагүй үеийн утга нь энэ байрлуулалтынх.
    /// Дараалал: env `BRAND_NAME` → Info.plist `BrandName` (iOS-ийн Brand.xcconfig) → анхдагч.
    static var brandName: String {
        let env = ProcessInfo.processInfo.environment["BRAND_NAME"] ?? ""
        let trimmed = env.trimmingCharacters(in: .whitespaces)
        return trimmed.isEmpty ? (info("BrandName") ?? "Nexus Template") : trimmed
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
    /// Утсан дээр зөвшөөрөгч нь ӨӨРӨӨ тэр төхөөрөмж тул eID апп зөвшөөрөл авмагц
    /// энэ схемээр манай аппыг эргүүлж идэвхжүүлнэ (`?sessionId=…` залгаж өгнө;
    /// session-ий үр дүнг poll аль хэдийн барьж байгаа).
    ///
    /// Ширээн дээр ХООСОН байх нь санаатай: тэнд зөвшөөрөгч нь ӨӨР төхөөрөмж —
    /// буцах хаяг өгвөл eID апп ТЭР УТСАН дээр байхгүй аппыг нээхийг оролдоно.
    ///
    /// Nexus backend бүтэн URI-г `EID_APP_CALLBACKS`-аар, eID сервер
    /// түүний scheme-ийг RP-ийн `callback_hosts`-оор шалгана
    /// (`NormalizeCallback`). Аль нэгэнд бүртгэгдээгүй бол ЧИМЭЭГҮЙ хаягдана — app2app
    /// буцалт ажиллахгүй байвал хамгийн түрүүнд тэнд харна.
    static let appToAppCallback: String = {
        #if os(iOS)
        // https, not `gerege-nexus://`: the eID app does not open other apps'
        // schemes, and an associated domain (`applinks:`) brings this link back
        // here instead of Safari (`/.well-known/apple-app-site-association`).
        // The host must be PUBLIC_ORIGIN's (`validEIDCallback`). `to=app`: if
        // Safari opens it after all, that page sends it on to our scheme.
        return "https://\(info("BrandAppLinksHost") ?? "nexus.gerege.net")/auth/eid/callback?to=app"
        #else
        return ""
        #endif
    }()

    /// The product's documentation site — opened in the system browser, never in the work area.
    static var docsURL: String {
        "https://docs.\(info("BrandHost") ?? "nexus.gerege.net")"
    }

    /// Web app-ын суурь URL (`/api/*` route-ууд энд байрлана).
    static var baseURL: String {
        if let o = UserDefaults.standard.string(forKey: baseURLKey),
           !o.trimmingCharacters(in: .whitespaces).isEmpty {
            return normalize(o)
        }
        if let e = ProcessInfo.processInfo.environment["API_BASE_URL"], !e.isEmpty {
            return normalize(e)
        }
        // Платформын НИЙТИЙН гарал — хөтөчтэй ЯГ ижил. Ажлын муж, native
        // дуудлага хоёр нэг origin дээр тул session cookie SameSite=Strict
        // хэвээр ажиллана. Бүрхүүл гэдгээ host биш webview-ийн User-Agent дахь
        // `GeregeShell/<шугам>` тэмдэгтээр хэлнэ (`frontend/src/shell/device-line.ts`);
        // шугам бүрийн тусдаа host (desktop./mobile.) 2026-10-15-нд хасагдсан.
        //
        // Брэнд (distribution) өөрийн хостыг Info.plist `BrandHost`-оор өгнө.
        // Локал backend руу: Settings → Сервер, эсвэл `API_BASE_URL=http://localhost:3000`.
        return "https://\(info("BrandHost") ?? "nexus.gerege.net")"
    }

    private static func normalize(_ url: String) -> String {
        var s = url.trimmingCharacters(in: .whitespaces)
        while s.hasSuffix("/") { s.removeLast() }
        return s
    }
}
