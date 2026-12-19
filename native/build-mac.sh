#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -z "${DEVELOPER_DIR:-}" && -d /Applications/Xcode.app/Contents/Developer ]]; then
    export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
fi
for required in web/index.html web/debate-common.js web/debate-check.js web/debate.js extension/extract.js extension/overlay.js; do
    if [[ ! -r "$required" ]]; then
        echo "Missing $required in the project folder" >&2
        exit 1
    fi
done

mkdir -p build/swift-cache
stage="$(mktemp -d build/cluewise.XXXXXXXX)"
trap 'rm -rf "$stage"' EXIT
app="$stage/cluewise"
contents="$app/Contents"
mkdir -p "$contents/MacOS" "$contents/Resources"
xcrun --sdk macosx swiftc -module-cache-path build/swift-cache \
    -target "$(uname -m)-apple-macosx13.0" -O native/*.swift -o "$contents/MacOS/cluewise"
cp -X native/Sift.icns "$contents/Resources/"
cp -X native/macOS.plist "$contents/Info.plist"
cp -R -X web "$contents/Resources/web"
cp -X extension/{extract,overlay}.js "$contents/Resources/"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
if [[ -e build/cluewise.app ]]; then
    mv build/cluewise.app "$stage/previous.app"
fi
mv "$app" build/cluewise.app
# File Provider can add Finder metadata when a new .app appears on Desktop.
xattr -d com.apple.FinderInfo build/cluewise.app 2>/dev/null || true
codesign --verify build/cluewise.app
echo "Built build/cluewise.app. Launch with open build/cluewise.app"
