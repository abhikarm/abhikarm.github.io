/* =====================================================================
   ripple.js: water-ripple background for the whole site
   ---------------------------------------------------------------------
   A full-screen canvas sits behind the page. It solves a damped 2D
   wave equation on a coarse grid:
       h_new = (h_left + h_right + h_up + h_down) / 2 - h_old
       h_new *= DAMPING
   A click drops a circular ripple where you clicked. The surface is
   shaded by its slope: light highlights on one side of each wave, soft
   red shadows on the other.

   Settings you can change are in SETTINGS below. To turn the effect
   off, delete the <script src="ripple.js"> line at the bottom of each
   page. Visitors who ask their system for reduced motion never see it.
   ===================================================================== */
(function () {
  const SETTINGS = {
    CELL: 4,             // size of one grid cell in screen pixels (bigger = faster, softer)
    DAMPING: 0.97,       // 0.95 = ripples die quickly, 0.99 = ripples travel far
    CLICK_STRENGTH: 500, // height of the ripple dropped by a click
    CLICK_RADIUS: 4,     // its radius, in grid cells
    SHADE: 0.006,        // how strongly slopes are drawn (bigger = more visible)
    HIGHLIGHT: [255, 255, 255], // color of lit wave faces
    SHADOW: [180, 40, 60],      // color of shaded wave faces (matches --accent)
    MAX_ALPHA: 0.22      // most opaque any pixel can get
  };

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.id = 'ripples';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');

  let W, H, cur, prev, img, running = false;

  function resize() {
    W = Math.max(8, Math.ceil(window.innerWidth / SETTINGS.CELL));
    H = Math.max(8, Math.ceil(window.innerHeight / SETTINGS.CELL));
    canvas.width = W; canvas.height = H;
    cur = new Float32Array(W * H);
    prev = new Float32Array(W * H);
    img = ctx.createImageData(W, H);
  }

  // Drop a smooth bump (cosine-shaped) centred at viewport point (px, py)
  function drop(px, py, strength, radius) {
    const cx = Math.round(px / SETTINGS.CELL), cy = Math.round(py / SETTINGS.CELL);
    const r = radius;
    for (let y = Math.max(1, cy - r); y < Math.min(H - 1, cy + r + 1); y++) {
      for (let x = Math.max(1, cx - r); x < Math.min(W - 1, cx + r + 1); x++) {
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d < 1) cur[y * W + x] += strength * 0.5 * (1 + Math.cos(Math.PI * d));
      }
    }
    start();
  }

  // One time step of the wave equation; returns the total |height| (energy proxy)
  function step() {
    let energy = 0;
    const D = SETTINGS.DAMPING;
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        let v = (cur[i - 1] + cur[i + 1] + cur[i - W] + cur[i + W]) * 0.5 - prev[i];
        v *= D;
        prev[i] = v;
        energy += v < 0 ? -v : v;
      }
    }
    const t = cur; cur = prev; prev = t;
    return energy;
  }

  // Shade by slope: light from the upper left
  function render() {
    const data = img.data, k = SETTINGS.SHADE, A = SETTINGS.MAX_ALPHA * 255;
    const [hr, hg, hb] = SETTINGS.HIGHLIGHT, [sr, sg, sb] = SETTINGS.SHADOW;
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x, p = i * 4;
        const s = ((cur[i - 1] - cur[i + 1]) + (cur[i - W] - cur[i + W])) * k;
        const a = Math.min(1, Math.abs(s)) * A;
        if (s > 0) { data[p] = hr; data[p + 1] = hg; data[p + 2] = hb; }
        else       { data[p] = sr; data[p + 1] = sg; data[p + 2] = sb; }
        data[p + 3] = a;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function frame() {
    const e = step() + step(); // two steps per frame: ripples spread faster
    render();
    if (e / (W * H) > 0.02) requestAnimationFrame(frame);
    else { running = false; cur.fill(0); prev.fill(0); render(); } // calm water: stop to save battery
  }
  function start() { if (!running) { running = true; requestAnimationFrame(frame); } }

  // ---- events ----
  window.addEventListener('pointerdown', e => drop(e.clientX, e.clientY, SETTINGS.CLICK_STRENGTH, SETTINGS.CLICK_RADIUS), { passive: true });
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 150); });

  resize();
})();
