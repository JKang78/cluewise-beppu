import Foundation

struct Site {
    static let entries = [
        "Instagram": "https://www.instagram.com/",
        "YouTube": "https://m.youtube.com/",
        "X": "https://x.com/",
        "News": "https://www.bbc.com/news"
    ]
    // Only these exact hosts get our isolated content script.
    static let hosts = [
        "instagram.com", "www.instagram.com", "m.instagram.com",
        "youtube.com", "www.youtube.com", "m.youtube.com",
        "x.com", "www.x.com", "mobile.x.com",
        "www.bbc.com", "www.bbc.co.uk", "bbc.com", "bbc.co.uk"
    ]
    let url: URL
    let enabled: Bool
    let media: Bool

    init?(_ body: [String: Any]) {
        guard body["type"] as? String == "open",
              let name = body["platform"] as? String,
              let address = Self.entries[name], let url = URL(string: address) else { return nil }
        self.url = url
        self.enabled = body["enabled"] as? Bool ?? true
        self.media = body["media"] as? Bool ?? false
    }

    static func https(_ url: URL) -> Bool {
        url.scheme == "https" && url.host != nil && url.user == nil && url.password == nil
    }

    static func supports(_ url: URL) -> Bool {
        https(url) && (url.port == nil || url.port == 443) && hosts.contains(url.host?.lowercased() ?? "")
    }
}

enum SiftError: Error, LocalizedError {
    case message(String)
    var errorDescription: String? {
        switch self {
        case .message(let reason): return reason
        }
    }
}

struct Backend {
    let base: URL
    let token: String?

    init(environment: [String: String]) throws {
        let address = environment["SIFT_SERVER"] ?? "http://127.0.0.1:47321"
        guard let url = URL(string: address), let host = url.host, !host.isEmpty,
              ["", "/"].contains(url.path), url.query == nil, url.fragment == nil,
              url.user == nil, url.password == nil else {
            throw SiftError.message("Set SIFT_SERVER to your cluewise server’s origin.")
        }
        let local = ["127.0.0.1", "localhost", "[::1]"].contains(host)
        let token = environment["SIFT_TOKEN"]?.trimmingCharacters(in: .whitespacesAndNewlines)
        guard (local && url.scheme == "http") || url.scheme == "https",
              local || token?.isEmpty == false else {
            throw SiftError.message("A remote server requires HTTPS and a SIFT_TOKEN.")
        }
        self.base = url
        self.token = token?.isEmpty == false ? token : nil
    }

    func request(payload: [String: Any]?) throws -> URLRequest {
        let url = base.appendingPathComponent(payload == nil ? "api/status" : "api/check")
        var request = URLRequest(url: url, timeoutInterval: payload == nil ? 8 : 120)
        request.setValue("native", forHTTPHeaderField: "X-Sift-Client")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let payload {
            guard JSONSerialization.isValidJSONObject(payload) else {
                throw SiftError.message("Couldn’t read this post.")
            }
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONSerialization.data(withJSONObject: payload)
        }
        return request
    }
}
