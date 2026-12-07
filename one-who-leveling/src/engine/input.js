// Touch-first input: floating joystick (left), camera drag (right), action buttons.
// Keyboard fallback exists only for development testing.
export class Input {
  constructor() {
    this.move = { x: 0, y: 0 };      // x = right, y = forward, length 0..1
    this.cam = { x: 0, y: 0 };       // accumulated drag delta (px) since last read
    this.held = new Set();
    this.queue = [];                  // actions pressed this frame
    this.enabled = false;
    this.joyId = null; this.camId = null;
    this.joyOrigin = { x: 0, y: 0 };
    this.keys = new Set();
    this.btnPointers = new Map();     // pointerId -> {action, el}

    this.joyBase = document.getElementById('joy-base');
    this.joyKnob = document.getElementById('joy-knob');

    window.addEventListener('pointerdown', (e) => this.onDown(e), { passive: false });
    window.addEventListener('pointermove', (e) => this.onMove(e), { passive: false });
    window.addEventListener('pointerup', (e) => this.onUp(e));
    window.addEventListener('pointercancel', (e) => this.onUp(e));
    window.addEventListener('touchmove', (e) => { if (this.enabled) e.preventDefault(); }, { passive: false });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.reset());
  }

  reset() {
    this.move.x = this.move.y = 0; this.held.clear(); this.queue.length = 0; this.keys.clear();
    this.joyId = this.camId = null; this.joyBase.classList.add('hidden');
    for (const { el } of this.btnPointers.values()) el.classList.remove('down');
    this.btnPointers.clear();
  }

  joyRadius() { return Math.min(window.innerWidth, window.innerHeight) * 0.13; }

  onDown(e) {
    if (!this.enabled) return;
    const btn = e.target.closest && e.target.closest('.act');
    if (btn) {
      e.preventDefault();
      const a = btn.dataset.act;
      this.btnPointers.set(e.pointerId, { action: a, el: btn });
      btn.classList.add('down');
      this.held.add(a); this.queue.push(a);
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      return;
    }
    if (e.target.closest && e.target.closest('button, select, #window, #dialog')) return;
    if (e.clientX < window.innerWidth * 0.42 && this.joyId === null) {
      this.joyId = e.pointerId;
      this.joyOrigin.x = e.clientX; this.joyOrigin.y = e.clientY;
      this.joyBase.style.left = e.clientX + 'px'; this.joyBase.style.top = e.clientY + 'px';
      this.joyBase.classList.remove('hidden');
      this.joyKnob.style.transform = 'translate(0,0)';
    } else if (this.camId === null) {
      this.camId = e.pointerId; this.camLast = { x: e.clientX, y: e.clientY };
    }
  }

  onMove(e) {
    if (e.pointerId === this.joyId) {
      e.preventDefault();
      let dx = e.clientX - this.joyOrigin.x, dy = e.clientY - this.joyOrigin.y;
      const r = this.joyRadius(), len = Math.hypot(dx, dy);
      if (len > r) { // drag the base along so the stick never feels "stuck"
        const k = (len - r) / len;
        this.joyOrigin.x += dx * k; this.joyOrigin.y += dy * k;
        this.joyBase.style.left = this.joyOrigin.x + 'px'; this.joyBase.style.top = this.joyOrigin.y + 'px';
        dx *= 1 - k; dy *= 1 - k;
      }
      this.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      let mx = dx / r, my = -dy / r;
      const m = Math.hypot(mx, my);
      if (m < 0.12) { mx = my = 0; } // dead zone
      this.move.x = mx; this.move.y = my;
    } else if (e.pointerId === this.camId) {
      this.cam.x += e.clientX - this.camLast.x; this.cam.y += e.clientY - this.camLast.y;
      this.camLast.x = e.clientX; this.camLast.y = e.clientY;
    }
  }

  onUp(e) {
    const b = this.btnPointers.get(e.pointerId);
    if (b) {
      b.el.classList.remove('down');
      this.btnPointers.delete(e.pointerId);
      if (![...this.btnPointers.values()].some((v) => v.action === b.action)) this.held.delete(b.action);
    }
    if (e.pointerId === this.joyId) {
      this.joyId = null; this.move.x = this.move.y = 0; this.joyBase.classList.add('hidden');
    }
    if (e.pointerId === this.camId) this.camId = null;
  }

  onKey(e, down) {
    if (!this.enabled) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    const map = { f: 'talk', j: 'attack', k: 'dodge', ' ': 'jump', l: 'parry', u: 'skill0', i: 'skill1', o: 'skill2', p: 'skill3', h: 'potion', m: 'mpot', 1: 'skill0', 2: 'skill1', 3: 'skill2', 4: 'skill3' };
    if (map[k]) {
      e.preventDefault();
      if (down && !this.keys.has(k)) { this.queue.push(map[k]); this.held.add(map[k]); }
      if (!down) this.held.delete(map[k]);
    }
    if (down) this.keys.add(k); else this.keys.delete(k);
    if (this.joyId === null) {
      const x = (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) - (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0);
      const y = (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) - (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0);
      const l = Math.hypot(x, y) || 1; this.move.x = x / l; this.move.y = y / l;
    }
    if (k === 'q' && down) this.cam.x -= 60;
    if (k === 'e' && down) this.cam.x += 60;
  }

  consume(action) {
    const i = this.queue.indexOf(action);
    if (i >= 0) { this.queue.splice(i, 1); return true; }
    return false;
  }
  takeCam() { const c = { x: this.cam.x, y: this.cam.y }; this.cam.x = this.cam.y = 0; return c; }
  endFrame() { this.queue.length = 0; }
}
