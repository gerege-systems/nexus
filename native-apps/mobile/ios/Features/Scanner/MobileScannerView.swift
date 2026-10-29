import SwiftUI
import AVFoundation
import PhotosUI
import CoreImage
import GeregeShellKit

/// QR скан (самбарын 09) — доод табын «Скан».
///
/// Үр дүн (mobile-spec): өөрийн host-уудын (`AppConfig.linkHosts`, Universal Link-ийн
/// ижил `WorkAreaLink` дүрэм) https холбоос бол ажлын мужид тэр замыг нээж хаагдана;
/// бусад нь доод картанд түүхий бичвэрээр, «Хуулах» товчтой. Бичвэрийг хэзээ ч
/// өөрөө нээхгүй — танихгүй холбоос руу нэг товшилтоор үсрэх нь фишинг.
struct MobileScannerView: View {
    @ObservedObject private var loc = LocalizationService.shared
    let close: () -> Void

    @State private var result: String?
    @State private var copied = false
    @State private var torch = false
    @State private var hint: String?
    @State private var photo: PhotosPickerItem?
    @State private var laserUp = false
    @State private var camera = AVCaptureDevice.authorizationStatus(for: .video)

    var body: some View {
        ZStack(alignment: .bottom) {
            LinearGradient(colors: [Theme.navyHigh, Theme.navy], startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea()
            VStack(spacing: 0) {
                topBar
                viewfinder.padding(.top, 22)
                Text(hint ?? loc.pick("QR кодыг хүрээнд байрлуулна уу", "Place the QR code inside the frame",
                                      "Поместите QR-код в рамку", "请将二维码置于框内"))
                    .font(Theme.TypeScale.footnoteBold)
                    .opacity(0.9)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, Theme.Space.xl)
                    .padding(.top, 14)
                PhotosPicker(selection: $photo, matching: .images) {
                    HStack(spacing: 6) {
                        Image(systemName: "photo").font(.system(size: 13, weight: .semibold))
                        Text(loc.pick("Зургаас сонгох", "Choose from photos", "Выбрать из фото", "从相册选择"))
                            .font(Theme.TypeScale.captionBold)
                    }
                    .padding(.horizontal, 12).padding(.vertical, 7)
                    .background(Color.white.opacity(0.12), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                }
                .buttonStyle(.plain)
                .padding(.top, 10)
                Spacer(minLength: 0)
            }
            .foregroundStyle(.white)
            if let result { resultCard(result).transition(.move(edge: .bottom).combined(with: .opacity)) }
        }
        .animation(.easeOut(duration: 0.2), value: result)
        .onChange(of: photo) { item in
            guard let item else { return }
            Task { await read(item) }
        }
        .task {
            if camera == .notDetermined {
                _ = await AVCaptureDevice.requestAccess(for: .video)
                camera = AVCaptureDevice.authorizationStatus(for: .video)
            }
        }
    }

    private var topBar: some View {
        HStack {
            darkIconButton("xmark", label: loc.pick("Хаах", "Close", "Закрыть", "关闭"), action: close)
            Spacer()
            Text(loc.pick("QR скан", "QR scan", "QR-скан", "扫码")).font(Theme.TypeScale.headline)
            Spacer()
            if AVCaptureDevice.default(for: .video)?.hasTorch == true, camera == .authorized {
                darkIconButton(torch ? "bolt.fill" : "bolt",
                               label: loc.pick("Гэрэл", "Flashlight", "Фонарик", "手电筒")) { torch.toggle() }
            } else {
                Color.clear.frame(width: 38, height: 38)
            }
        }
        .padding(.horizontal, 18)
        .padding(.top, 4)
    }

    private func darkIconButton(_ symbol: String, label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 16, weight: .semibold))
                .frame(width: 38, height: 38)
                .background(Color.white.opacity(0.12), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.16), lineWidth: 1))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }

    /// Самбарын `.vf` — 196pt, 24pt радиус, дөрвөн булан, гэрлийн зураас.
    private var viewfinder: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 24, style: .continuous).fill(Color.white.opacity(0.04))
            if camera == .authorized {
                QRCameraView(torch: torch) { found($0) }
                    .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
            } else if camera == .denied || camera == .restricted {
                Image(systemName: "video.slash").font(.system(size: 40, weight: .light)).opacity(0.5)
            }
            ScanCorners().stroke(Theme.scanLine, style: StrokeStyle(lineWidth: 4, lineCap: .butt))
            Rectangle()
                .fill(Theme.scanLine)
                .frame(height: 2)
                .shadow(color: Theme.scanLine, radius: 6)
                .padding(.horizontal, 18)
                .offset(y: laserUp ? -70 : 70)
                .onAppear {
                    withAnimation(.easeInOut(duration: 1.8).repeatForever(autoreverses: true)) { laserUp = true }
                }
        }
        .frame(width: 196, height: 196)
        .overlay(alignment: .bottom) {
            if camera == .denied || camera == .restricted {
                Text(loc.pick("Камерын зөвшөөрөл олгогдоогүй — Тохиргоо → \(AppConfig.brandName)",
                              "Camera access is off — Settings → \(AppConfig.brandName)",
                              "Нет доступа к камере — Настройки → \(AppConfig.brandName)",
                              "未授权相机 — 设置 → \(AppConfig.brandName)"))
                    .font(Theme.TypeScale.caption2)
                    .multilineTextAlignment(.center)
                    .opacity(0.8)
                    .padding(Theme.Space.md)
            }
        }
    }

    private func resultCard(_ text: String) -> some View {
        VStack(spacing: 10) {
            HStack(alignment: .top, spacing: 10) {
                Image(systemName: "text.viewfinder")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(Theme.tintBlue)
                    .frame(width: 36, height: 36)
                    .background(Theme.tintBlueBg, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
                VStack(alignment: .leading, spacing: 2) {
                    Text(loc.pick("Уншсан бичвэр", "Scanned text", "Распознанный текст", "扫描结果"))
                        .font(Theme.TypeScale.caption2Bold)
                        .foregroundStyle(Theme.fg3)
                    Text(text)
                        .font(.system(size: 14, weight: .semibold, design: .monospaced))
                        .foregroundStyle(Theme.fg1)
                        .lineLimit(5)
                        .textSelection(.enabled)
                }
                Spacer(minLength: 0)
                Button { result = nil } label: {
                    Image(systemName: "xmark").font(.system(size: 12, weight: .bold)).foregroundStyle(Theme.fg3)
                        .frame(width: 28, height: 28)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(loc.pick("Хаах", "Close", "Закрыть", "关闭"))
            }
            Rectangle().fill(Theme.surface2).frame(height: 1)
            Button {
                UIPasteboard.general.string = text
                copied = true
            } label: {
                HStack(spacing: 9) {
                    Image(systemName: copied ? "checkmark" : "doc.on.doc").font(.system(size: 15, weight: .semibold))
                    Text(copied ? loc.pick("Хуулсан", "Copied", "Скопировано", "已复制")
                                : loc.pick("Хуулах", "Copy", "Копировать", "复制"))
                        .font(Theme.TypeScale.bodyBold)
                }
                .frame(maxWidth: .infinity, minHeight: 50)
                .foregroundStyle(Theme.Brand.onBrand)
                .background(Theme.Brand.primary, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(.plain)
        }
        .padding(.horizontal, 14).padding(.top, 12).padding(.bottom, 14)
        .background(Theme.surface1, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .shadow(color: Theme.navy.opacity(0.35), radius: 15, y: 12)
        .padding(.horizontal, 12)
        .padding(.bottom, 10)
    }

    // MARK: - Үр дүн

    private func found(_ text: String) {
        guard text != result else { return }
        if let url = URL(string: text), let path = WorkAreaLink.path(url, hosts: AppConfig.linkHosts) {
            WorkAreaNavigation.shared.open(path: path)
            close()
            return
        }
        UINotificationFeedbackGenerator().notificationOccurred(.success)
        hint = nil
        copied = false
        result = text
    }

    private func read(_ item: PhotosPickerItem) async {
        defer { photo = nil }
        let data = try? await item.loadTransferable(type: Data.self)
        let text = data.flatMap(CIImage.init(data:)).flatMap(Self.decodeQR)
        if let text { found(text) } else {
            hint = loc.pick("Зурагнаас QR код олдсонгүй", "No QR code found in the image",
                            "QR-код на изображении не найден", "图片中未找到二维码")
        }
    }

    private static func decodeQR(_ image: CIImage) -> String? {
        let detector = CIDetector(ofType: CIDetectorTypeQRCode, context: nil,
                                  options: [CIDetectorAccuracy: CIDetectorAccuracyHigh])
        return detector?.features(in: image)
            .compactMap { ($0 as? CIQRCodeFeature)?.messageString }
            .first { !$0.isEmpty }
    }
}

/// Хүрээний дөрвөн булан — самбарын `.c1–.c4` (38pt, 22pt радиус).
private struct ScanCorners: Shape {
    func path(in rect: CGRect) -> Path {
        let l: CGFloat = 38, r: CGFloat = 22, i: CGFloat = 2   // i — 4pt зураасны хагас
        let b = rect.insetBy(dx: i, dy: i)
        var p = Path()
        // зүүн дээд
        p.move(to: CGPoint(x: b.minX, y: b.minY + l))
        p.addArc(tangent1End: CGPoint(x: b.minX, y: b.minY), tangent2End: CGPoint(x: b.minX + l, y: b.minY), radius: r)
        p.addLine(to: CGPoint(x: b.minX + l, y: b.minY))
        // баруун дээд
        p.move(to: CGPoint(x: b.maxX - l, y: b.minY))
        p.addArc(tangent1End: CGPoint(x: b.maxX, y: b.minY), tangent2End: CGPoint(x: b.maxX, y: b.minY + l), radius: r)
        p.addLine(to: CGPoint(x: b.maxX, y: b.minY + l))
        // баруун доод
        p.move(to: CGPoint(x: b.maxX, y: b.maxY - l))
        p.addArc(tangent1End: CGPoint(x: b.maxX, y: b.maxY), tangent2End: CGPoint(x: b.maxX - l, y: b.maxY), radius: r)
        p.addLine(to: CGPoint(x: b.maxX - l, y: b.maxY))
        // зүүн доод
        p.move(to: CGPoint(x: b.minX + l, y: b.maxY))
        p.addArc(tangent1End: CGPoint(x: b.minX, y: b.maxY), tangent2End: CGPoint(x: b.minX, y: b.maxY - l), radius: r)
        p.addLine(to: CGPoint(x: b.minX, y: b.maxY - l))
        return p
    }
}

/// AVFoundation-ийн QR уншигч. Session нь харагдах хугацаанд л ажиллана.
private struct QRCameraView: UIViewRepresentable {
    let torch: Bool
    let found: (String) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(found: found) }

    func makeUIView(context: Context) -> PreviewView {
        let view = PreviewView()
        view.previewLayer.videoGravity = .resizeAspectFill
        let session = AVCaptureSession()
        view.previewLayer.session = session
        if let device = AVCaptureDevice.default(for: .video),
           let input = try? AVCaptureDeviceInput(device: device), session.canAddInput(input) {
            session.addInput(input)
            let output = AVCaptureMetadataOutput()
            if session.canAddOutput(output) {
                session.addOutput(output)
                output.setMetadataObjectsDelegate(context.coordinator, queue: .main)
                output.metadataObjectTypes = output.availableMetadataObjectTypes.contains(.qr) ? [.qr] : []
            }
            context.coordinator.device = device
        }
        context.coordinator.session = session
        DispatchQueue.global(qos: .userInitiated).async { session.startRunning() }
        return view
    }

    func updateUIView(_ view: PreviewView, context: Context) {
        context.coordinator.found = found
        context.coordinator.setTorch(torch)
    }

    static func dismantleUIView(_ view: PreviewView, coordinator: Coordinator) {
        coordinator.setTorch(false)
        let session = coordinator.session
        DispatchQueue.global(qos: .userInitiated).async { session?.stopRunning() }
    }

    final class PreviewView: UIView {
        override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
        var previewLayer: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
    }

    final class Coordinator: NSObject, AVCaptureMetadataOutputObjectsDelegate {
        var found: (String) -> Void
        var session: AVCaptureSession?
        var device: AVCaptureDevice?

        init(found: @escaping (String) -> Void) { self.found = found }

        func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput objects: [AVMetadataObject],
                            from connection: AVCaptureConnection) {
            guard let value = objects.compactMap({ ($0 as? AVMetadataMachineReadableCodeObject)?.stringValue })
                .first(where: { !$0.isEmpty }) else { return }
            found(value)
        }

        func setTorch(_ on: Bool) {
            guard let device, device.hasTorch, (device.torchMode == .on) != on,
                  (try? device.lockForConfiguration()) != nil else { return }
            device.torchMode = on ? .on : .off
            device.unlockForConfiguration()
        }
    }
}
