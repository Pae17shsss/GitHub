import * as THREE from 'three';
import { Game } from './game/game.js';
import { Enemy } from './game/enemy.js';
import { initAudio, sfx } from './engine/audio.js';

const $ = (id) => document.getElementById(id);
let game = null;

if (Game.hasSave()) $('btn-continue').classList.remove('hidden');

async function boot(cont) {
  initAudio(); sfx.system();
  // phones: go fullscreen + landscape when allowed (ignored silently elsewhere)
  try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch (_) {}
  try { await screen.orientation?.lock?.('landscape'); } catch (_) {}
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
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && !game.paused && !game.ui.dialogQueue) game.ui.onUi('pause');
});
