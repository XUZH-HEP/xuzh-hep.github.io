#!/usr/bin/env bash
# Preview the site at http://localhost:4000 (stop with Ctrl+C).
# Uses the self-contained build tools in ~/.al-folio-env inside WSL.
set -e
cd "$(dirname "$0")"
export MAMBA_ROOT_PREFIX="$HOME/.al-folio-env"
export BUNDLE_PATH="$MAMBA_ROOT_PREFIX/gems" BUNDLE_APP_CONFIG="$MAMBA_ROOT_PREFIX/bundle"
run() { "$MAMBA_ROOT_PREFIX/bin/micromamba" run -n site "$@"; }
run bundle check >/dev/null 2>&1 || run bundle install
run bundle exec jekyll "${@:-serve}" --destination /tmp/xuzh-site $([ $# -eq 0 ] && echo "--force_polling --port 4000")
