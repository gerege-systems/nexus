import SwiftUI

/// Нэвтэрсэн үеийн бүрхүүл — `docs/SHELL_CONTRACT.md` §1.
///
/// «Nexus Work» нь вэб дээр бүтэн (`/work`, `frontend/src/shell/work-shell.tsx`):
/// хажуу цэс, ажлууд, хэрэглэгчийн цэс бүгд тэнд. Апп нь түүнийг цонхоор дүүрэн
/// харуулна — native хажуу цэс, толгой нь вэбийнхтэй давхардаж, загвараас өөр
/// дүр гаргаж байсан тул хасагдсан. Ажлын муж `/work`-ээс эхэлнэ.
struct ShellView: View {
    var body: some View {
        PlatformView()
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color.eidSurface)
            // The window's handle: a 38px strip along the top, from past the
            // traffic lights and the web's sidebar button (140px) to the edge.
            .overlay(alignment: .top) {
                WindowDragArea()
                    .frame(height: 38)
                    .padding(.leading, 140)
            }
            .ignoresSafeArea(.container, edges: .top)
            // SEC-3: re-check integrity after login (scattered guard — a single
            // patched launch check should not be enough to defeat protection).
            .onAppear { SecurityGuard.enforce() }
    }
}

/// Drags the window by its strip, and zooms it on a double click, as a title bar would.
private struct WindowDragArea: NSViewRepresentable {
    final class Strip: NSView {
        override var mouseDownCanMoveWindow: Bool { true }
        override func mouseDown(with event: NSEvent) {
            if event.clickCount == 2 { window?.performZoom(nil) } else { window?.performDrag(with: event) }
        }
    }
    func makeNSView(context: Context) -> NSView { Strip() }
    func updateNSView(_ nsView: NSView, context: Context) {}
}
