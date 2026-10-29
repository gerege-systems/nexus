import SwiftUI

/// Сүлжээгүй төлөв (самбарын 12) — ажлын муж сүлжээгүйгээс ачаалагдаагүй үед
/// webview-ийн ДЭЭР. Зөвхөн Keychain-ийн snapshot: нэр, регистр, иргэний
/// дугаар. Хэтэвчний үлдэгдэл зэрэг серверийн өгөгдөл энд байхгүй тул мөр нь ч алга.
struct MobileOfflineView: View {
    @EnvironmentObject private var appState: AppState
    @ObservedObject private var loc = LocalizationService.shared

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                banner
                header
                if !appState.fullName.isEmpty || !appState.nationalID.isEmpty { identityCard }
                quickActions
                HStack(spacing: 8) {
                    Image(systemName: "lock").font(.system(size: 12, weight: .semibold))
                    Text(loc.pick("Гарын үсэг, төлбөр сүлжээ сэргэхэд идэвхжинэ",
                                  "Signing and payments resume when the network is back",
                                  "Подпись и платежи станут доступны после восстановления сети",
                                  "网络恢复后即可签名和支付"))
                    Spacer(minLength: 0)
                }
                .font(Theme.TypeScale.caption.weight(.semibold))
                .foregroundStyle(Theme.fg3)
                .padding(.horizontal, 18)
                .padding(.top, 14)
                skeleton
            }
            .padding(.bottom, Theme.Space.lg)
        }
        .background(Theme.bg.ignoresSafeArea(edges: .top))
    }

    private var banner: some View {
        HStack(spacing: 10) {
            Image(systemName: "wifi.slash").font(.system(size: 16, weight: .semibold))
            VStack(alignment: .leading, spacing: 1) {
                Text(loc.pick("Сүлжээгүй байна", "No network", "Нет сети", "无网络"))
                    .font(Theme.TypeScale.footnoteBold)
                Text(loc.pick("Хадгалсан мэдээллийг харуулж байна", "Showing saved information",
                              "Показаны сохранённые данные", "正在显示已保存的信息"))
                    .font(Theme.TypeScale.caption2.weight(.semibold))
                    .opacity(0.85)
            }
            Spacer(minLength: 0)
            Button { WorkAreaNavigation.shared.retry() } label: {
                HStack(spacing: 4) {
                    Image(systemName: "arrow.clockwise").font(.system(size: 11, weight: .bold))
                    Text(loc.pick("Дахин", "Retry", "Повторить", "重试")).font(Theme.TypeScale.captionBold)
                }
                .padding(.horizontal, 9).padding(.vertical, 6)
                .background(Color.white, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
            }
            .buttonStyle(.plain)
        }
        .foregroundStyle(Theme.warnFg)
        .padding(.horizontal, 12).padding(.vertical, 9)
        .background(Theme.warnBg, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Theme.warnBorder, lineWidth: 1))
        .padding(.horizontal, 12)
        .padding(.top, 2)
    }

    private var header: some View {
        HStack(spacing: 10) {
            if !appState.fullName.isEmpty { LineAvatar(name: appState.fullName, size: 40) }
            VStack(alignment: .leading, spacing: 0) {
                Text(greeting).font(Theme.TypeScale.caption.weight(.semibold)).foregroundStyle(Theme.fg3)
                if !appState.fullName.isEmpty {
                    Text(appState.fullName).font(.custom("Montserrat-Bold", size: 18)).foregroundStyle(Theme.fg1)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 0)
            Image(systemName: "bell")
                .font(.system(size: 16))
                .foregroundStyle(Theme.fg4)
                .frame(width: 38, height: 38)
                .background(Theme.surface1, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(Theme.surface3, lineWidth: 1))
                .accessibilityHidden(true)
        }
        .padding(.horizontal, 18)
        .padding(.top, 6)
        .frame(minHeight: 48)
    }

    private var identityCard: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                HStack(spacing: 4) {
                    Image(systemName: "checkmark.shield").font(.system(size: 10, weight: .bold))
                    Text(loc.pick("Танилт · офлайн", "Identity · offline", "Личность · офлайн", "身份 · 离线"))
                        .font(Theme.TypeScale.caption2Bold)
                }
                .padding(.horizontal, 7).padding(.vertical, 3)
                .background(Color.white.opacity(0.18), in: RoundedRectangle(cornerRadius: 7, style: .continuous))
                Spacer(minLength: 0)
                let tail = LineText.tail(appState.civilID)
                if !tail.isEmpty {
                    Text(loc.pick("ИҮ", "ID", "ID", "ID") + " " + tail).font(.system(size: 11, design: .monospaced))
                }
            }
            if !appState.fullName.isEmpty {
                Text(appState.fullName).font(.custom("Montserrat-Bold", size: 18)).padding(.top, 10)
            }
            let reg = LineText.register(appState.nationalID)
            if !reg.isEmpty {
                Text(loc.pick("Регистр", "Reg. no.", "Рег. №", "登记号") + " " + reg)
                    .font(.system(size: 12, design: .monospaced))
                    .opacity(0.85)
                    .padding(.top, 2)
            }
        }
        .foregroundStyle(.white)
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.Brand.gradient, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        .padding(.horizontal, 18)
        .padding(.top, 12)
    }

    /// Самбарын `.qa.dis` — онлайн үйлдлүүд сүлжээ сэргэтэл саарал, дарагдахгүй.
    private var quickActions: some View {
        HStack(alignment: .top, spacing: 8) {
            action("signature", Theme.tintAmber, loc.pick("Гарын үсэг", "Sign", "Подпись", "签名"))
            action("arrow.up.right", Theme.Brand.primary, loc.pick("Шилжүүлэх", "Transfer", "Перевод", "转账"))
            action("qrcode", Theme.tintBlue, loc.pick("QR төлөх", "Pay by QR", "Оплата QR", "扫码支付"))
            action("chart.bar", Theme.tintViolet, loc.pick("Тайлан", "Reports", "Отчёты", "报表"))
        }
        .opacity(0.42)
        .padding(.horizontal, 18)
        .padding(.top, 16)
        .accessibilityHidden(true)
    }

    private func action(_ symbol: String, _ tint: Color, _ title: String) -> some View {
        VStack(spacing: 6) {
            Image(systemName: symbol)
                .font(.system(size: 18, weight: .medium))
                .foregroundStyle(tint)
                .frame(width: 52, height: 52)
                .background(Theme.surface1, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(Theme.surface3, lineWidth: 1))
            Text(title).font(Theme.TypeScale.caption2Bold).foregroundStyle(Theme.fg2).multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
    }

    private var skeleton: some View {
        VStack(alignment: .leading, spacing: 8) {
            Capsule().fill(Theme.surface3).frame(height: 10).frame(maxWidth: .infinity, alignment: .leading)
                .scaleEffect(x: 0.92, anchor: .leading)
            Capsule().fill(Theme.surface3).frame(height: 10).scaleEffect(x: 0.6, anchor: .leading)
        }
        .padding(12)
        .background(Theme.surface1, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Theme.surface3, lineWidth: 1))
        .padding(.horizontal, 18)
        .padding(.top, 12)
        .accessibilityHidden(true)
    }

    private var greeting: String {
        switch Calendar.current.component(.hour, from: Date()) {
        case 5..<12: return loc.pick("Өглөөний мэнд", "Good morning", "Доброе утро", "早上好")
        case 12..<18: return loc.pick("Өдрийн мэнд", "Good afternoon", "Добрый день", "下午好")
        default: return loc.pick("Оройн мэнд", "Good evening", "Добрый вечер", "晚上好")
        }
    }
}
