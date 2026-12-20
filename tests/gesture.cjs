const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const classify = vm.runInNewContext(fs.readFileSync(__dirname + '/../js/gesture.js', 'utf8') + '\nclassifyHand');
function hand(count) {
  const xy = new Float32Array(42);
  xy.set([.5,.85]);
  xy.set([.49,.63],8);
  for (let i=0;i<4;i++) {
    const x=.38+i*.08;
    xy.set([x,.59,x,.46,x,.4,x,i < count ? .21 : .61],10+i*8);
  }
  return xy;
}
for (const [count, expected] of ['', 'one', 'two', 'egg', ''].entries()) {
  assert.equal(classify(hand(count)), expected);
}
const pinch = hand(1);
pinch.set(pinch.slice(16,18),8);
assert.equal(classify(pinch), '');
assert.equal(classify(new Float32Array(42)), null);
console.log('PASS gesture');
