### Added — App Store илгээлт: и-мэйлээр нэвтрэх, Mac App Store sandbox (2026-11-10)

- **Юу:** iOS «Gerege Nexus» (mn.gerege.nexus.ios, 1.0.0 build 2 — Xcode renumbered the upload) ба macOS «Gerege Nexus Work» (mn.gerege.nexus.desktop,
  1.1.0 build 13) App Store-д review-д илгээгдэв.
  - Хоёр аппын нэвтрэх дэлгэцэнд «И-мэйлээр нэвтрэх» (`PasswordLoginSheet.swift`, `POST /api/v1/auth/login`) —
    Apple-ийн шалгагч e-ID эзэмшиж чадахгүй тул review данс (appreview@gerege.mn) үүгээр нэвтэрнэ.
  - macOS: App Sandbox (network client, user-selected/downloads файл), `LSApplicationCategoryType` = business — Mac App
    Store-ийн шаардлага. Developer ID түгээлтийн `ExportOptions.plist` хэвээр.
- **Шалгасан:** iOS simulator, macOS Debug build; App Store Connect upload VALID.
