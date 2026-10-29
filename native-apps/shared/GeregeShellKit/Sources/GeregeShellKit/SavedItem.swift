import Foundation

/// A page the person kept on this device (`saved.put`, SHELL_CONTRACT §5).
///
/// The shell lists these natively, offline; tapping one opens `path` in the work
/// area on the shell's own base URL. Limits are part of the contract: anything
/// outside them is rejected rather than trimmed.
public struct SavedItem: Codable, Equatable, Sendable {
    public struct Row: Codable, Equatable, Sendable {
        public let label: String
        public let value: String
    }

    public let id: String
    public let path: String
    public let title: String
    public let subtitle: String
    public let rows: [Row]
    public let savedAt: Date

    public static let maxItems = 200

    enum CodingKeys: String, CodingKey { case id, path, title, subtitle, rows, savedAt = "saved_at" }

    /// `saved.put` params → item, or nil when any field breaks the contract.
    public static func parse(_ params: [String: Any], now: Date = Date()) -> SavedItem? {
        guard let id = params["id"] as? String, isID(id),
              let path = params["path"] as? String, isPath(path),
              let title = params["title"] as? String, !title.isEmpty, title.count <= 200
        else { return nil }
        let subtitle = params["subtitle"] as? String ?? ""
        guard subtitle.count <= 300 else { return nil }
        var rows: [Row] = []
        if let raw = params["rows"] {
            guard let list = raw as? [[String: Any]], list.count <= 6 else { return nil }
            for r in list {
                guard let label = r["label"] as? String, let value = r["value"] as? String,
                      label.count <= 100, value.count <= 100 else { return nil }
                rows.append(Row(label: label, value: value))
            }
        }
        return SavedItem(id: id, path: path, title: title, subtitle: subtitle, rows: rows, savedAt: now)
    }

    public static func isID(_ s: String) -> Bool {
        !s.isEmpty && s.utf8.count <= 128 && s.unicodeScalars.allSatisfy {
            switch $0 {
            case "a"..."z", "A"..."Z", "0"..."9", "_", ".", ":", "/", "-": return true
            default: return false
            }
        }
    }

    /// Same shape `WorkAreaLink` produces: rooted, not scheme-relative.
    public static func isPath(_ s: String) -> Bool {
        s.hasPrefix("/") && !s.hasPrefix("//") && !s.contains("\\") && s.utf8.count <= 2048
    }

    /// `list` with `item` replacing its id (newest first), or nil when it would exceed `maxItems`.
    public static func upsert(_ item: SavedItem, into list: [SavedItem]) -> [SavedItem]? {
        let rest = list.filter { $0.id != item.id }
        return rest.count < maxItems ? [item] + rest : nil
    }
}
