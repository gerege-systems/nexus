import Foundation
import GeregeShellKit

/// Серверийн route дүрэм (`RouteConfig`, `/.well-known/gerege-shell-routes.json`).
/// Сүүлд амжилттай татсан хувилбар кэшэд үлдэнэ — сүлжээгүй эсвэл файл эвдэрсэн
/// үед түүгээр явна; огт байхгүй бол бүх зам ажлын мужид (`.web`).
@MainActor
enum RouteRules {
    private static let key = "shell.routes"

    private(set) static var current: RouteConfig =
        UserDefaults.standard.data(forKey: key).flatMap(RouteConfig.parse) ?? .empty

    static func refresh() async {
        guard let data = await APIClient.shared.routeConfigData(), let config = RouteConfig.parse(data) else { return }
        current = config
        UserDefaults.standard.set(data, forKey: key)
    }
}
