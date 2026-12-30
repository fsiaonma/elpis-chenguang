#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
for runtime in "${commands[node]:-}" "$HOME"/.nvm/versions/node/v*/bin/node(NOn); do
  if [[ -x "$runtime" ]] && "$runtime" -e 'const [major,minor]=process.versions.node.split(".").map(Number);process.exit(major>22||major===22&&minor>=12?0:1)'; then
    export PATH="${runtime:h}:$PATH"
    exec "$runtime" scripts/launch.cjs
  fi
done
echo '请先安装 Node.js 22.12 或更高版本。'
exit 1
