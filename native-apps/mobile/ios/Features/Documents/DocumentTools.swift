import UIKit
import VisionKit
import UniformTypeIdentifiers

/// `document.scan` ба `fs.saveAs` (SHELL_CONTRACT §5) — системийн цонхнууд,
/// popup тул нэг хүрээний дүрэмд (§1a) багтана.
@MainActor
enum DocumentTools {
    enum Failure: LocalizedError {
        case unavailable, cancelled, tooLarge, invalid
        var errorDescription: String? {
            switch self {
            case .unavailable: return "Document scanning is not available on this device"
            case .cancelled: return "Cancelled"
            case .tooLarge: return "Document is larger than 15 MB"
            case .invalid: return "Invalid content"
            }
        }
    }

    /// Скан → PDF. Хуудас бүрийг A4-ийн 200 dpi (1654 px)-д багтааж JPEG 0.7-оор шахна.
    static func scan(maxPages: Int) async throws -> (pdf: Data, pages: Int) {
        guard VNDocumentCameraViewController.isSupported, let top = topController() else { throw Failure.unavailable }
        let images: [UIImage] = try await withCheckedThrowingContinuation { cont in
            let delegate = ScanDelegate(maxPages: maxPages) { cont.resume(with: $0) }
            let camera = VNDocumentCameraViewController()
            camera.delegate = delegate
            objc_setAssociatedObject(camera, &ScanDelegate.key, delegate, .OBJC_ASSOCIATION_RETAIN)
            top.present(camera, animated: true)
        }
        let pdf = UIGraphicsPDFRenderer(bounds: CGRect(x: 0, y: 0, width: 595, height: 842)).pdfData { ctx in
            for image in images {
                ctx.beginPage()
                let small = downscale(image, maxSide: 1654)
                let page = CGRect(x: 0, y: 0, width: 595, height: 842)
                let scale = min(page.width / small.size.width, page.height / small.size.height)
                let size = CGSize(width: small.size.width * scale, height: small.size.height * scale)
                small.draw(in: CGRect(x: (page.width - size.width) / 2, y: (page.height - size.height) / 2,
                                      width: size.width, height: size.height))
            }
        }
        guard pdf.count <= 15 << 20 else { throw Failure.tooLarge }
        return (pdf, images.count)
    }

    /// Хэрэглэгчийн сонгосон газар руу хуулна; нэрнээс зөвхөн сүүлийн бүрэлдэхүүн.
    static func saveAs(data: Data, filename: String) async throws -> String {
        guard let top = topController() else { throw Failure.unavailable }
        let name = (filename as NSString).lastPathComponent.trimmingCharacters(in: .whitespaces)
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let file = dir.appendingPathComponent(name.isEmpty ? "document" : name)
        try data.write(to: file, options: .completeFileProtection)
        defer { try? FileManager.default.removeItem(at: dir) }
        return try await withCheckedThrowingContinuation { cont in
            let delegate = ExportDelegate { cont.resume(with: $0) }
            let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
            picker.delegate = delegate
            objc_setAssociatedObject(picker, &ExportDelegate.key, delegate, .OBJC_ASSOCIATION_RETAIN)
            top.present(picker, animated: true)
        }
    }

    /// The controller to present from — none while a screen is coming or going
    /// (UIKit would drop the presentation silently, and the web's call would
    /// never get its answer) or while the app is not in front.
    private static func topController() -> UIViewController? {
        guard UIApplication.shared.applicationState == .active else { return nil }
        var vc = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
            .flatMap(\.windows).first(where: \.isKeyWindow)?.rootViewController
        while let next = vc?.presentedViewController { vc = next }
        guard let vc, vc.view.window != nil, !vc.isBeingDismissed, !vc.isBeingPresented else { return nil }
        return vc
    }

    private static func downscale(_ image: UIImage, maxSide: CGFloat) -> UIImage {
        let side = max(image.size.width, image.size.height)
        let target = side > maxSide ? CGSize(width: image.size.width * maxSide / side, height: image.size.height * maxSide / side) : image.size
        let format = UIGraphicsImageRendererFormat(); format.scale = 1
        let resized = UIGraphicsImageRenderer(size: target, format: format).image { _ in image.draw(in: CGRect(origin: .zero, size: target)) }
        return resized.jpegData(compressionQuality: 0.7).flatMap(UIImage.init(data:)) ?? resized
    }
}

private final class ScanDelegate: NSObject, VNDocumentCameraViewControllerDelegate {
    static var key = 0
    let maxPages: Int
    let done: (Result<[UIImage], Error>) -> Void
    init(maxPages: Int, done: @escaping (Result<[UIImage], Error>) -> Void) { self.maxPages = maxPages; self.done = done }

    func documentCameraViewController(_ c: VNDocumentCameraViewController, didFinishWith scan: VNDocumentCameraScan) {
        let images = (0..<min(scan.pageCount, maxPages)).map(scan.imageOfPage)
        c.dismiss(animated: true) { self.done(images.isEmpty ? .failure(DocumentTools.Failure.cancelled) : .success(images)) }
    }
    func documentCameraViewControllerDidCancel(_ c: VNDocumentCameraViewController) {
        c.dismiss(animated: true) { self.done(.failure(DocumentTools.Failure.cancelled)) }
    }
    func documentCameraViewController(_ c: VNDocumentCameraViewController, didFailWithError error: Error) {
        c.dismiss(animated: true) { self.done(.failure(error)) }
    }
}

private final class ExportDelegate: NSObject, UIDocumentPickerDelegate {
    static var key = 0
    let done: (Result<String, Error>) -> Void
    init(done: @escaping (Result<String, Error>) -> Void) { self.done = done }
    func documentPicker(_ p: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        done(urls.first.map { .success($0.lastPathComponent) } ?? .failure(DocumentTools.Failure.cancelled))
    }
    func documentPickerWasCancelled(_ p: UIDocumentPickerViewController) { done(.failure(DocumentTools.Failure.cancelled)) }
}
