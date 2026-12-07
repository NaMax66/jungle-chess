import test from 'node:test';
import assert from 'node:assert/strict';
import {usesPageFullscreen} from '../public/board-view.js';

test('iPad browsers use the in-page board, including desktop Mac identification',()=>{
  assert.equal(usesPageFullscreen({userAgent:'Mozilla/5.0 (iPad; CPU OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 CriOS/158.0 Mobile Safari/604.1'}),true);
  assert.equal(usesPageFullscreen({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)',platform:'MacIntel',maxTouchPoints:5}),true);
});

test('Android and desktop browsers retain their native fullscreen choice',()=>{
  assert.equal(usesPageFullscreen({userAgent:'Mozilla/5.0 (Linux; Android 16)',platform:'Linux armv8l',maxTouchPoints:5}),false);
  assert.equal(usesPageFullscreen({platform:'MacIntel',maxTouchPoints:0}),false);
  assert.equal(usesPageFullscreen({platform:'Win32',maxTouchPoints:10}),false);
});
