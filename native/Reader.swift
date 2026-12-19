import SwiftUI
import WebKit
import UniformTypeIdentifiers

@MainActor
final class Reader: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
    let site: Site?
    weak var webView: WKWebView?
    @Published var active: Reader?
    @Published var host = ""
    @Published var loading = false
    @Published var notice: String?

    private static var home: URL {
        Bundle.main.resourceURL!.appendingPathComponent("web/index.html")
    }

    init(site: Site? = nil) {
        self.site = site
        self.host = site?.url.host ?? ""
    }

    func makeView() -> WKWebView {
        let config = WKWebViewConfiguration()
        let controller = config.userContentController
        if let site {
            #if os(iOS)
            config.defaultWebpagePreferences.preferredContentMode = .mobile
            config.allowsInlineMediaPlayback = true
            #endif
            let world = WKContentWorld.world(name: "Sift")
            controller.addScriptMessageHandler(self, contentWorld: world, name: "siftCheck")
            controller.addScriptMessageHandler(self, contentWorld: world, name: "siftSource")
            controller.addUserScript(Self.script(site, in: world))
        } else {
            // Only the bundled index can use these page-world messages.
            for name in ["sift", "siftCheck", "siftStatus"] {
                controller.addScriptMessageHandler(self, contentWorld: .page, name: name)
            }
        }
        let view = WKWebView(frame: .zero, configuration: config)
        webView = view
        view.navigationDelegate = self
        view.uiDelegate = self
        view.allowsBackForwardNavigationGestures = true
        if let site {
            view.load(URLRequest(url: site.url))
        } else {
            view.loadFileURL(Self.home, allowingReadAccessTo: Self.home.deletingLastPathComponent())
        }
        return view
    }

    private static func script(_ site: Site, in world: WKContentWorld) -> WKUserScript {
        let paths = ["extract.js", "web/debate-common.js", "web/debate-check.js", "web/debate.js", "overlay.js"]
        let scripts = paths.map { path -> String in
            let file = Bundle.main.resourceURL!.appendingPathComponent(path)
            guard let source = try? String(contentsOf: file, encoding: .utf8) else {
                preconditionFailure("Missing cluewise resource: \(path)")
            }
            return source
        }
        let source = """
        (() => {
          if (location.protocol !== 'https:' || location.port || !\(Site.hosts).includes(location.hostname)) return;
          const handlers = window.webkit.messageHandlers;
          globalThis.SiftBridge = {
            settings: async () => ({ enabled: \(site.enabled), media: \(site.media) }),
            check: payload => handlers.siftCheck.postMessage(JSON.parse(JSON.stringify(payload))),
            open: url => handlers.siftSource.postMessage({url})
          };
          \(scripts.joined(separator: "\n;\n"))
        })();
        """
        return WKUserScript(source: source, injectionTime: .atDocumentEnd, forMainFrameOnly: true, in: world)
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler: @escaping @MainActor (Any?, String?) -> Void) {
        guard message.webView === webView, message.frameInfo.isMainFrame,
              let url = message.frameInfo.request.url,
              site == nil ? url.isFileURL && url.path == Self.home.path : Site.supports(url),
              let payload = message.body as? [String: Any] else {
            return replyHandler(nil, "Message origin denied.")
        }
        switch message.name {
        case "sift" where site == nil:
            guard let launch = Site(payload) else {
                return replyHandler(nil, "Unknown platform.")
            }
            active = Reader(site: launch)
            replyHandler(true, nil)
        case "siftSource" where site != nil:
            guard let address = payload["url"] as? String,
                  let link = URL(string: address), Site.https(link) else {
                return replyHandler(nil, "Invalid source.")
            }
            openInBrowser(link)
            replyHandler(true, nil)
        case "siftStatus", "siftCheck":
            if let site, !site.media, let image = payload["image"] as? String, !image.isEmpty {
                return replyHandler(nil, "Enable media checks in cluewise first.")
            }
            Task {
                do {
                    let result = try await Service.call(payload: message.name == "siftCheck" ? payload : nil)
                    replyHandler(result, nil)
                } catch let error as SiftError {
                    replyHandler(nil, error.localizedDescription)
                } catch {
                    replyHandler(nil, "Can’t reach the cluewise server. Start it and try again.")
                }
            }
        default:
            replyHandler(nil, "Unsupported action.")
        }
    }

    func openInBrowser(_ url: URL) {
        let localGuide = site == nil && url.absoluteString == "http://127.0.0.1:47321/"
        guard Site.https(url) || localGuide else { return }
        #if os(macOS)
        NSWorkspace.shared.open(url)
        #else
        UIApplication.shared.open(url)
        #endif
    }

    #if os(macOS)
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor ([URL]?) -> Void) {
        guard site == nil, frame.isMainFrame, let window = webView.window else {
            return completionHandler(nil)
        }
        let picker = NSOpenPanel()
        picker.allowedContentTypes = [.png, .jpeg]
        picker.beginSheetModal(for: window) { response in
            completionHandler(response == .OK ? picker.urls : nil)
        }
    }
    #endif

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        if site == nil {
            if url.isFileURL && url.path == Self.home.path { return .allow }
            if action.navigationType == .linkActivated || action.targetFrame == nil { openInBrowser(url) }
            return .cancel
        }
        if action.targetFrame?.isMainFrame == false { return .allow }
        if !Site.supports(url) {
            if url.host?.lowercased() == "accounts.google.com" {
                notice = "Google sign-in needs a browser. Tap the compass to use YouTube there. Browser sessions stay separate."
            } else if action.navigationType == .linkActivated {
                openInBrowser(url)
            } else {
                notice = "This link needs an external browser. Tap the compass to continue there."
            }
            return .cancel
        }
        if action.targetFrame == nil {
            webView.load(action.request)
            return .cancel
        }
        return .allow
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        loading = true
        notice = nil
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        host = webView.url?.host ?? ""
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { loading = false }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        loading = false
        if (error as NSError).code != NSURLErrorCancelled {
            notice = "Couldn’t reach this site. Check your connection and try again."
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        self.webView(webView, didFailProvisionalNavigation: navigation, withError: error)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
}
