import { CONFIG, openingMs } from './config.js';
const epoch = performance.now(),
  sampleStart = epoch;

export const viewState = {
  W: 1,
  H: 1,
  dpr: 1,
  radius: 1,
  ox: 0,
  oy: 0,
  span: 1,
  headerBox: undefined,
  themeBox: undefined,
  lowerEdge: undefined,
  controlTop: undefined,
  topEdge: undefined,
  sideInset: undefined,
  wideTop: undefined,
  fitted: 1,
  viewX: 0,
  viewY: 0,
  viewZ: 0,
  firScale: 1,
  firMid: 0,
  lastFirScale: 1,
  lastFirMid: 0,
  oldYaw: NaN,
  oldPitch: NaN,
  oldTarget: -1,
  oldCam: -1
};

export const renderState = {
  clock: 0,
  frame: 0,
  last: 0,
  ok: false,
  cy: 1,
  sy: 0,
  cp: 1,
  sp: 0,
  silkWeight: 0,
  pointScale: 1,
  blueAct: 0,
  amber: 0.03,
  readingLight: 0,
  breath: 0,
  restUntil: 0
};

export const motion = {
  target: 0,
  progress: 1,
  scatter: 0,
  phaseTime: 0,
  lastSnow: 0,
  lastSilk: -1,
  scatterStart: 0,
  returnPitch: 0,
  heads: new Int32Array(1),
  nx: 1,
  ny: 1,
  activeCount: 0,
  dirtyStart: Infinity,
  dirtyEnd: 0,
  gridDirty: true,
  skyHeads: new Int32Array(1),
  skyTime: -1,
  yaw: 0,
  pitch: 0,
  glide: 10,
  camera: 5.5,
  cameraGoal: 5.5,
  dragActive: false,
  rotTime: 0,
  settling: null,
  settleArmed: false
};

export const quality = {
  airMode: false,
  lightMesh: null,
  airDpr: 0,
  qualityStep: 0,
  average: 16.67,
  slowFor: 0,
  fastFor: 0,
  cooldown: 1,
  compactDraw: false
};

export const inputState = {
  hover: null,
  pinch: 0,
  pinchCamera: 0,
  timer: 0,
  tap: null,
  railTouch: null,
  skipClick: 0
};

export const storyState = {
  letterPace: 1,
  egg: '',
  tree: null,
  flip: null,
  coverFlip: null,
  verseTime: 0,
  act: 0,
  elapsedAct: 0,
  epoch,
  lastStory: epoch,
  storyTime: 0,
  idle: 0,
  lastWord: -4000,
  lastDrop: -350,
  dayChoice: CONFIG.theme === 'dark' ? 'dark' : 'light',
  nightChoice: 'dark',
  opening: openingMs > 0 ? 0 : 1,
  storyFrame: 0,
  frameCount: 0,
  sampleStart,
  nextMeter: sampleStart + 800
};

export function resetBudget() {
  Object.assign(quality, { average: 16.67, slowFor: 0, fastFor: 0, cooldown: 1 });
}

// 演播暂停普通章节计时，渲染与音乐循环仍持续运行。
export const cinema = { phase: 'idle', speed: 1, gain: 1 };

// 声波的圆心、波前半径和亮度由画布与粒子着色器共用。
export const resonance = new Float32Array(4);
