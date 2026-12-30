# 呈光 AI 安装与部署

[返回中文 README](../README.zh-CN.md) · [English](DEPLOYMENT.md)

| 使用场景 | 入口 | 需要准备 |
| --- | --- | --- |
| 看官网、改示例文案、下载海报 | `docs/` 和 `docs/demo/` | 静态 Web 服务 |
| 本机试用手机版 | `npm run start:phone` | Node.js、手机构建产物 |
| 对外提供拍照创作、统计和备份 | `mobile-site/public.mjs` | HTTPS、Worker、D1、私有 R2 |
| 本机经营与核价 | `npm start` | 桌面构建产物 |
| 微信内授权恢复 | `npm run start:wechat` | 单独网关、公众号和授权域名 |

## 1. 安装与验收

使用 Git、Bash 和 Node.js 22.12+，建议用 22.x。以下命令在 macOS、Linux 或 WSL 的终端执行。本项目用 Node.js 自带的 SQLite，部分版本会输出实验功能提示。

```sh
git clone https://github.com/fsiaonma/elpis-chenguang.git
cd elpis-chenguang
npm ci --ignore-scripts
npm run verify:source
```

`verify:source` 会构建两端。只需手机版时，最后一步可换成 `npm run build:phone`。修改源码后重新构建对应端。移动推理文件已随仓库提供，正常构建无需训练、Python 环境或下载桌面模型。

| 在根目录运行 | 打开 | 验收 |
| --- | --- | --- |
| `npm run start:phone` | [手机版](http://127.0.0.1:9041/) | 点一张示例或选商品照，生成并保存海报 |
| `npm start` | [桌面](http://127.0.0.1:8041/view/sea) | 另开终端运行 `npm run verify:api` |
| `python3 -m http.server 9086 --bind 127.0.0.1 --directory docs` | [官网](http://127.0.0.1:9086/) · [示例](http://127.0.0.1:9086/demo/) | 另开终端运行 `npm run verify:pages` |

浏览器测试使用本机 Chrome 和已安装的 Playwright Core。`npm run verify:graphic` 验证合成图表不会预填品名，`npm run verify:editorial` 检查海报排版和文案。两者均需手机版运行在默认端口。带 `:live` 的脚本会访问线上服务，部分需额外样本或凭据，常规验收无需运行。

预览服务只监听本机。手机端 `PHONE_PORT` 默认 9041，桌面端 `PORT` 默认 8041。`npm run start:fixture` 使用内存数据库和模拟身份，仅限本机测试。正常预览数据库在 `.cache/v07-preview.sqlite`，模拟对象存储重启即清空。浏览器里的商品和历史海报保存在当前站点的本机存储中。换设备或清缓存前，先在具备持久化存储的部署上完成备份、保存恢复码并验证恢复。

## 2. 服务端配置

[.env.example](../.env.example) 只列变量名和默认端口。桌面端可复制为 `.env`，由 `server.js` 加载。手机版、构建命令和微信网关从进程环境读取对应变量。只给各进程注入所需变量。

| 变量 | 用途 |
| --- | --- |
| `CHENGUANG_ORIGIN` | 构建时的手机版 HTTPS 根地址，无子路径或末尾斜杠，用于二维码和分享图。自建时务必替换默认公开体验地址。网关使用同一值。 |
| `SEAFLOW_GLM` | 手机服务端智谱密钥。本机预览也可从 `ZHIPU_API_KEY` 读取。不配置时可本机处理并手填名称。 |
| `SEAFLOW_REPORT` | 至少 32 字符的独立随机口令，保护 `/report` 查询。未设置时拒绝查询。 |
| `SEAFLOW_API_KEY`、`SEAFLOW_MODEL`、`SEAFLOW_BASE_URL` | 可选的桌面模型接口，填写兼容 Chat Completions 的基础 URL，程序会追加 `/chat/completions`。 |
| `SEAFLOW_LOCAL` | 桌面端设为 0 关闭本机大模型。可选推理路径面向 Apple Silicon Mac，需自行提供兼容的 `models/qwen.gguf`。没有模型也能运行规则核价。 |

选择云端识别时会发送用户同意的缩略图，生成云端文案会使用确认的品名等信息。选择本机处理可避免向模型上传图片。反馈统计和用户主动开启的云备份独立工作。发布前检查访问控制、存储权限、限流及模型预算。

## 3. 自建手机服务

下面以独立的 Cloudflare Worker 为例。准备有权限的账号、Wrangler 4、可容纳构建包的套餐和专用存储。示例名称需改成自己的，命令从仓库根目录开始。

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

在本机的 `wrangler.toml` 填入 D1 ID，核对库名和桶名，保留绑定 `DB` 和 `BUCKET`。使用 [public.mjs](../mobile-site/public.mjs) 入口，它清除访客提交的托管身份头，保留恢复码功能。普通公网环境不能直接暴露依赖可信身份代理的原始 Worker。已有数据库先备份，检查迁移历史，避免重复执行。

```sh
npx wrangler@4 deploy --dry-run --outdir .wrangler/preview
npx wrangler@4 d1 migrations apply chenguang --local
npx wrangler@4 d1 migrations apply chenguang --remote
npx wrangler@4 deploy
```

将计划使用的 HTTPS 域名绑定到 Worker。需要模型和看板时分别执行 `npx wrangler@4 secret put SEAFLOW_GLM` 和 `npx wrangler@4 secret put SEAFLOW_REPORT`，按提示输入。访问 `/api/mode` 检查 `enabled`，再用合成图试做，核对二维码指向自己的站点。开启备份后，在另一浏览器用恢复码检查图片和文案。重新构建后需再次部署。变更数据库结构时，在 `mobile-site` 下运行 `npm ci --prefix db --ignore-scripts` 和 `npm run db:generate`，审核新增迁移。

## 4. 可选微信网关

在独立 HTTPS 域名配置公众号网页授权，回调路径为 `/return`。给手机服务设置 `SEAFLOW_WX_GATEWAY` 为网关源地址。网关进程需要同一变量、`CHENGUANG_ORIGIN`、`WX_APP_ID`、`WX_APP_SECRET` 和单独保管的 `WX_BACKUP_ROOT`（固定的 64 位小写十六进制随机值，更换会影响原备份恢复）。按需配置 `WX_VERIFY_FILE` 和 `WX_VERIFY_TEXT`。

在根目录运行 `npm run start:wechat`，通过 HTTPS 反向代理到 `127.0.0.1:9042`，保留 Host，禁记请求 URL 和正文。临时状态保存在单进程内。公众号配置和真机回调验证完成前，手机端留空网关变量。

## 5. 官网与发布边界

GitHub Pages 发布 main 分支的 docs 目录。在线体验从 mobile/main.ts 构建，复用本机界面、表单、商品库、画布和导出流程。mobile/demo/service.ts 处理模拟同步和反馈，演示存储使用独立前缀。模型用样例替代，上传的照片仅在浏览器处理。普通链接默认中文，英文链接为 demo/?lang=en。

更改共享前端后，在根目录运行 npm run build:pages，提交源码和生成的 docs/demo/、docs/images/invite.png。自建站先调整 mobile/build.mjs 中的公开二维码地址。按第 1 节启动静态站和手机版，在另一终端运行 npm run verify:pages 检查交互及网络隔离，运行 npm run verify:parity 对比中英文样例的文案和画布像素。

提交前检查 `git diff --cached --stat` 和 `git diff --cached --check`。禁止提交真实商品库、顾客照片、订单、备份码、数据库、报表、运行截图、密钥、`.openai/` 或 `.env`。测试使用合成样本，运行包与日志留在本地。
