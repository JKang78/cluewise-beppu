import Foundation

@main
enum PolicyTests {
    static func main() throws {
        for (name, target) in Site.entries {
            let site = Site(["type": "open", "platform": name])!
            precondition(site.url.absoluteString == target && Site.supports(site.url))
            precondition(site.enabled && !site.media)
        }
        precondition(Site(["type": "open", "platform": "https://untrusted.example"]) == nil)
        precondition(Site(["type": "open", "platform": "Instagram", "media": true])?.media == true)
        for url in ["http://www.youtube.com/", "https://www.instagram.com:3000/",
                    "https://www.instagram.com.example.org/", "https://accounts.google.com/",
                    "https://example.org@x.com/", "https://x.com@example.org/", "file:///tmp/feed"] {
            precondition(!Site.supports(URL(string: url)!))
        }
        let local = try Backend(environment: [:])
        let status = try local.request(payload: nil)
        precondition(status.url?.absoluteString == "http://127.0.0.1:47321/api/status")
        precondition(status.httpMethod == "GET" && status.httpBody == nil)
        precondition(status.value(forHTTPHeaderField: "Authorization") == nil)
        for server in ["https://proxy.example", "http://proxy.example", "file:///tmp", "invalid"] {
            precondition((try? Backend(environment: ["SIFT_SERVER": server])) == nil)
        }
        let token = "placeholder"
        let gated = try Backend(environment: ["SIFT_TOKEN": token]).request(payload: nil)
        precondition(gated.value(forHTTPHeaderField: "Authorization") == "Bearer placeholder")
        for bad in ["http://example.org", "https://a:b@example.org", "https://example.org/path"] {
            precondition((try? Backend(environment: ["SIFT_SERVER": bad, "SIFT_TOKEN": token])) == nil)
        }
        let remote = try Backend(environment: ["SIFT_SERVER": "https://proxy.example", "SIFT_TOKEN": token])
        let post = try remote.request(payload: ["text": "Example claim", "platform": "Instagram"])
        precondition(post.httpMethod == "POST" && post.url?.absoluteString == "https://proxy.example/api/check")
        precondition(post.value(forHTTPHeaderField: "Content-Type") == "application/json")
        precondition(post.value(forHTTPHeaderField: "X-Sift-Client") == "native")
        precondition(post.value(forHTTPHeaderField: "Authorization") == "Bearer placeholder")
        let body = try JSONSerialization.jsonObject(with: post.httpBody!) as? [String: String]
        precondition(body?["text"] == "Example claim")
        let reply = ["platform": "Debate", "text": "A follow-up claim", "context": "Original claim"]
        let debate = try remote.request(payload: reply)
        let decoded = try JSONSerialization.jsonObject(with: debate.httpBody!) as? [String: String]
        precondition(decoded == reply)
        print("cluewise native policy and API request tests passed.")
    }
}
