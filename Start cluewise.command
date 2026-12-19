#!/bin/zsh
# Local development launcher. A key entered here exists only for this run.
set -e
cd "${0:A:h}"
if ! command -v node >/dev/null; then
  for binary in "$HOME"/.nvm/versions/node/*/bin/node(NOn) /opt/homebrew/bin/node /usr/local/bin/node; do
    if [[ -x "$binary" ]]; then
      export PATH="$binary:h:$PATH"
      break
    fi
  done
fi
if ! command -v node >/dev/null || ! node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exitCode=a>22||a===22&&b>=9?0:1'; then
  print 'For live checks, install Node 22.9 or later. The demo runs offline.'
  open web/index.html
  exit
fi
if [[ ! -d build/cluewise.app ]]; then
  ./native/build-mac.sh
fi
if ! node --env-file-if-exists=.env -e 'process.exitCode = process.env.OPENAI_API_KEY?.trim() ? 0 : 1'; then
  print 'Live checks use paid OpenAI credits. Leave the key blank to use only the sample feed.'
  read -rs 'OPENAI_API_KEY?OpenAI API key for this run (hidden), or press Return for the demo: '
  print ''
  export OPENAI_API_KEY
  if [[ -z "$OPENAI_API_KEY" ]]; then
    open build/cluewise.app
    exit
  fi
fi
print 'Keep this window open for live checks in cluewise. Press Control-C here to stop the service.'
# Pass no OpenAI key to the app. Its only API client is the local server.
env -u OPENAI_API_KEY open build/cluewise.app
exec node --env-file-if-exists=.env server/index.mjs
