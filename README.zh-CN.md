<div align="center">

<img src="docs/images/light.webp" width="72" height="72" alt="呈光 AI">

# 呈光 AI · Chenguang AI

**一张商品照，一张海报，一条能改成自己口吻的朋友圈。**

[官网](https://fsiaonma.github.io/elpis-chenguang/) · [在线体验](https://fsiaonma.github.io/elpis-chenguang/demo/) · [正式应用](https://seaflow-h5.active-moth-0679.chatgpt.site/) · [快速开始](#快速开始) · [安装与部署](guides/DEPLOYMENT.zh-CN.md)

[English](README.md) · **简体中文**

</div>

| [鲜花 · 郁金香](https://fsiaonma.github.io/elpis-chenguang/demo/?item=tulips) | [烘焙 · 可颂](https://fsiaonma.github.io/elpis-chenguang/demo/?item=croissant) | [箱包 · 手袋](https://fsiaonma.github.io/elpis-chenguang/demo/?item=handbag) |
| --- | --- | --- |
| ![郁金香花影版](docs/images/tulips-preview.png) | ![可颂封面版](docs/images/croissant-preview.png) | ![手袋留白版](docs/images/handbag-preview.png) |

呈光 AI 帮小店把实拍图做成朋友圈推广内容。核对品名、选语气，就能看到海报和配文。商家可以改文字、换版式、保存到自己的商品库，下次上新时再用。发布前由本人确认。

[在线体验](https://fsiaonma.github.io/elpis-chenguang/demo/)和本机手机版共用 Vue 组件、商品库、历史作品、画布和导出逻辑。默认中文，点顶部 EN 可切换英文。体验版使用内置商品和模拟文案，自己的照片可手填品名。演示登录、反馈和备份只在当前浏览器模拟，不能跨设备恢复，请勿输入真实恢复码。

## 快速开始

在 macOS、Linux 或 WSL 中准备 Git、Bash 和 Node.js 22.12 以上版本（含 npm）。首次体验无需密钥、账号或外部数据库。

```sh
git clone https://github.com/fsiaonma/elpis-chenguang.git
cd elpis-chenguang
npm ci --ignore-scripts
npm run build:phone
npm run start:phone
```

打开 [手机版本机预览](http://127.0.0.1:9041/)，点首页样张即可看成品。用自己的照片时，本机模型只识别部分干货，其他商品可手填品名。需要云端识别时按[配置说明](guides/DEPLOYMENT.zh-CN.md)添加服务端密钥。用 Ctrl+C 停止服务。

## 使用示例

### 可颂配咖啡

1. 打开[烘焙示例](https://fsiaonma.github.io/elpis-chenguang/demo/?item=croissant)，页面会调用手机版的画布排版。点「换版式」选「封面」，改写文案，点「复制文案并打开海报」，再长按图片或点「浏览器下载」，保存 1200 × 1600 的 PNG。
2. 在[手机版](https://seaflow-h5.active-moth-0679.chatgpt.site/)选择一张实拍图，或下载[可颂样图](docs/images/croissant.jpg)试做。若出现授权提示，可以选「仅在本机处理」。核对或手填「可颂」，规格、售价可留空。
3. 选「日常分享」，点「生成海报和文案」。展开「换版式」选择「封面」，按当天实际情况修改文案。
4. 点「复制文案并打开海报」，长按存图。在微信朋友圈选图，粘贴文字并确认发布。

> 吃可颂，我有个小习惯。盘里掉的几片酥皮也要用指尖一点，送进嘴里，再喝最后一口咖啡。

上传时避开顾客、票据和联系方式。遇到疑似图表或截图，应用会提示换图或手填名称。自动判断可能出错，请核对品名、价格和商品描述。

### 整单核价与报价

安装依赖后运行 `npm run build` 和 `npm start`，打开[桌面经营助手](http://127.0.0.1:8041/view/sea)。使用合成批次试算「中秋礼盒，干贝150克，每盒299元，20盒，别放虾皮」。同一批次需有 3000 克，若仅剩 2999 克，系统应拒绝该批次。对客报价不含进价、佣金和利润。`npm run verify:business` 可复现[核价规则](sdd/mvp/spec.md)和[对客字段检查](scripts/verify.cjs)。

## 源码导航

| 目录 | 内容 |
| --- | --- |
| [mobile/](mobile/) | Vue 手机版、商品与历史海报、备份恢复、试用反馈和统计看板 |
| [mobile/ai/](mobile/ai/) · [mobile/inference/](mobile/inference/) | 截图检查、本机模型、合成样本、训练脚本和[模型来源](mobile/inference/NOTICE.txt) |
| [mobile/server/](mobile/server/) · [mobile-site/](mobile-site/) | 模型代理、统计、同步、Worker 构建、数据库结构与迁移 |
| [app/](app/) · [config/](config/) | Elpis 3.0.0 桌面应用、Agent、Skill、核价、海报与文案 |
| [wechat/](wechat/) | 可选的微信公众号授权网关，需单独配置 |
| [docs/](docs/) · [docs/demo/](docs/demo/) | GitHub Pages 中英文官网和交互示例 |
| [tests/](tests/) · [scripts/](scripts/) | 自动化测试、浏览器验收、打包与推广素材制作工具 |

## 验证与部署

- `npm run verify:source` 依次运行测试、桌面构建、业务验收、手机构建和公共 Worker 检查。
- 保持本机手机版运行，安装 Chrome 后另开终端运行 `npm run verify:graphic`、`npm run verify:editorial` 和 `npm run verify:flow`，验证截图处理、六种版式、导出和不同屏宽。
- [安装部署指南](guides/DEPLOYMENT.zh-CN.md)涵盖官网、手机服务、桌面端、微信网关和数据边界。GitHub Pages 只发布 `docs/`。应用服务独立运行。

仓库保留合成样图、示例批次和本机推理所需文件。真实商家资料、看板口令、私有托管配置、运行日志和可选桌面大模型均不随源码分发。

基于 [Elpis](https://github.com/fsiaonma/elpis) 构建。
