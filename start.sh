#!/bin/sh
set -eu
cd "$(dirname "$0")"

# A recent system installation wins. Otherwise keep Node local to this copy.
if command -v node >/dev/null 2>&1 && node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)'; then
  runtime=node
else
  case "$(uname -s)" in
    Darwin) os=darwin ;;
    Linux) os=linux ;;
    *) echo 'Install Node.js 22+ for your operating system.' >&2; exit 1 ;;
  esac
  case "$(uname -m)" in
    arm64|aarch64) arch=arm64 ;;
    x86_64|amd64) arch=x64 ;;
    *) echo 'Install Node.js 22+ for your architecture.' >&2; exit 1 ;;
  esac
  case "$os-$arch" in
    darwin-arm64) expected=a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14 ;;
    darwin-x64) expected=584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272 ;;
    linux-arm64) expected=b6f6681e3560e4d61ffbcd6686e25640624276f4b6b28015647bbeee0fb9a5a8 ;;
    linux-x64) expected=dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937 ;;
  esac
  name="node-v24.24.0-$os-$arch"
  runtime=".runtime/$name/bin/node"
  if [ ! -x "$runtime" ]; then
    [ "${1:-}" != --stop ] || exit 1
    mkdir -p .runtime
    tmp=$(mktemp -d .runtime/setup.XXXXXXXX)
    archive="$tmp/node.tar.gz"
    url="https://nodejs.org/dist/v24.24.0/$name.tar.gz"
    echo "Downloading $name from nodejs.org for Catdrop..."
    if command -v curl >/dev/null 2>&1; then
      curl -fSL --proto '=https' --proto-redir '=https' --retry 2 -o "$archive" "$url"
    elif command -v wget >/dev/null 2>&1; then
      wget --https-only -O "$archive" "$url"
    else
      echo 'Install curl or wget and try again.' >&2; exit 1
    fi
    if command -v sha256sum >/dev/null 2>&1; then
      sum=$(sha256sum "$archive")
    else
      sum=$(shasum -a 256 "$archive")
    fi
    if [ "${sum%% *}" != "$expected" ]; then
      echo 'Download verification failed. Node.js was not installed.' >&2; exit 1
    fi
    tar -xzf "$archive" -C "$tmp" "$name/bin/node" "$name/LICENSE"
    [ -x "$tmp/$name/bin/node" ]
    "$tmp/$name/bin/node" --version
    mv "$tmp/$name" .runtime/
    rm -f "$archive"
    rmdir "$tmp"
  fi
fi
if [ "${1:-}" = --setup ]; then
  exec "$runtime" --version
fi
exec "$runtime" server.cjs "$@"
