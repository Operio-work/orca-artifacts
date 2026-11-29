#!/usr/bin/env bash
# Build the release tarball that `operio-orca add artifacts` installs:
#
#   scripts/release.sh     write dist/orca-artifacts-<version>.tar.gz and its .sha256
#
# Inside (one folder, orca-artifacts-<version>/):
#   build/                 the built app (run: node build); no base path
#   package.json           runtime only: web-push, pinned
#   package-lock.json      integrity hashes for web-push and its dependencies (the installer runs npm ci)
#   starter/               what a new library starts with: shared page CSS and a config file
#   LICENSE README.md README.es.md
#
# The source must be committed (the tarball never carries uncommitted changes) and release/package.json
# must have the same version as package.json. Names sorted, owner 0:0, mtime fixed to the commit's date,
# gzip -n: the same build gives the same bytes. ORCA pins the sha256 (lib/artifacts-release.json in ORCA).
set -euo pipefail
cd "$(dirname "$0")/.."

TAR=tar
if ! tar --version 2>/dev/null | grep -q 'GNU tar'; then
	if command -v gtar >/dev/null 2>&1; then TAR=gtar; else echo "GNU tar is required (gtar on macOS)" >&2; exit 1; fi
fi

VERSION="$(node -p "require('./package.json').version")"
RVERSION="$(node -p "require('./release/package.json').version")"
[ "$VERSION" = "$RVERSION" ] || { echo "release/package.json is $RVERSION, package.json is $VERSION" >&2; exit 1; }
DEP="$(node -p "require('./package.json').dependencies['web-push']")"
RDEP="$(node -p "require('./release/package.json').dependencies['web-push']")"
[ "${DEP#^}" = "$RDEP" ] || { echo "web-push: package.json has $DEP, release/package.json pins $RDEP" >&2; exit 1; }
if [ -n "$(git status --porcelain -- src static release svelte.config.js vite.config.ts package.json pnpm-lock.yaml demo-library)" ]; then
	echo "commit first: the release is built from committed source only" >&2
	exit 1
fi

NAME="orca-artifacts-${VERSION}"
STAMP="$(git log -1 --format=%cI)"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

# A clean copy of the committed tree, built there (never with this checkout's .env or ARTIFACTS_BASE).
git archive HEAD | tar -x -C "$STAGE"
ln -s "$(pwd -P)/node_modules" "$STAGE/node_modules"
VNAME="$(git rev-parse --short=12 HEAD)"
(cd "$STAGE" && export ARTIFACTS_VERSION_NAME="$VNAME" && env -u ARTIFACTS_BASE -u ARTIFACTS_OUT node_modules/.bin/svelte-kit sync >/dev/null && env -u ARTIFACTS_BASE -u ARTIFACTS_OUT node_modules/.bin/vite build >/dev/null)

OUT="$STAGE/out/$NAME"
mkdir -p "$OUT/starter/site/assets"
cp -R "$STAGE/build" "$OUT/build"
cp release/package.json release/package-lock.json LICENSE README.md README.es.md "$OUT/"
cp demo-library/site/assets/tokens.css demo-library/site/assets/orca.css "$OUT/starter/site/assets/"
printf '{\n  "name": "ORCA Artifacts"\n}\n' > "$OUT/starter/orca-artifacts.config.json"

mkdir -p dist
"$TAR" -C "$STAGE/out" --sort=name --mtime="$STAMP" --owner=0 --group=0 --numeric-owner \
	--mode='u+rwX,go+rX,go-w' -cf - "$NAME" | gzip -n -9 > "dist/$NAME.tar.gz"
SHA="$( (sha256sum "dist/$NAME.tar.gz" 2>/dev/null || shasum -a 256 "dist/$NAME.tar.gz") | awk '{print $1}')"
printf '%s  %s\n' "$SHA" "$NAME.tar.gz" > "dist/$NAME.tar.gz.sha256"
echo "dist/$NAME.tar.gz"
echo "sha256 $SHA"
