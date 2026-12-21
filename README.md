# 冬夜来信 · Letters in Winter 0.20.1

在项目根目录运行 `python -m http.server 8080`，打开 <http://localhost:8080/>。页面使用原生 ES Modules，用 HTTP 或 HTTPS 加载。直接双击 HTML 可能触发浏览器的本地文件限制。运行网页无需 npm、框架或构建步骤。

发布到 GitHub Pages 时保留 `index.html`、`.nojekyll`、`css/`、`js/` 和 `assets/` 的相对位置。域名或仓库路径变更时，同步修改 HTML 中的 `og:image` 绝对地址。资源子目录经过整理，手工部署时请同时更新所有文件。

## 冬夜放映室

1. 使用桌面 Chrome 或 Edge，通过 HTTPS 或 localhost 在独立标签页打开网页。调整窗口到所需画幅，退出摄像头手势和正在展开的彩蛋。
2. 点击右上角胶片图标，选择 30、60 或 90 秒，以及轻柔、电影或固定镜头。可以单独开关背景音乐、自动彩蛋和署名。选择减少动态效果时，镜头固定。
3. “预览演播”无需屏幕共享授权。“开始录制”会打开系统选择器，请选择当前的《冬夜来信》标签页。开启背景音乐时需勾选共享标签页音频。
4. 三秒倒计时结束后才开始录制。按 Esc 或轻点页面提前结束，切到后台也会结束。请保持标签页在前台，录制时不要改变窗口大小。
5. 浏览器会尝试下载视频。若被拦截，请点击面板中的“下载最近一次录制”。请在刷新或下一次录制前保存。视频采用当前标签页实际画幅，优先 WebM，格式、帧率与清晰度取决于浏览器和本机性能。

录制需要浏览器提供 getDisplayMedia、Capture Handle 和 MediaRecorder。未能验证当前标签页身份时会停止共享。不支持录制时仍可以预览。页面不请求麦克风，不上传录制文件。来信姓名、祝福及其他画面中可见的内容会出现在视频里，关闭署名只隐藏落款。

### 放映室模块

文件均位于 `js/modules/cinema/`。

| 文件 | 职责 |
| --- | --- |
| panel.js | 管理面板选项、权限提示、停止及重新下载。 |
| director.js | 协调倒计时、开拍、结束及浏览状态恢复。 |
| storyboard.js | 定义 90 秒母版中的场景事件和镜头关键帧。 |
| timeline.js | 将实际播放时长映射到母版，并按顺序触发事件。 |
| camera-rig.js | 调整粒子场景的偏航、俯仰与镜头距离。 |
| easing.js | 计算平滑过渡进度。 |
| choreography.js | 调度四幕彩蛋及长信滚动。 |
| transitions.js | 显示倒计时、片头问候与结尾淡出。 |
| composition.js | 适配当前视口，隐藏操作控件和可选署名。 |
| audio-sync.js | 将曲末淡出与演播进度同步。 |
| recorder.js | 验证共享来源和音轨，编码并释放共享流。 |
| exporter.js | 管理本地视频下载和对象 URL。 |

## 维护入口

| 文件 | 职责 |
| --- | --- |
| index.html | 构成四幕页面、按钮、表单和对话框，引用外部样式和唯一的模块入口。 |
| css/base.css | 定义字体、全局变量、配色和基础重置。 |
| css/components.css | 定义照片、唱片、按钮、对话框、摄像头预览和组件动画。 |
| css/layout.css | 编排页面层级、导航、页脚、横竖屏和安全区域。 |
| js/main.js | 连接渲染与导航回调，绑定交互并启动第一幕。 |
| js/config.js | 管理文案、时长、渲染档位、媒体配置和 URL 参数。 |
| js/data.js | 保存形态名称、图标轮廓和离线音频响度数据。 |
| js/utils.js | 提供纯数学运算和数组创建工具。 |
| js/state.js | 集中维护视口、渲染、运动、画质、输入和故事状态及性能预算重置。 |
| js/api.js | 加载第三方脚本，管理超时和人像 Worker 源码缓存。 |

## 功能模块

下表中的文件均在 `js/modules/` 中。模块之间用命名导入和导出通信。高频绘制代码直接更新对应的状态对象。帧调度和导航由入口注入回调，以免渲染器和故事控制器循环引用。

