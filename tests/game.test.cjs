const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function boot() {
  const elements = new Map(), listeners = {}, documentListeners = {};
  function element() {
    return { textContent: '', innerHTML: '', dataset: {},
      classList: { add() {}, remove() {}, toggle() {} },
      appendChild() {}, setPointerCapture(id) { this.captured = id; },
      getContext() { return { setTransform() {} }; } };
  }
  const touch = element(); touch.dataset.key = 'left';
  const document = {
    hidden: false,
    querySelector(id) { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); },
    querySelectorAll(id) { return id === '#mobile button' ? [touch] : []; },
    createElement: element,
    addEventListener(name, fn) { documentListeners[name] = fn; },
  };
  const ctx = vm.createContext({ document, innerWidth: 390, innerHeight: 844,
    devicePixelRatio: 2, performance: { now: () => 0 }, requestAnimationFrame() {},
    addEventListener(name, fn) { listeners[name] = fn; },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../game.js'), 'utf8'), ctx);
  return { run: source => vm.runInContext(source, ctx), document, listeners, documentListeners, touch };
}
test('Fate tiers include natural 1 and natural 20 and award valid spells', () => {
  const g = boot();
  assert.equal(g.run('fateItem(1)'), 'Wild Magic');
  assert.equal(g.run('fateItem(20)'), 'Critical Surge');
  const tiers = [[2,5,['Immovable Rod','Reduce']], [6,10,['Haste','Magic Missile']],
    [11,15,['Ward','Grease','Blink']], [16,19,['Enlarge','Thunderwave']]];
  for (const [lo, hi, pool] of tiers) for (let roll=lo; roll<=hi; roll++) {
    assert.ok(pool.includes(g.run(`fateItem(${roll})`)));
  }
});
test('Ward is consumed, expires and cannot carry into a rematch', () => {
  const g = boot();
  g.run("startRace();update(4);player.item='Ward';cast()");
  assert.equal(g.run('player.item'), null);
  assert.ok(g.run('player.ward') > 0);
  g.run('update(5)');
  assert.equal(g.run('player.ward'), 0);
  g.run("player.item='Ward';cast();keys.left=1;startRace()");
  assert.equal(g.run('player.ward'), 0);
  assert.equal(g.run('Object.keys(keys).length'), 0);
});
test('practice race moves through countdown, finish and rematch', () => {
  const g = boot();
  g.run('startRace()'); assert.equal(g.run('state'), 'countdown');
  g.run('update(4)'); assert.equal(g.run('state'), 'race');
  for (let i=0; i<40; i++) g.run('update(1)');
  assert.equal(g.run('state'), 'results');
  g.run('startRace()'); assert.equal(g.run('world'), 0);
  assert.equal(g.run('raceTime'), 0);
});
test('blur and hidden tab release keyboard input; repeated cast is ignored', () => {
  const g = boot(); g.run('startRace();update(4)');
  g.listeners.keydown({ code: 'KeyA', repeat: false });
  assert.equal(g.run('keys.KeyA'), 1);
  g.listeners.blur(); assert.equal(g.run('Object.keys(keys).length'), 0);
  g.run("keys.KeyD=1;player.item='Haste'");
  g.document.hidden = true; g.documentListeners.visibilitychange();
  assert.equal(g.run('Object.keys(keys).length'), 0);
  g.listeners.keydown({ code: 'KeyE', repeat: true });
  assert.equal(g.run('player.item'), 'Haste');
  g.listeners.keydown({ code: 'KeyE', repeat: false });
  assert.equal(g.run('player.item'), null);
});
test('touch steering captures and releases its pointer', () => {
  const g = boot();
  g.touch.onpointerdown({ pointerId: 7, preventDefault() {} });
  assert.equal(g.touch.captured, 7); assert.equal(g.run('keys.left'), 1);
  g.touch.onlostpointercapture(); assert.equal(g.run('keys.left'), 0);
});
