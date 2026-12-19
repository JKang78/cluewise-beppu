# cluewise for iPhone and Mac

Run these commands from the repository root. The app bundles the sample feed, so the demo needs no server or account. For live checks, configure `OPENAI_API_KEY` in the server’s local `.env` and run `npm start` in a separate terminal. Keep the OpenAI key out of Xcode and the app.

## Try it on your Mac

On macOS 13 or later, double-click [Start cluewise.command](../Start%20cluewise.command) to launch the app. To rebuild from source with Xcode installed, run

```sh
./native/build-mac.sh
open build/cluewise.app
```

The Mac window starts at phone width. This build is signed locally for development. Rerun the build after editing the web UI or the shared extension scripts.

## Try it on an iPhone

Open `native/Sift.xcodeproj` in Xcode. Choose the `Sift` scheme and an iPhone simulator running iOS 16 or later, then press Run. The app appears as **cluewise**. The simulator and Mac app use `http://127.0.0.1:47321` by default.

For a physical iPhone, select your development team under **Signing & Capabilities**, use a unique bundle identifier if required, select the connected iPhone and press Run. The sample feed and live websites work independently of the check server. The phone’s loopback address points to the phone itself. For live analysis on a device, use a private HTTPS endpoint that reaches your cluewise server.

1. Set a separate, random `SIFT_TOKEN` on the server and restart it. Setting this token protects **all** API calls, including local calls. Leave it unset for the ordinary local demo.
2. Route only `/api/status` and `/api/check` through the HTTPS proxy. Forward the Authorization and X-Sift-Client headers. Rewrite Host to `127.0.0.1:47321`. Avoid recording request bodies or credentials.
3. In a **private** Xcode scheme, under **Run → Arguments → Environment Variables**, set `SIFT_SERVER` to your HTTPS origin, such as `https://cluewise.example.org`, and `SIFT_TOKEN` to the same server token. Run with Xcode attached. These launch variables are for development. Never share a scheme containing secrets.
4. Open **Settings** in cluewise and check the server status. A configured key still needs available API credits and access to the selected model.

## Demo flow and limits

- Choose **Open live** or **Browse live** in a sample feed, or use **Browse** to select a live site. Sign in directly on the site if it permits an embedded session. The compass opens the page outside cluewise, and the house returns to the feed. Sign out on the platform before sharing a device. WebKit can retain your session.
- Google sign-in is handled outside the reader because [Google restricts embedded authorization](https://developers.google.com/identity/protocols/oauth2/policies#secure-browsers). External sessions stay separate. To see overlays on signed-in YouTube pages, use the Chrome extension. The reader can check visible public pages without a Google login.
- Change **Auto-scan** and **Include media** in Settings before opening the live site. Scans can use paid API credits. Use public feeds only. Website markup can change and private accounts may be hard to recognize. Media checks can read a permitted thumbnail or a video frame, subject to site restrictions.
- The native toolbar stays outside the website. The app runs the shared extractor and overlay in an isolated WebKit script world, limited to the supported site hosts. Checks use a separate native network session with no site cookies. Web pages have no access to the `SIFT_TOKEN` credential.
- This is a development prototype. The app includes local iPhone icon files. For App Store distribution, configure a production icon catalog, signing and an authenticated backend.

## Verify the native policy and request builder

```sh
mkdir -p build/swift-cache
swiftc -module-cache-path build/swift-cache native/Policy.swift native/Tests/PolicyTests.swift -o build/policy-tests
build/policy-tests
```

To build an unsigned iPhone app without launching a simulator, run

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcodebuild \
  -project native/Sift.xcodeproj -scheme Sift -sdk iphoneos \
  -destination 'generic/platform=iOS' -derivedDataPath "$PWD/build/DerivedData" \
  -configuration Debug CODE_SIGNING_ALLOWED=NO build
```
