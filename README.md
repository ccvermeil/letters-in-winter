# 冬夜来信 0.15.1

在项目根目录运行 `python -m http.server 8080`，打开 <http://localhost:8080/>。部署时保留 `index.html`、`css/`、`js/`、`assets/` 和 `.nojekyll`，可以直接使用 GitHub Pages。无需安装前端依赖或打包。仅复制 HTML 会缺少脚本、样式和素材。

## 修改入口

| 文件 | 负责内容 |
| --- | --- |
| index.html | 页面结构、对话框、加载顺序、社交分享封面和字体许可 |
| css/base.css、layout.css、fonts.css | 基础视觉、响应式布局与静态雪花、字体 |
| js/config.js | 文案、章节时长、粒子档位、音乐和模型路径、首次进入设置 |
| js/app.js | 启动、渲染循环、场景切换、交互、摄像头生命周期 |
| js/shaders.js | 粒子顶点和片元着色器 |
| js/share.js、qr.js | 收件人、日期、链接和二维码 |
| js/music.js | 背景音乐、音量、唱片和节奏 |
| js/portrait.js、gesture.js | 本地人像处理与手部关键点分类 |

脚本采用普通 script 按顺序加载。配置先于正文执行，app.js 在最后初始化各功能。新增功能时优先独立成函数，用参数或回调传入当前场景，避免跨文件读取 app.js 的局部变量。后续可优先把摄像头生命周期和粒子引擎拆出，先补充交互回归用例。

## 上线与验证

- 迁移域名时更新 index.html 的 og:image 绝对地址。分享链接和二维码沿用制作页路径。姓名与祝福会显示在 URL 中。localhost 仅供本机预览。
- 桌面摄像头需要 HTTPS 或 localhost 和用户授权。按 Esc 退出手势后确认摄像头关闭。用真实手掌分别验证食指、双指、三指和捏合。
- 追加 `?debug=1` 可观察帧率、绘制倍率和主粒子数量。关闭 WebGL 后应能读信、翻页和播放音乐，雪晶变为静态，粒子变形、手势和圣诞树暂不可用。
- `node tests/gesture.cjs` 通过合成坐标验证手势分类。
- `python tests/smoke.py` 需要 Python Playwright 和 Chromium，自动启动临时本地服务器，检查静态与动态模式、音频、切幕、日期、本地分享提示和模拟子目录分享。