| 文件 | 职责 |
| --- | --- |
| elements.js | 集中获取常用 DOM 元素和媒体查询。 |
| appearance.js | 初始化主题、预览开关和入场效果。 |
| theme.js | 切换明暗主题并同步混合模式。 |
| viewport.js | 计算安全区域、场景构图和旋转后的尺寸。 |
| navigation.js | 创建章节圆点并处理进度、滑动和键盘切幕。 |
| help.js | 控制帮助面板和提示按钮状态。 |
| interaction.js | 处理指针、点按、拖拽、缩放和形态按钮。 |
| gpu.js | 获取雪晶画布的 WebGL 上下文。 |
| frames.js | 合并绘制请求并调度下一帧。 |
| buffers.js | 分配共享粒子数组、索引和运动缓冲区。 |
| particles.js | 生成粒子属性、顶点和背景随机种子。 |
| snowflake.js | 构造雪晶几何与小雪花。 |
| ribbon.js | 计算丝带中心线和横截面。 |
| tree-geometry.js | 生成树枝、灯串和星芒顶点。 |
| projection.js | 投影三维粒子并计算可用画幅。 |
| physics.js | 更新形态过渡、旋转、弹簧运动及命中网格。 |
| shaders.js | 定义主粒子的顶点与片元着色器。 |
| renderer.js | 编译着色器、上传数据并绘制场景。 |
| performance.js | 根据慢帧比例调节绘制分辨率与粒子数量。 |
| fallback.js | 管理静态雪花、上下文恢复与暂停。 |
| story.js | 推进四幕时间轴、切幕和调试读数。 |
| eggs.js | 统一管理彩蛋进入和退出时的状态恢复。 |
| first-snow.js | 处理第一幕翻照片和指针唤醒。 |
| tide.js | 绘制海图、水波折射和浮动文字。 |
| frost.js | 绘制边角霜花和触摸消融。 |
| warm-lights.js | 绑定第二幕心跳和音符交互。 |
| poem.js | 排版和滚动第二幕诗句。 |
| winter-note.js | 打开与收起第三幕信纸。 |
| wishing-tree.js | 控制第四幕树形汇聚、点灯和旋转。 |
| wishes.js | 响应顶星许愿并清除临时回复。 |
| player.js | 连接背景音乐、场景音量和音效。 |
| music.js | 控制音乐播放、静音、唱片和音量。 |
| sound-effects.js | 合成钟声和短促的交互音效。 |
| composer.js | 将来信表单接入故事和帮助面板。 |
| share.js | 生成个性化链接并同步日期、姓名和祝福。 |
| qr.js | 将分享 URL 编码成二维码矩阵。 |
| camera.js | 管理摄像头授权、视频轨道、推理节奏与手势触发。 |
| hand-model.js | 在隔离的 iframe 内初始化手势模型。 |
| gesture.js | 从手部关键点判断姿势。 |
| gesture-effects.js | 创建、复用和释放手势反馈动画。 |
| portrait.js | 处理预览调色、面部定位和发丝遮罩。 |
| portrait-shaders.js | 定义人像处理着色器。 |

## 资源及兼容性

- 图片、矢量图标、字体与音乐分别位于 `assets/images/`、`icons/`、`fonts/`、`audio/`。字体许可在 `assets/fonts/OFL.txt`。
- `assets/mediapipe/` 和 `assets/portrait/` 为预打包的第三方文件，保留各自许可及原有加载协议。手势模型首先从本地加载，失败后可使用配置中的 CDN 镜像。人像加载器读取第三方临时属性后会清除它。
- 摄像头需使用支持授权的 HTTPS 或 localhost 桌面浏览器。WebGL 不可用时保留静态雪晶、阅读和切幕，隐藏依赖粒子渲染的操作。
- `?debug=1` 打开帧率与画质读数，`?preview=1` 显示形态按钮。分享沿用当前部署路径，收件人、落款及祝福会出现在 URL 内。localhost 链接只能在本机使用。

## 验证

结构检查只需 Python 3，手势测试使用 Node.js 24。浏览器测试需要 Python Playwright 和 Chromium。以下三个命令无需事先启动服务器。

```sh
python tests/structure.py
node tests/gesture.cjs
python tests/smoke.py
```

在另一个终端启动本地服务器后运行以下三项。端口有变化时，可在脚本名后传入包含末尾斜杠的本地站点 URL。

```sh
python tests/layout.py
python tests/performance.py
python tests/cinema.py
```

结构检查覆盖内联代码、ID 引用、文件长度与模块依赖。冒烟测试自带临时服务器，验证音乐、静态回退、帮助面板、日期和子路径分享。布局测试逐幕进入并退出彩蛋。性能测试使用 CPU 降速和合成慢帧验证降档，模拟 WebGL 上下文丢失、摄像头拒绝和虚拟视频流。仍需真人与真机验证手势识别率和移动浏览器表现。

放映室测试使用合成画面和音轨驱动真实 MediaRecorder，检查授权失败、共享来源错误、缺失音轨、手动退出和四幕录制。已安装 ffprobe 时还会检查两个轨道。真实标签页授权与系统音频需手动验证。

### 后三幕环境动效

暖歌的声波由唱片向外扩散，接通心跳后红心同步发光。移动指针或触摸短笺的薄雾会留下墨晕，靠近小舟照片可触发微光。心愿的风雪会随指针散开，点亮圣诞树后金尘沿树身上升。

后三幕共用一张透明画布。低画质下画布长边限制为 540 像素，减少绘制频率和雪点数量。系统开启减少动态效果时关闭该层。启动本地服务器后运行 `python tests/ambience.py http://localhost:8080/` 检查触屏和降级行为。
