export class Joystick {
  constructor(el) {
    this.el = el;
    this.knob = el.querySelector('.stick-knob');
    this.active = false;
    this.pointerId = null;
    this.vector = { x: 0, y: 0 };
    this.centerX = 0;
    this.centerY = 0;
    this.maxRadius = 60;

    this._onDown = this._onDown.bind(this);
    this._onMove = this._onMove.bind(this);
    this._onUp = this._onUp.bind(this);

    el.addEventListener('pointerdown', this._onDown);
    el.addEventListener('pointermove', this._onMove);
    el.addEventListener('pointerup', this._onUp);
    el.addEventListener('pointercancel', this._onUp);
    el.addEventListener('pointerleave', this._onUp);
  }

  _onDown(e) {
    e.preventDefault();
    if (this.active) return;
    this.active = true;
    this.pointerId = e.pointerId;

    const rect = this.el.getBoundingClientRect();
    this.centerX = rect.left + rect.width / 2;
    this.centerY = rect.top + rect.height / 2;
    this.maxRadius = rect.width * 0.35;

    try { this.el.setPointerCapture(e.pointerId); } catch (_) { }
    this._update(e.clientX, e.clientY);
  }

  _onMove(e) {
    if (!this.active || e.pointerId !== this.pointerId) return;
    e.preventDefault();
    this._update(e.clientX, e.clientY);
  }

  _onUp(e) {
    if (e.pointerId !== this.pointerId) return;
    this.active = false;
    this.pointerId = null;
    this.vector.x = 0;
    this.vector.y = 0;
    this.knob.style.transform = 'translate(-50%, -50%)';
  }

  _update(cx, cy) {
    let dx = cx - this.centerX;
    let dy = cy - this.centerY;
    const dist = Math.hypot(dx, dy);
    if (dist > this.maxRadius) {
      dx = (dx / dist) * this.maxRadius;
      dy = (dy / dist) * this.maxRadius;
    }
    this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    this.vector.x = dx / this.maxRadius;
    this.vector.y = dy / this.maxRadius;
  }
}

// Keyboard fallback for desktop
export class KeyboardInput {
  constructor() {
    this.keys = new Set();
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  getVector(keys) {
    let x = 0, y = 0;
    for (const k of keys) {
      if (!this.keys.has(k)) continue;
      if (k === 'KeyA' || k === 'ArrowLeft') x -= 1;
      if (k === 'KeyD' || k === 'ArrowRight') x += 1;
      if (k === 'KeyW' || k === 'ArrowUp') y -= 1;
      if (k === 'KeyS' || k === 'ArrowDown') y += 1;
    }
    return {
      x: Math.max(-1, Math.min(1, x)),
      y: Math.max(-1, Math.min(1, y)),
    };
  }
}

export function applyDeadzone(v, dz = 0.12) {
  const mag = Math.hypot(v.x, v.y);
  if (mag < dz) return { x: 0, y: 0 };
  // Rescale so values feel smooth after deadzone
  const s = (mag - dz) / (1 - dz) / mag;
  return { x: v.x * s, y: v.y * s };
}
