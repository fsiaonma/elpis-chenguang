<div align="center">

<img src="docs/images/light.webp" width="72" height="72" alt="呈光 AI">

# 呈光 AI · Chenguang AI

**一张商品照，一条朋友圈。**

[官网](https://fsiaonma.github.io/elpis-chenguang/) · [使用示例](https://fsiaonma.github.io/elpis-chenguang/demo/) · [体验应用](https://seaflow-h5.active-moth-0679.chatgpt.site/) · [English](https://fsiaonma.github.io/elpis-chenguang/?lang=en)

</div>

呈光 AI 帮小店把商品照做成适合微信朋友圈的竖版海报，配上一段可以改写的文字。这个仓库包含中英文官网和交互示例。实际应用独立运行，支持商品识别、海报排版和文案生成。

| [鲜花 · 郁金香](https://fsiaonma.github.io/elpis-chenguang/demo/?item=tulips) | [烘焙 · 可颂](https://fsiaonma.github.io/elpis-chenguang/demo/?item=croissant) | [箱包 · 手袋](https://fsiaonma.github.io/elpis-chenguang/demo/?item=handbag) |
| --- | --- | --- |
| ![花影](docs/images/tulips-preview.png) | ![封面](docs/images/croissant-preview.png) | ![留白](docs/images/handbag-preview.png) |

## 给烘焙店的可颂做一条朋友圈

开店前，想告诉熟客今天的咖啡配什么好。打开[烘焙示例](https://fsiaonma.github.io/elpis-chenguang/demo/?item=croissant)，切换「原图」和「海报」，看看留在画面上方的空间如何放下标题。

1. 在「朋友圈文案」里试着把最后一句改成自己的说法。点「复制文案」，再点「下载海报」保存 1200 × 1600 的 PNG。
2. 要制作自己店里的内容，点「用自己的照片创作」。选择一张商品照，选择识别方式，核对品名。可以补充规格和售价。
3. 选择「日常分享」，点「生成海报和文案」。想用示例的排版，可以在「换版式」里选择「封面」。
4. 核对成品，点「复制文案并打开海报」，长按保存。去微信朋友圈选图、粘贴配文并自行确认发布。

> 吃可颂，我有个小习惯。盘里掉的几片酥皮也要用指尖一点，送进嘴里，再喝最后一口咖啡。

示例页采用合成商品图和呈光预先生成的作品。文字编辑只在当前页面生效。使用自己的图片时请避开顾客信息，并在发布前核对品名和商品描述。

## 本地预览

静态网页无构建步骤。在仓库根目录运行以下命令，打开 [本地首页](http://127.0.0.1:9086/) 或 [本地示例](http://127.0.0.1:9086/demo/)。

```sh
python3 -m http.server 9086 --bind 127.0.0.1 --directory docs
```

可选的浏览器测试使用 Node.js、Playwright Core 和本机 Chrome。保持预览服务运行，在另一终端执行以下命令。

```sh
npm install --no-save --no-package-lock playwright-core@1.56.0
node tests/pages.cjs
```

GitHub Pages 从 `main` 分支的 `/docs` 目录发布。静态站点不需要模型凭据。

## English

Chenguang AI turns product photos into posters and editable captions for WeChat Moments. [Explore a bakery example](https://fsiaonma.github.io/elpis-chenguang/demo/?item=croissant&lang=en), switch between the source photo and finished design, then edit and copy the caption or download the poster. The linked creation app runs separately and uses a Chinese interface.

Built on [Elpis](https://github.com/fsiaonma/elpis).
