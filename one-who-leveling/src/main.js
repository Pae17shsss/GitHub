import * as THREE from 'three';
import { Game } from './game/game.js';
import { Enemy } from './game/enemy.js';
import { initAudio, sfx, suspendAudio } from './engine/audio.js';

const $ = (id) => document.getElementById(id);
let game = null;
const IN_APP = /OneWhoLevelingApp/.test(navigator.userAgent);

if (Game.hasSave()) $('btn-continue').classList.remove('hidden');

async function boot(cont) {
  initAudio(); sfx.system();
  // phones: go fullscreen + landscape when allowed (ignored silently elsewhere)
  // (the Android app is already full-screen landscape; WebView fullscreen would blank the page)
  if (!IN_APP) {
    try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch (_) {}
    try { await screen.orientation?.lock?.('landscape'); } catch (_) {}
  }
  $('title').classList.add('hidden');
  $('loading').classList.remove('hidden');
  await new Promise((r) => setTimeout(r, 30));
  try {
    game = new Game($('game'), $('opt-quality').value);
    window.__game = game; window.__THREE = THREE; // debug handles
    window.__spawn = (type, x, z, hp) => { const e = new Enemy(game, type, new THREE.Vector3(x, 0, z), { instant: true, alerted: true }); if (hp) e.hp = e.maxHp = hp; game.enemies.push(e); return e; };
  } catch (err) {
    $('loading').innerHTML = `<p style="color:#ff6d7a;padding:20px;text-align:center">Gagal memulai WebGL.<br><small>${err.message}</small></p>`;
    throw err;
  }
  $('loading').classList.add('hidden');
  game.start(cont);
}

$('btn-start').addEventListener('click', () => boot(false));
$('btn-continue').addEventListener('click', () => boot(true));

// pause when the app goes to background
function appPause(on) {
  if (on && game && !game.paused && !game.ui.dialogQueue) game.ui.onUi('pause');
  suspendAudio(on);
}
document.addEventListener('visibilitychange', () => appPause(document.hidden));
// hooks for the Android app shell
window.__appPause = appPause;
window.__appBack = () => {
  if (!game) return 'exit';
  if (game.cutscene?.active) { game.cutscene.advance(); return 'ok'; }
  if (game.ui.dialogQueue) { game.ui.advanceDialog(); return 'ok'; }
  if (game.resultsOpen) return 'ok';
  if (game.ui.openWin === 'pause') return 'exit';
  if (game.ui.openWin) { game.ui.close(); return 'ok'; }
  game.ui.onUi('pause'); return 'ok';
};
