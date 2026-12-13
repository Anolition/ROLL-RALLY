import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {TRACKS} from '../src/audio.js';

test('each course score has its own key, mode, progressions and drum kit', () => {
  const sig = Object.values(TRACKS).map((t) => `${t.key}-${t.mode}-${t.progA.join('')}`);
  assert.equal(new Set(sig).size, Object.keys(TRACKS).length);
  for (const t of Object.values(TRACKS)) {
    assert.equal(t.progA.length, 8);
    assert.equal(t.progB.length, 8);
    for (const pat of Object.values(t.drums)) assert.equal(pat.length, 16, 'drum patterns are one bar of 16ths');
  }
});

test('the app feeds race state to the audio engine and pausing muffles instead of switching songs', async () => {
  const app = await readFile('src/app.js', 'utf8');
  assert.match(app, /audio\.update\?\.\(race\.player, race\)/);
  assert.match(app, /audio\.setPaused/);
  assert.match(app, /audio\.newRace\?\.\(\)/);
});
