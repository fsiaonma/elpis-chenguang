<div align="center">

<img src="docs/images/light.webp" width="72" height="72" alt="Chenguang AI">

# Chenguang AI · 呈光 AI

**Turn a product photo into a poster and an editable caption for WeChat Moments.**

[Website](https://fsiaonma.github.io/elpis-chenguang/?lang=en) · [Interactive examples](https://fsiaonma.github.io/elpis-chenguang/demo/?lang=en) · [Mobile app](https://seaflow-h5.active-moth-0679.chatgpt.site/) · [Quick start](#quick-start) · [Deployment](guides/DEPLOYMENT.md)

**English** · [简体中文](README.zh-CN.md)

</div>

| [Florist · Tulips](https://fsiaonma.github.io/elpis-chenguang/demo/?item=tulips&lang=en) | [Bakery · Croissant](https://fsiaonma.github.io/elpis-chenguang/demo/?item=croissant&lang=en) | [Boutique · Handbag](https://fsiaonma.github.io/elpis-chenguang/demo/?item=handbag&lang=en) |
| --- | --- | --- |
| ![Tulips poster](docs/images/tulips-preview.png) | ![Croissant poster](docs/images/croissant-preview.png) | ![Handbag poster](docs/images/handbag-preview.png) |

Chenguang helps small shops prepare posts using their own photos. Confirm the product name, pick a tone and review the result. Change layouts, rewrite the caption or save the product for your next post. The website and mobile preview default to Chinese. Choose EN or open the [English demo](https://fsiaonma.github.io/elpis-chenguang/demo/?lang=en).

The Pages demo uses the same Vue app, product library, history and poster renderer as the local mobile build. It uses fixtures for recognition and captions. Enter the name if you use your own photo. Sign-in, feedback and backups are simulated in this browser only. Never use real recovery codes.

## Quick start

Use Git, Bash and Node.js 22.12+ with npm on macOS, Linux or WSL. The local preview works without an API key, account or external database.

```sh
git clone https://github.com/fsiaonma/elpis-chenguang.git
cd elpis-chenguang
npm ci --ignore-scripts
npm run build:phone
npm run start:phone
```

Open the [local mobile app](http://127.0.0.1:9041/) and select a sample. On-device recognition covers a small set of dried foods. Enter other names manually or [configure cloud recognition](guides/DEPLOYMENT.md). Stop the server with Ctrl+C.

## Examples

### Make a bakery post

1. Open the [bakery demo](https://fsiaonma.github.io/elpis-chenguang/demo/?item=croissant&lang=en). Choose **Layout** → **Cover**, edit the caption, then select **Copy and open poster**. Hold the image or choose **Download PNG** for a 1200 × 1600 export.
2. In the [mobile app](https://seaflow-h5.active-moth-0679.chatgpt.site/), select your photo or use the [sample croissant](docs/images/croissant.jpg). If prompted, choose **仅在本机处理** for local processing. Confirm or type **可颂**. Size and price are optional.
3. Select **日常分享** (everyday post) and **生成海报和文案** (generate). Under **换版式**, select **封面** (cover). Edit the copy to match your shop.
4. Tap **复制文案并打开海报** to copy the caption and open the poster. Long-press to save it, then add the image and paste the text in WeChat Moments. You control publication.

> I always save the last few flakes of croissant on my plate for one more sip of coffee.

Keep faces, receipts and contact details out of uploads. A suspected screenshot or chart prompts you to replace the image or enter a name. Check the product, price and claims before sharing.

### Check a bulk quote

After installation, run `npm run build` followed by `npm start`. Open the [desktop workspace](http://127.0.0.1:8041/view/sea). Try `中秋礼盒，干贝150克，每盒299元，20盒，别放虾皮` with the synthetic inventory. Twenty boxes require 3,000 g from one batch. A batch with 2,999 g fails. Customer drafts exclude costs, commissions and margins. Run `npm run verify:business` to replay the [business rules](sdd/mvp/spec.md) and [customer field checks](scripts/verify.cjs).

## Source map

| Path | Contents |
| --- | --- |
| [mobile/](mobile/) | Vue mobile app, product library, poster history, backup, feedback and reports |
| [mobile/ai/](mobile/ai/) · [mobile/inference/](mobile/inference/) | Screenshot detection, synthetic samples, training scripts and [model notices](mobile/inference/NOTICE.txt) |
| [mobile/server/](mobile/server/) · [mobile-site/](mobile-site/) | Model proxy, metrics, sync, Worker build, schema and migrations |
| [app/](app/) · [config/](config/) | Elpis 3.0.0 desktop workspace, agent, skill, pricing, poster and copy logic |
| [wechat/](wechat/) | Optional, separately configured WeChat official account gateway |
| [docs/](docs/) · [docs/demo/](docs/demo/) | Bilingual GitHub Pages site and interactive demo |
| [tests/](tests/) · [scripts/](scripts/) | Tests, browser checks, packaging and promotional tooling |

## Verification and deployment

- `npm run verify:source` runs the test suite, desktop build, business checks, mobile build and public Worker checks.
- With Chrome installed and the mobile preview running, run `npm run verify:graphic`, `npm run verify:editorial` and `npm run verify:flow` in a second terminal to check screenshots, six layouts, exports and responsive behavior.
- The [deployment guide](guides/DEPLOYMENT.md) covers hosting, the desktop server, WeChat and data boundaries. Pages serves `docs/` only. The live app runs separately.

The repository includes sample inventory, synthetic images and the small on-device inference assets. Merchant records, report credentials, private hosting configuration, logs and optional desktop model downloads are excluded.

Built with [Elpis](https://github.com/fsiaonma/elpis).
