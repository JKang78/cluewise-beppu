import Foundation

/// Prevent redirects from sending a private post or proxy credential elsewhere.
private final class StopRedirects: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

@MainActor
enum Service {
    static let session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.httpCookieStorage = nil
        config.urlCache = nil
        return URLSession(configuration: config, delegate: StopRedirects(), delegateQueue: nil)
    }()

    static func call(payload: [String: Any]?) async throws -> [String: Any] {
        let api = try Backend(environment: ProcessInfo.processInfo.environment)
        let (data, response) = try await session.data(for: api.request(payload: payload))
        guard let response = response as? HTTPURLResponse,
              let result = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else {
            throw SiftError.message("Unexpected response from cluewise.")
        }
        guard (200...299).contains(response.statusCode) else {
            throw SiftError.message(result["error"] as? String ?? "cluewise couldn’t complete this check.")
        }
        return result
    }
}
