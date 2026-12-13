const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

function setup() {
  const source = readFileSync(join(__dirname, '../index.html'), 'utf8').split('<script>')[1].split('</script>')[0];
  const events = {};
  const frames = new Map();
  let next = 0;
  const noop = () => ({addColorStop() {}});
  const canvas = new Proxy({}, {get: () => noop});
  const element = {getContext: () => canvas, classList: {add: noop, remove: noop}, style: {}, addEventListener: noop};
  const context = vm.createContext({
    document: {getElementById: () => element},
    window: {addEventListener: (name, fn) => events[name] = fn, innerWidth: 1200, innerHeight: 800},
    requestAnimationFrame(fn) { frames.set(++next, fn); return next; },
    cancelAnimationFrame(id) { frames.delete(id); },
  });
  vm.runInContext(source, context);
  return {
    start: () => context.startGame(),
    space: (repeat = false) => {
      let prevented = false;
      events.keydown({code: 'Space', repeat, preventDefault: () => prevented = true});
      return prevented;
    },
    isPaused: () => vm.runInContext('paused', context),
    frames,
  };
}

test('holding Space pauses exactly once and leaves no active animation', () => {
  const game = setup();
  game.start();
  game.space();
  game.space(true);
  assert.equal(game.isPaused(), true);
  assert.equal(game.frames.size, 0);
});

test('rapid pause and resume before repaint keep a single animation loop', () => {
  const game = setup();
  game.start();
  game.space();
  game.space();
  assert.equal(game.isPaused(), false);
  assert.equal(game.frames.size, 1);
});

test('Space remains available for focused menu buttons', () => {
  assert.equal(setup().space(), false);
});
