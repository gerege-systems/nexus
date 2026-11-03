import Foundation
import Security

enum KeychainKey: String {
    /// Нэвтэрсэн иргэний identity snapshot (JSON) — нэр, civil ID, РД.
    case identity     = "mn.gerege.nexus.desktop.identity"
    /// Өмнөх хувилбарын утсан дээр хадгалсан хуудсууд — гарахад л устгана.
    case saved        = "mn.gerege.nexus.desktop.saved"
}

/// macOS Keychain-д мэдээлэл хадгалах.
/// iOS KeychainManager-тай ижил pattern.
final class KeychainManager {
    static let shared = KeychainManager()

    private let service = "mn.gerege.nexus.desktop"

    private init() {}

    // MARK: - Save

    func save(_ data: Data, key: KeychainKey) throws {
        try? delete(key)

        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key.rawValue,
            kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        ]

        let status = SecItemAdd(query as CFDictionary, nil)
        guard status == errSecSuccess else {
            throw KeychainError.saveFailed(status)
        }
    }

    // MARK: - Load

    func load(_ key: KeychainKey) throws -> Data {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key.rawValue,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]

        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)

        guard status == errSecSuccess, let data = item as? Data else {
            throw KeychainError.loadFailed(status)
        }

        return data
    }

    // MARK: - Delete

    func delete(_ key: KeychainKey) throws {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key.rawValue
        ]

        let status = SecItemDelete(query as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else {
            throw KeychainError.deleteFailed(status)
        }
    }
}

enum KeychainError: LocalizedError {
    case saveFailed(OSStatus)
    case loadFailed(OSStatus)
    case deleteFailed(OSStatus)

    var errorDescription: String? {
        switch self {
        case .saveFailed(let s):   return "Keychain хадгалах алдаа: \(s)"
        case .loadFailed(let s):   return "Keychain уншиx алдаа: \(s)"
        case .deleteFailed(let s): return "Keychain устгах алдаа: \(s)"
        }
    }
}
