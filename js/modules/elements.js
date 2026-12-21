import { params } from '../config.js';

const root = document.documentElement,
  canvas = document.querySelector('#particle-canvas');
const theme = document.querySelector('#theme-toggle'),
  menu = document.querySelector('#particle-styles'),
  error = document.querySelector('#particle-error');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const tablet = matchMedia('(any-pointer:coarse) and (min-width:601px) and (min-height:601px)');
const pocket = matchMedia('(max-width:600px), (pointer:coarse) and (max-width:1023px) and (max-height:600px)');
const stageEl = document.getElementById('winter-stage');
// 仅布局变化时读取当前幕的可见装饰，旋转时沿用同一组安全边界。
const scenery = [
  '.snow-winter .snow-print,.snow-winter .snow-flower,.snow-winter .snow-glow-print,.snow-winter .snow-upright,.snow-winter .story-chapter',
  '.lights-poem,.player-album',
  '.note-gallery,.note-inlet,.note-glacier .story-chapter',
  '.tree-cinema'
].map((selector) => Array.from(document.querySelectorAll(selector)));
const photoHit = document.getElementById('snow-flip'),
  ground = document.getElementById('tree-ground');
const dedication = document.querySelector('#tree-dedication'),
  resumeShow = document.querySelector('#story-resume');
const stillSnow = document.querySelector('#particle-still');
const help = document.querySelector('#help-toggle'),
  instructions = document.querySelector('#help-panel');
// 只有背景在轮播，粒子自身的相位、视角、缩放和晶型独立保留。
// 共用一个彩蛋状态。退出或切幕时恢复背景计时，避免留下隐藏的点击区域。
const overlays = [null, ...document.querySelectorAll('.story-overlay')];
const connect = document.querySelector('#lights-connect'),
  gallery = document.querySelector('.note-gallery');
const letter = document.querySelector('#note-dialog'),
  paper = document.querySelector('#note-paper');
const lightTree = document.querySelector('#tree-light'),
  treeGuide = document.querySelector('#tree-guide');
const snowLabel = canvas.getAttribute('aria-label');
const cue = lightTree.title;
const signatureName = document.querySelector('#note-signed');
const cover = document.querySelector('#note-cover');
const pages = [...document.querySelectorAll('#story-pages .story-page')],
  dots = document.querySelector('#story-navigation');
const lines = document.querySelector('#lights-lines'),
  pair = document.querySelector('.lights-pair'),
  words = document.querySelector('#snow-words');
const meter = params.get('debug') === '1' ? document.querySelector('#performance-meter') : null;
const volumeBox = document.querySelector('#player-volume'),
  volumePanelClosed = () => volumeBox.hidden;
const wishStar = document.querySelector('#tree-star'),
  answerStar = document.querySelector('#tree-answer');
const airButton = document.querySelector('#camera-toggle');

export {
  root,
  canvas,
  theme,
  menu,
  error,
  reduced,
  tablet,
  pocket,
  stageEl,
  scenery,
  photoHit,
  ground,
  dedication,
  resumeShow,
  stillSnow,
  help,
  instructions,
  overlays,
  connect,
  gallery,
  letter,
  paper,
  lightTree,
  treeGuide,
  snowLabel,
  cue,
  signatureName,
  cover,
  pages,
  dots,
  lines,
  pair,
  words,
  meter,
  volumePanelClosed,
  wishStar,
  answerStar,
  airButton
};
