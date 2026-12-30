# Install and deploy Chenguang AI

[README](../README.md) · [简体中文](DEPLOYMENT.zh-CN.md)

| Use case | Entry point | Requirements |
| --- | --- | --- |
| Website and editable examples | `docs/` and `docs/demo/` | Static hosting |
| Local mobile preview | `npm run start:phone` | Node.js and the mobile build |
| Public creation, metrics and backup | `mobile-site/public.mjs` | HTTPS, Worker, D1 and private R2 |
| Local desktop workspace | `npm start` | Desktop build |
| Optional WeChat recovery | `npm run start:wechat` | Separate gateway and configured official account |

## 1. Install and verify

Use Git, Bash and Node.js 22.12+ with npm on macOS, Linux or WSL. Node 22.x is recommended. Some versions print an experimental warning for built-in SQLite.

```sh
git clone https://github.com/fsiaonma/elpis-chenguang.git
cd elpis-chenguang
npm ci --ignore-scripts
npm run verify:source
```

This builds both apps. For mobile only, replace the last command with `npm run build:phone`. Rebuild after source changes. The mobile inference files are included. No training, Python or desktop model download is required for the apps.

| Run from the root | Open | Check |
| --- | --- | --- |
| `npm run start:phone` | [Mobile preview](http://127.0.0.1:9041/) | Select a sample or product image and save a poster |
| `npm start` | [Desktop](http://127.0.0.1:8041/view/sea) | Run `npm run verify:api` in another terminal |
| `python3 -m http.server 9086 --bind 127.0.0.1 --directory docs` | [Website](http://127.0.0.1:9086/) · [Demo](http://127.0.0.1:9086/demo/) | Run `npm run verify:pages` in another terminal |

Browser tests use an installed Chrome and the bundled Playwright Core dependency. With the mobile preview running on its default port, run `npm run verify:graphic` for chart handling and `npm run verify:editorial` for layouts and captions. Scripts ending in `:live` contact deployed services and may need extra fixtures or credentials. Skip them for routine verification.

Both preview servers bind to loopback. `PHONE_PORT` defaults to 9041 and `PORT` to 8041. For local testing only, `npm run start:fixture` uses in-memory SQLite and mock identities. Regular preview uses `.cache/v07-preview.sqlite` and an in-memory object store that resets on restart. Products and posters are stored in the browser for the current origin. Before clearing storage or switching devices, back up to a persistent deployment, keep the recovery code private and test recovery.

## 2. Server configuration

[.env.example](../.env.example) lists optional variables. For desktop, copy it to `.env` for `server.js` to load. The mobile preview, build and WeChat gateway read their process environment. Give each process only the variables it needs.

| Variable | Purpose |
| --- | --- |
| `CHENGUANG_ORIGIN` | Public HTTPS origin without a path or trailing slash, used at build time for QR codes and the sharing image. Override the official URL when self-hosting. Supply the same origin to the gateway. |
| `SEAFLOW_GLM` | Server-side Zhipu key. The local preview also accepts `ZHIPU_API_KEY`. Leave both unset for on-device processing and manual naming. |
| `SEAFLOW_REPORT` | Separate random secret of at least 32 characters for `/report` queries. Unset disables access. |
| `SEAFLOW_API_KEY`, `SEAFLOW_MODEL`, `SEAFLOW_BASE_URL` | Optional desktop model service. Use a Chat Completions compatible base URL. The app appends `/chat/completions`. |
| `SEAFLOW_LOCAL` | Set to 0 to disable desktop local inference. The optional Apple Silicon Mac path requires a compatible `models/qwen.gguf`. Rule-based quoting works without it. |

Cloud recognition sends a consented thumbnail. Cloud writing uses the confirmed product name and writing options. Local mode avoids model image uploads. Metrics and opt-in backups operate separately. Review access controls, storage permissions, rate limits and model spend before inviting users.

## 3. Host the mobile app

This example uses an independent Cloudflare Worker. Use an authorized account, Wrangler 4, a plan that fits the bundle (about 3.7 MiB compressed in the reference build) and dedicated storage. Replace the example domain and resource names. Start in the repository root.

```sh
export CHENGUANG_ORIGIN=https://shop.example.com
npm run build:phone
npm run verify:worker
cd mobile-site
cp wrangler.example.toml wrangler.toml
npx wrangler@4 login
npx wrangler@4 d1 create chenguang
npx wrangler@4 r2 bucket create chenguang-media
```

Fill in the D1 ID and resource names in the ignored `wrangler.toml`. Keep the bindings `DB` and `BUCKET`. Use [public.mjs](../mobile-site/public.mjs) to strip client-supplied hosting identity headers while retaining recovery-code access. The raw Worker expects trusted identity middleware. Back up existing databases and check migration history before applying changes.

```sh
npx wrangler@4 deploy --dry-run --outdir .wrangler/preview
npx wrangler@4 d1 migrations apply chenguang --local
npx wrangler@4 d1 migrations apply chenguang --remote
npx wrangler@4 deploy
```

Bind the intended HTTPS domain to the Worker. Optionally use `npx wrangler@4 secret put SEAFLOW_GLM` and `npx wrangler@4 secret put SEAFLOW_REPORT`, entering values at the prompts. Check `enabled` at `/api/mode`, generate a poster from a synthetic photo and verify the QR destination. Test backup and recovery in two browsers. Redeploy after rebuilding. For schema changes, run `npm ci --prefix db --ignore-scripts` and `npm run db:generate` from `mobile-site`, then review the new migration.

## 4. Optional WeChat gateway

Configure official account web authorization on a separate HTTPS origin with callback path `/return`. Set `SEAFLOW_WX_GATEWAY` on the mobile service and gateway to the gateway origin. The gateway also needs `CHENGUANG_ORIGIN`, `WX_APP_ID`, `WX_APP_SECRET` and a stable, separately stored `WX_BACKUP_ROOT` of 64 random lowercase hex characters. Changing the root affects recovery of existing backups. Provide `WX_VERIFY_FILE` and `WX_VERIFY_TEXT` if needed.

Run `npm run start:wechat` from the root. Reverse proxy HTTPS to `127.0.0.1:9042`, preserve Host and disable request URL and body logging. Transient state lives in one process. Leave the gateway disabled on the mobile service until account configuration and real-device callbacks have been verified.

## 5. Pages and release boundaries

Publish the docs directory on main. The online demo builds mobile/main.ts with the local components, forms, library, canvas and export path. The mobile/demo/service.ts adapter simulates sync and feedback. Storage keys are separate. Sample data replaces model calls and selected files stay in the browser. Plain URLs open in Chinese. Use demo/?lang=en for English.

After changing the shared frontend, run npm run build:pages from the root and commit both the source and generated docs/demo/ and docs/images/invite.png. For a fork, change the public QR destination in mobile/build.mjs first. Start the static and phone previews from section 1. Run npm run verify:pages to check interactions and network isolation, then npm run verify:parity to compare bilingual sample captions and canvas pixels.

Review `git diff --cached --stat` and `git diff --cached --check` before committing. Keep merchant libraries, customer photos, orders, recovery codes, databases, report exports, runtime screenshots, secrets, `.openai/` and `.env` out of Git. Use synthetic fixtures and keep release archives and logs local.
