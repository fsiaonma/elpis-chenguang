#!/bin/zsh
cd "${0:A:h}"
set -e
if [[ ! -f mobile-site/worker/index.js ]]; then
  npm run build:phone
fi
if curl -fsS --max-time 2 http://127.0.0.1:9041/api/mode 2>/dev/null | grep -q '"enabled"'; then
  echo "呈光拍照版已启动，请访问 http://127.0.0.1:9041/"
  exit 0
fi
npm run start:phone
