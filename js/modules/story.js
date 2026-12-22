import { syncHearts } from './hearts.js';
import { updateAmbience } from './ambience.js';
import { cinema } from '../state.js';
import {
  root,
  canvas,
  reduced,
  dedication,
  resumeShow,
  instructions,
  overlays,
  lightTree,
  pages,
  meter,
  volumePanelClosed
} from './elements.js';
import { N, pointers } from './buffers.js';
import { resize } from './viewport.js';
import { request } from './frames.js';
import { resetTap } from './interaction.js';
import { exitEgg } from './eggs.js';
import { fold } from './winter-note.js';
import { tide } from './tide.js';
import { switches, arcTick } from './navigation.js';
import { post } from './composer.js';
import { verses } from './poem.js';
import { resetFrost, frost } from './frost.js';
import { music } from './player.js';
import { desiredCount } from './performance.js';
import { storyState, renderState, inputState, viewState, quality } from '../state.js';
import { CONFIG, openingMs } from '../config.js';
import { max } from '../utils.js';

root.style.setProperty('--fade', CONFIG.dissolveMs + 'ms');
function skipOpening() {
  if (storyState.opening === 1) return;
  storyState.opening = 1;
  root.classList.remove('story-opening');
  request();
}

// One tiny, static print texture. No frame-time noise generation.
function printStock() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 112;
  const pen = tile.getContext('2d');
  if (!pen) return;
  const pixels = pen.createImageData(112, 112);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const shade = Math.random() < .5 ? 0 : 255;
    pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = shade;
    pixels.data[i+3] = Math.random() * 5;
  }
  pen.putImageData(pixels, 0, 0);
  document.querySelector('#print-grain').style.backgroundImage = 'url(' + tile.toDataURL() + ')';
}
printStock();
const light = document.querySelector('#chapter-light');
let crossing;
function dissolve(next) {
  if (crossing) crossing.cancel();
  if (!root.dataset.act || reduced.matches || !light.animate) return;
  const drift = ['translate(0,8%)','translate(-14%,5%)','translate(-7%,21%)','translate(0,12%)'][next];
  crossing = light.animate([
    {opacity:0, transform:drift},
    {opacity:.88, offset:.26},
    {opacity:0, transform:'translate(0,-3%)'}
  ], {duration:cinema.phase === 'playing' ? 940 : 1850, easing:'ease-out'});
}

function go(i) {
  if (!instructions.hidden || post.open) return;
  if (storyState.egg) exitEgg();
  const nextAct = (i + pages.length) % pages.length;
  storyState.elapsedAct = 0;
  storyState.lastStory = performance.now();
  storyState.idle = storyState.storyTime;
  if (nextAct === storyState.act && root.dataset.act) return;
  resetTap();
  dissolve(nextAct);
  storyState.act = nextAct;
  root.dataset.act = String.fromCharCode(65 + storyState.act);
  const cue = document.querySelector('#story-cue');
  cue.textContent = [
    '轻触照片，翻到背面',
    '轻点菱形，接通心跳',
    '轻触照片，展开来信',
    '轻触星芒，点亮圣诞树'
  ][storyState.act];
  if (storyState.act === 3) {
    const action = document.createElement('button');
    action.type = 'button';
    action.textContent = '✧ 轻点这里，点亮圣诞树';
    action.onclick = () => { if (!storyState.tree) lightTree.click(); };
    cue.replaceChildren(action);
  }
  pages.forEach((p, j) => {
    p.classList.toggle('story-on', j === storyState.act);
    p.setAttribute('aria-hidden', String(j !== storyState.act));
    switches[j].setAttribute('aria-current', String(storyState.act === j));
  });
  overlays.forEach((el, j) => {
    if (el) {
      el.inert = j !== storyState.act;
      el.classList.toggle('story-on', j === storyState.act);
    }
  });
  lightTree.disabled = !renderState.ok || storyState.act !== 3;
  root.dataset.theme = storyState.act === 3 ? storyState.nightChoice : storyState.dayChoice;
  if (storyState.act === 0) resetFrost();
  if (storyState.act === 1) {
    syncHearts();
    storyState.verseTime = 0;
    verses(0);
  }
  resize();
}
if (meter) meter.hidden = false;

function story(now) {
  storyState.storyFrame = 0;
  if (document.hidden) return;
  const dt = max(0, now - storyState.lastStory);
  storyState.lastStory = now;
  storyState.storyTime += dt;
  music.tick(now);
  if (storyState.opening < 1) {
    if (reduced.matches || storyState.storyTime >= openingMs) skipOpening();
    else storyState.opening = storyState.storyTime / openingMs;
  }
  if (pointers.size) renderState.restUntil = now + CONFIG.interactionRestMs;
  if (
    cinema.phase === 'idle' &&
    !storyState.egg &&
    !post.open &&
    instructions.hidden &&
    volumePanelClosed() &&
    storyState.opening === 1 &&
    now > renderState.restUntil &&
    !inputState.railTouch
  )
    storyState.elapsedAct += dt;
  if (meter && now >= storyState.nextMeter) {
    meter.textContent =
      'FPS ' +
      Math.round((storyState.frameCount * 1000) / max(1, now - storyState.sampleStart)) +
      ' · ' +
      root.dataset.act +
      ' · DPR ' +
      viewState.dpr.toFixed(2) +
      ' · ' +
      (quality.compactDraw ? desiredCount() : N) +
      ' · ' +
      (music.audible() ? '♫' : '—') +
      ' · WebGL ' +
      (renderState.ok ? '1 draw' : 'off');
    storyState.sampleStart = now;
    storyState.nextMeter = now + 800;
    storyState.frameCount = 0;
  }
  arcTick();
  if (cinema.phase === 'idle' && !storyState.egg && !post.open && storyState.elapsedAct >= CONFIG.actDurations[storyState.act])
    go(storyState.act + 1);
  if (storyState.act === 0) {
    if (storyState.egg === 'frost') storyState.idle = storyState.storyTime - CONFIG.frostIdleMs - 1;
    tide.draw(storyState.storyTime);
    frost(storyState.storyTime);
  }
  if (storyState.act === 1 && !post.open && storyState.verseTime < CONFIG.actDurations[1]) {
    storyState.verseTime += dt * cinema.speed;
    verses(storyState.verseTime);
  }
  updateAmbience(storyState.storyTime, music.energy());
  storyState.storyFrame = requestAnimationFrame(story);
}

export { go, story };

export function bindStory() {
  resumeShow.onclick = exitEgg;
  dedication.onclick = exitEgg;
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && storyState.egg) {
        if (post.open || document.querySelector('#cinema-panel').open || !instructions.hidden) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (storyState.egg === 'letter') fold();
        else exitEgg();
      }
    },
    true
  );
  for (const kind of ['pointerdown', 'keydown', 'wheel'])
    window.addEventListener(kind, skipOpening, { once: true, capture: true, passive: true });
  for (const type of ['wheel', 'pointerup'])
    canvas.addEventListener(
      type,
      () => {
        renderState.restUntil = performance.now() + CONFIG.interactionRestMs;
      },
      { passive: true }
    );
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(storyState.storyFrame);
    storyState.storyFrame = 0;
    storyState.lastStory = performance.now();
    if (!document.hidden) storyState.storyFrame = requestAnimationFrame(story);
  });
}
