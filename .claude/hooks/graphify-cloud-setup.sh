#!/bin/sh
# Claude Code cloud sessions start on a fresh machine, so install Graphify and
# build the code map there. Does nothing on your own computer.
# Never fails the session: if a step doesn't work, Claude just searches normally.
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
export PATH="$HOME/.local/bin:$PATH"

if ! command -v graphify >/dev/null 2>&1; then
  uv tool install graphifyy==0.9.139 >/dev/null 2>&1 ||
    pipx install graphifyy==0.9.139 >/dev/null 2>&1 ||
    { echo "Graphify could not be installed; search the code normally."; exit 0; }
fi

[ -f graphify-out/graph.json ] ||
  graphify extract . --code-only >/dev/null 2>&1 ||
  echo "Graphify could not build the code map; search the code normally."
exit 0
