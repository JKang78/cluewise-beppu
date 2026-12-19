import SwiftUI
import WebKit

@main
struct SiftApp: App {
    var body: some Scene {
        #if os(macOS)
        Window("cluewise", id: "sift") {
            Home().frame(minWidth: 350, minHeight: 520)
        }
        .defaultSize(width: 430, height: 850)
        .windowResizability(.contentMinSize)
        #else
        WindowGroup { Home() }
        #endif
    }
}

#if os(macOS)
struct WebSurface: NSViewRepresentable {
    let reader: Reader
    func makeNSView(context: Context) -> WKWebView { reader.makeView() }
    func updateNSView(_ nsView: WKWebView, context: Context) {}
}
#else
struct WebSurface: UIViewRepresentable {
    let reader: Reader
    func makeUIView(context: Context) -> WKWebView { reader.makeView() }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
#endif

private struct Home: View {
    @StateObject private var home = Reader()

    var body: some View {
        ZStack {
            // Keep feed position and settings intact when a user comes back.
            WebSurface(reader: home)
                .accessibilityHidden(home.active != nil)
                .allowsHitTesting(home.active == nil)
                .opacity(home.active == nil ? 1 : 0)
            if let reader = home.active {
                SiteView(reader: reader) {
                    reader.webView?.stopLoading()
                    home.active = nil
                }.id(ObjectIdentifier(reader))
            }
        }
        .preferredColorScheme(.light)
    }
}

private struct SiteView: View {
    @ObservedObject var reader: Reader
    var close: () -> Void
    private let violet = Color(red: 0.424, green: 0.314, blue: 0.929)

    private func control(_ symbol: String, _ label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 17, weight: .medium))
                .frame(width: 44, height: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .help(label)
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                control("house.fill", "Return to cluewise", action: close).foregroundStyle(violet)
                control("chevron.left", "Back") {
                    if let page = reader.webView, page.canGoBack { page.goBack() }
                    else { close() }
                }
                HStack(spacing: 6) {
                    if reader.loading { ProgressView().controlSize(.small) }
                    else { Image(systemName: "globe").foregroundStyle(violet) }
                    Text(reader.host).lineLimit(1).minimumScaleFactor(0.75)
                }
                .font(.system(size: 13, weight: .medium))
                .padding(.horizontal, 8)
                .frame(maxWidth: .infinity, minHeight: 33)
                .background(violet.opacity(0.07), in: Capsule())
                control("arrow.clockwise", "Reload page") {
                    guard let page = reader.webView, let site = reader.site else { return }
                    if page.url == nil { page.load(URLRequest(url: site.url)) }
                    else { page.reload() }
                }
                control("safari", "Open in browser") {
                    guard let site = reader.site else { return }
                    reader.openInBrowser(reader.webView?.url ?? site.url)
                }
            }
            .padding(.vertical, 3)
            .padding(.horizontal, 4)
            if let notice = reader.notice {
                HStack {
                    Text(notice).font(.callout).fixedSize(horizontal: false, vertical: true)
                    Spacer()
                    control("xmark", "Dismiss") { reader.notice = nil }
                }
                .padding(.leading, 16)
                .padding(.vertical, 8)
                .background(violet.opacity(0.08))
            }
            Divider()
            WebSurface(reader: reader)
        }
        .background(Color.white)
    }
}
