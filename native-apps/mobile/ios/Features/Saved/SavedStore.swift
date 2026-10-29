import SwiftUI
import GeregeShellKit

/// Хадгалсан хуудсууд (`saved.*`, SHELL_CONTRACT §5) — Keychain-д нэг JSON,
/// `WhenUnlockedThisDeviceOnly`. Сүлжээгүй үед ч самбар дээр харагдана; гарахад устна.
@MainActor
final class SavedStore: ObservableObject {
    static let shared = SavedStore()

    @Published private(set) var items: [SavedItem]

    private init() {
        let data = try? KeychainManager.shared.load(.saved)
        items = data.flatMap { try? Self.decoder.decode([SavedItem].self, from: $0) } ?? []
    }

    /// Ижил `id` байвал snapshot-ыг шинэчилнэ. Дээд хязгаарт хүрсэн бол false.
    func put(_ item: SavedItem) -> Bool {
        guard let next = SavedItem.upsert(item, into: items) else { return false }
        items = next
        persist()
        return true
    }

    func remove(id: String) {
        items.removeAll { $0.id == id }
        persist()
    }

    func clear() {
        items = []
        try? KeychainManager.shared.delete(.saved)
    }

    /// `saved.list`-ийн хариу — JSON-д шууд орох хэлбэр.
    var listValue: [[String: Any]] {
        items.map { item in
            ["id": item.id, "path": item.path, "title": item.title, "subtitle": item.subtitle,
             "rows": item.rows.map { ["label": $0.label, "value": $0.value] },
             "saved_at": ISO8601DateFormatter().string(from: item.savedAt)]
        }
    }

    private func persist() {
        guard let data = try? Self.encoder.encode(items) else { return }
        try? KeychainManager.shared.save(data, key: .saved)
    }

    private static let encoder: JSONEncoder = { let e = JSONEncoder(); e.dateEncodingStrategy = .iso8601; return e }()
    private static let decoder: JSONDecoder = { let d = JSONDecoder(); d.dateDecodingStrategy = .iso8601; return d }()
}

/// Самбар дээрх «Хадгалсан» — офлайн жагсаалт. Мөрийг дарахад ажлын муж тэр хуудсыг нээнэ.
struct SavedSection: View {
    @ObservedObject private var store = SavedStore.shared
    @ObservedObject private var loc = LocalizationService.shared

    var body: some View {
        if !store.items.isEmpty {
            VStack(alignment: .leading, spacing: Theme.Space.sm) {
                Text(loc.pick("Хадгалсан", "Saved", "Сохранённые", "已保存"))
                    .font(Theme.TypeScale.headline)
                    .foregroundStyle(Theme.fg1)
                ForEach(store.items, id: \.id) { item in
                    Button { WorkAreaNavigation.shared.open(path: item.path) } label: { row(item) }
                        .buttonStyle(.plain)
                        .contextMenu {
                            Button(role: .destructive) { store.remove(id: item.id) } label: {
                                Label(loc.pick("Хасах", "Remove", "Удалить", "删除"), systemImage: "trash")
                            }
                        }
                }
            }
        }
    }

    private func row(_ item: SavedItem) -> some View {
        VStack(alignment: .leading, spacing: Theme.Space.xs) {
            Text(item.title).font(Theme.TypeScale.bodyBold).foregroundStyle(Theme.fg1)
            if !item.subtitle.isEmpty {
                Text(item.subtitle).font(Theme.TypeScale.footnote).foregroundStyle(Theme.fg2)
            }
            ForEach(Array(item.rows.enumerated()), id: \.offset) { _, r in
                HStack(alignment: .firstTextBaseline) {
                    Text(r.label).font(Theme.TypeScale.footnote).foregroundStyle(Theme.fg3)
                    Spacer(minLength: Theme.Space.sm)
                    Text(r.value).font(Theme.TypeScale.footnote).foregroundStyle(Theme.fg1)
                        .multilineTextAlignment(.trailing)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Theme.Space.md)
        .background(Theme.surface1, in: RoundedRectangle(cornerRadius: Theme.Radius.md, style: .continuous))
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
    }
}
