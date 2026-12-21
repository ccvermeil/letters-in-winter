import { canvas } from './elements.js';

const gl = canvas.getContext('webgl', {
  alpha: true,
  premultipliedAlpha: true,
  antialias: false,
  depth: false,
  stencil: false,
  preserveDrawingBuffer: false
});

export { gl };
