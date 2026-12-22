'use strict';
// 唯一配置入口。每幕驻留时长和叠化时长均以毫秒计。
const CONFIG = {
  preview: false, // ?preview=1 或 Shift+D 查看全部形态按钮
  recipient: '你',
  sender: 'cc',
  portrait: { mode: 1, face: [32, 18, 25, 15, 12, 15, 5, 3, 20], hair: [25, 15, 20, 18, 15, 5, 12], amount: 65 },
  openingMs: 3000,
  repeatMs: 1200,
  music: {
    mobileSrc: './assets/audio/winter-mobile.mp3',
    mobileVolume: 0.72,
    mobileReading: 0.44,
    mobileGather: 0.62,
    src: './assets/audio/Cristales.mp3',
    autoplay: true,
    firstInteraction: true,
    volume: 0.35,
    reading: 0.2,
    gather: 0.26,
    fadeIn: 3000,
    fadeOut: 1200
  },
  gestures: {
    interval: 80,
    maxInterval: 160,
    poseSamples: 4,
    cooldown: 1000,
    pose: 420,
    dpr: 0.95,
    minDpr: 0.8,
    local: './assets/mediapipe/',
    mirrors: [
      'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/',
      'https://unpkg.com/@mediapipe/hands@0.4.1675469240/'
    ]
  },
  particleQuality: 'medium', // low / medium / high
  // 慢帧持续 2 秒才降，快帧持续 6 秒才升；每次调整后冷却 4 秒。手机同时切换主粒子索引。
  adaptive: {
    enabled: true,
    desktopCounts: [1, 0.85, 0.7, 0.5],
    slowMs: 23,
    fastMs: 18,
    downSec: 2,
    upSec: 6,
    cooldown: 4,
    floor: 0.9
  },
  particlePresets: {
    low: { count: 9000, snow: 48, dust: 500, pixelRatio: 1 },
    medium: { count: 18000, snow: 84, dust: 940, pixelRatio: 1.5 },
    high: { count: 30000, snow: 128, dust: 1500, pixelRatio: 2 }
  },
  actDurations: [18000, 20000, 22000, 24000],
  amber: [0.03, 0.08, 0.05, 0.1],
  interactionRestMs: 3500,
  tree: {
    introMs: 3500,
    gatherMs: 5000,
    lightsMs: 2500,
    spiralMs: 3000,
    starMs: 1200,
    dedicationMs: 1700,
    turnSeconds: 105
  }, // 松枝汇聚、双带盘升、顶星点亮
  dissolveMs: 1800,
  frostIdleMs: 5000,
  chapters: ['写给冬天', '暖歌', '短笺', '心愿'],
  poem: [
    '炉火噼啪，甜香在屋里慢慢漫开。',
    '唱片转到熟悉的那首，',
    '窗外的风再冷，这里也是暖的。',
    '把这一年没说出口的感谢，都藏进节拍里。'
  ],
  theme: 'dark', // light 冰雕，dark 夜光
  morphMs: 1050,
  framing: { gap: 0.035, normal: 0.85, minimum: 0.53, close: 0.99 }, // 边距 .025–.06；默认 .76–.90，最小 .42–.65，最大 .95–1
  tablet: {
    maxDpr: 1.5,
    ratios: [1.5, 1.25, 1, 0.85],
    counts: [18000, 15000, 11500, 9000],
    portraitFill: 0.92,
    pixelBudget: 2350000
  },
  mobile: {
    dragPx: 9,
    swipePx: 36,
    maxDpr: 1.5,
    ratios: [1.5, 1.2, 0.95, 0.8],
    counts: [18000, 13500, 9000, 6500]
  },
  tapMs: 325,
  dragPx: 5, // 260–380 ms，4–9 CSS px
  glideSeconds: 4, // 3–5 秒
  // 以下为推荐调节范围。纵深以晶体半径为单位，正反枝沿各自棱线展开。
  depth: [0.52, 0.54, 0.5], // 星枝 / 松羽 / 菱镜，每项 .48–.60
  settle: { threshold: 65, destination: 39, seconds: 1.15 }, // 55–80°，25–50°，.7–1.8 秒
  damping: { split: 1.35, first: 0.83, last: 1.82 }, // 1–1.8 秒，.65–1.1 /秒，1.4–2.2 /秒
  pitchDegrees: { snow: 38, ribbon: 76 }
};
const params = new URLSearchParams(location.search);
for (const [key, param] of [
  ['recipient', 'to'],
  ['sender', 'from']
]) {
  const value = params.get(param)?.trim();
  if (value) CONFIG[key] = Array.from(value).slice(0, 80).join('');
}
if (['dark', 'light'].includes(params.get('theme'))) CONFIG.theme = params.get('theme');
let openingMs = CONFIG.openingMs;
try {
  if (sessionStorage.getItem('winter.seen')) openingMs = CONFIG.repeatMs;
  sessionStorage.setItem('winter.seen', '1');
} catch {}
if (matchMedia('(prefers-reduced-motion:reduce)').matches) openingMs = 0;

export { CONFIG, params, openingMs };
