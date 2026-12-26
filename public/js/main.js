'use strict';
(async () => {
  const $ = id => document.getElementById(id);
  const cfg = JSON.parse($('bouquet').textContent);
  const canvas = $('scene'), toggle = $('toggle');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) { $('message').textContent = 'This browser can’t draw the roses. Try opening the page in Chrome or Safari.'; return; }

  const FONT = 'Ruqaa, Georgia, serif';
  await Promise.all([document.fonts.load(`700 80px Ruqaa`, cfg.name), document.fonts.load(`700 80px Ruqaa`, cfg.nameAlt || 'ا')]).catch(() => {});

  // ---------- word atlas ----------
  const words = [cfg.name, cfg.nameAlt || cfg.name, ...cfg.words];
  const SIZE = 2048, ROW = 116;
  const atlas = document.createElement('canvas'); atlas.width = atlas.height = SIZE;
  const ax = atlas.getContext('2d');
  ax.fillStyle = '#000'; ax.fillRect(0, 0, SIZE, SIZE); ax.fillStyle = '#fff';
  ax.textBaseline = 'middle'; ax.textAlign = 'center';
  let cx = 8, cy = 8;
  const info = words.map(w => {
    ax.font = `700 100px ${FONT}`;
    let m = ax.measureText(w);
    const px = Math.min(100, 104 * 100 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent));   // fill the row
    ax.font = `700 ${px}px ${FONT}`; m = ax.measureText(w);
    const width = Math.min(Math.ceil(m.width) + 16, SIZE - 16);
    if (cx + width > SIZE - 8) { cx = 8; cy += ROW + 12; }
    // Centre the ink, so Latin and Arabic sit on the same line.
    const mid = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    ax.fillText(w, cx + width / 2, cy + ROW / 2 + mid, width);
    const r = { uv: [cx / SIZE, cy / SIZE, (cx + width) / SIZE, (cy + ROW) / SIZE], aspect: width / ROW };
    cx += width + 12;
    return r;
  });

  // ---------- where each word sits when they spell the name ----------
  const NAME_H = 0.021;
  function namePoints(count) {
    const c = document.createElement('canvas'); c.width = 900; c.height = cfg.nameAlt ? 760 : 400;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const line = (t, y, maxH) => {
      x.font = `700 100px ${FONT}`;
      x.font = `700 ${Math.min(100 * 840 / x.measureText(t).width, maxH)}px ${FONT}`;
      x.fillText(t, 450, y);
    };
    line(cfg.name, 200, 310);
    if (cfg.nameAlt) line(cfg.nameAlt, 530, 310);
    // Set the words in tight lines inside the letters, like text poured into a stencil.
    const d = x.getImageData(0, 0, c.width, c.height).data, ink = (X, y) => d[((y | 0) * c.width + (X | 0)) * 4 + 3] > 128;
    const spots = [], h = NAME_H * 450;
    for (let y = h / 2; y < c.height; y += h * 0.62) {
      for (let X = 0; X < c.width; X++) {
        if (!ink(X, y)) continue;
        let end = X; while (end < c.width && ink(end, y)) end++;
        const w = h * info[0].aspect, n = Math.max(1, Math.round((end - X) / (w * 0.62)));
        for (let i = 0; i < n; i++) spots.push([X + (i + 0.5) / n * (end - X), y]);
        X = end;
      }
    }
    // Shuffle, so words from every part of the bouquet help to spell it.
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const every = Math.max(1, count / spots.length);
    return Array.from({ length: count }, (_, i) => {
      const k = Math.floor(i / every), s = spots[k % spots.length] || [450, 200];
      return [(s[0] - 450) / 450, (c.height / 2 - s[1]) / 450, Math.floor((i - 1) / every) !== k || i === 0 ? NAME_H : 0];
    });
  }

  const g = Geometry.build(words, info);
  // Long phrases would stick out of the letters, so only short words spell the name.
  const fits = w => info[w.id].aspect <= Math.max(info[0].aspect, info[1].aspect) * 1.2;
  const slots = namePoints(g.words.filter(fits).length); let slot = 0;
  const points = g.words.map(w => fits(w) ? slots[slot++] : [...slots[slot % slots.length].slice(0, 2), 0]);

  // ---------- buffers ----------
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const loc = {};
    return { p, u: n => loc[n] ??= gl.getUniformLocation(p, n) };
  };
  const buffer = (data, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
  const layout = (sizes, first, divisor) => {
    const stride = sizes.reduce((a, b) => a + b) * 4; let off = 0;
    sizes.forEach((n, i) => {
      gl.enableVertexAttribArray(first + i); gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride, off);
      gl.vertexAttribDivisor(first + i, divisor); off += n * 4;
    });
  };
  const wordProg = program(Shaders.wordVert, Shaders.wordFrag), meshProg = program(Shaders.meshVert, Shaders.meshFrag);

  const wordVAO = gl.createVertexArray(); gl.bindVertexArray(wordVAO);
  buffer(new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5])); layout([2], 0, 0);
  buffer(new Float32Array(g.words.flatMap((w, i) => {
    return [...w.a, ...w.b, ...w.u, ...w.n, ...info[w.id].uv, w.mat, w.ao, w.tone, w.delay, ...points[i], Math.random(), w.h * info[w.id].aspect, w.h];
  }))); layout([3, 3, 3, 3, 4, 4, 4, 2], 1, 1);

  const meshVAO = gl.createVertexArray(); gl.bindVertexArray(meshVAO);
  buffer(new Float32Array(g.mesh.flatMap(m => [...m.a, ...m.b, ...m.n, m.mat, m.ao, m.tone, m.delay]))); layout([3, 3, 3, 4], 0, 0);
  buffer(new Uint32Array(g.index), gl.ELEMENT_ARRAY_BUFFER);
  gl.bindVertexArray(null);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, atlas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);

  // ---------- colours ----------
  const LEAF = ['#0c2417', '#3f8a55', '#b9e3a4'];
  const PALETTES = {   // rose, paper, ribbon, baby's breath; each shadow, middle, light
    red:   [['#3a0210', '#d3122f', '#ff9a94'], ['#4a2028', '#c99a8c', '#ffeadb'], ['#5a3208', '#d99a3c', '#ffe6a8'], ['#a08088', '#f3dcd6', '#ffffff']],
    pink:  [['#4a0a28', '#f2508c', '#ffd3e2'], ['#4b2a38', '#cfa3b2', '#fff0f3'], ['#5c1230', '#c22e5e', '#ffa6bf'], ['#a08088', '#f3dce4', '#ffffff']],
    white: [['#7d4c44', '#ffe9dc', '#ffffff'], ['#3a0c18', '#8e2a3e', '#e88f94'], ['#5a3208', '#d99a3c', '#ffe6a8'], ['#7a2030', '#e06a78', '#ffc4c2']],
    peach: [['#5a1408', '#ff7a4a', '#ffdcb8'], ['#4a2a1c', '#cfa88c', '#fff0dc'], ['#4a0a14', '#b3202f', '#ff8f86'], ['#a08878', '#f5e2d2', '#ffffff']]
  };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const flat = c => { const [rose, paper, ribbon, puff] = PALETTES[c]; return [rose, LEAF, paper, ribbon, puff].flat().flatMap(rgb); };
  let color = flat(cfg.color), target = color;
  document.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => {
    target = flat(b.dataset.set); document.body.dataset.color = b.dataset.set;
    document.querySelectorAll('[data-set]').forEach(o => o.setAttribute('aria-pressed', o === b));
  }));

  // ---------- camera ----------
  const FOV = 0.5, bursts = [];
  let W, H, aspect, dist, shiftY, yaw = -0.25, pitch = 0.42, spin = 0, zoom = 1, zoomTo = 1;
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight; aspect = W / H;
    canvas.width = W * dpr; canvas.height = H * dpr;
    const top = document.querySelector('header').getBoundingClientRect().bottom;
    const bottom = document.querySelector('footer').getBoundingClientRect().top;
    const room = Math.max(0.4, (bottom - top) / H), t = Math.tan(FOV / 2);
    dist = Math.max(4.0 / (2 * t * room), 3.3 / (2 * t * aspect)) + 0.6;
    shiftY = 1 - (top + bottom) / H;        // centre of the free space, in clip units
  }
  new ResizeObserver(resize).observe(canvas); resize();
  document.fonts.ready.then(resize);

  let view, proj;
  function camera() {
    const d = dist / zoom, near = 0.1, far = 60, f = 1 / Math.tan(FOV / 2);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const oy = 0.42 * (1 - 0.55 * Math.min(1, (zoom - 1) / 1.5)) ;   // look higher, at the roses, when zoomed in
    view = [cy, sy * sp, -sy * cp, 0, 0, cp, sp, 0, sy, -cy * sp, cy * cp, 0, 0, oy * cp, oy * sp - d, 1];
    if (zoom > 1) view[13] -= Math.min(2, zoom - 1) * 0.22;
    proj = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, -shiftY / zoom, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
    return d;
  }
  const closest = () => dist / 2.35;       // near enough to read a single petal
  const project = p => {
    const v = [0, 1, 2].map(i => view[i] * p[0] + view[i + 4] * p[1] + view[i + 8] * p[2] + view[i + 12]);
    return { x: (proj[0] * v[0] / -v[2] + 1) / 2 * W, y: (1 - (proj[5] * v[1] + proj[9] * v[2]) / -v[2]) / 2 * H, z: -v[2] };
  };

  // ---------- touch: drag to turn, pinch or scroll to read, tap a rose ----------
  const fingers = new Map(); let moved = 0, pinch = 0;
  const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 1) moved = 0; if (fingers.size === 2) { pinch = gap() / zoomTo; moved = 99; }
  });
  canvas.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId); if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (fingers.size === 2) zoomTo = Math.min(closest(), Math.max(1, gap() / pinch));
    else if (fingers.size === 1) { yaw += dx * 0.007 / zoom; spin = dx * 0.007 / zoom; pitch = Math.min(1.25, Math.max(-0.1, pitch + dy * 0.005 / zoom)); }
  });
  const lift = e => {
    if (!fingers.delete(e.pointerId) || e.type !== 'pointerup' || moved > 8 || P < 0.95) return;
    const box = canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    const hit = g.roses.map(r => ({ r, s: project(r.c) }))
      .filter(h => Math.hypot(h.s.x - x, h.s.y - y) < h.r.r * H / (2 * Math.tan(FOV / 2) * h.s.z) * 1.1)
      .sort((a, b) => a.s.z - b.s.z)[0];
    if (hit) { bursts.unshift({ c: hit.r.c, t: clock }); bursts.length = Math.min(4, bursts.length); }
  };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoomTo = Math.min(closest(), Math.max(1, zoomTo * Math.exp(-e.deltaY * 0.0015))); }, { passive: false });

  // ---------- timeline: scattered words -> her name -> bouquet ----------
  let clock = 0, form = calm ? 1 : 0, P = calm ? 1 : 0, goal = 1, wait = calm ? 0 : 3.6;
  toggle.addEventListener('click', () => {
    goal = wait > 0 || goal ? 0 : 1; if (wait > 0) goal = 1;
    wait = 0; zoomTo = 1; toggle.textContent = goal ? 'وريني سميتي' : 'وريني الورد';
    if (calm) P = goal;
  });

  function step(dt) {
    clock += dt; form = Math.min(1, form + dt / 2.2); wait -= dt;
    if (wait <= 0) P = goal ? Math.min(1, P + dt / 7) : Math.max(0, P - dt / 3.2);
    zoom += (zoomTo - zoom) * Math.min(1, dt * 8);
    if (!fingers.size) { yaw += spin * dt * 60; spin *= Math.exp(-dt * 3); if (!calm) yaw += dt * 0.1 / (zoom * zoom); }
    document.body.classList.toggle('near', zoomTo > 1.25);
    color = color.map((c, i) => c + (target[i] - c) * Math.min(1, dt * 3));
  }
  function draw() {
    const d = camera(), t = Math.tan(FOV / 2);
    const morph = Math.min(1, P / 0.6), bloom = Math.max(0, (P - 0.42) / 0.58);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    for (const q of [meshProg, wordProg]) {
      gl.useProgram(q.p);
      gl.uniformMatrix4fv(q.u('uProj'), false, proj); gl.uniformMatrix4fv(q.u('uView'), false, view);
      gl.uniform1f(q.u('uTime'), calm ? 0 : clock); gl.uniform1f(q.u('uMorph'), morph); gl.uniform1f(q.u('uBloom'), bloom);
      gl.uniform3fv(q.u('uPal'), color);
      if (q === meshProg) {
        if (morph < 0.36) continue;
        gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(meshVAO);
        gl.drawElements(gl.TRIANGLES, g.index.length, gl.UNSIGNED_INT, 0);
      } else {
        gl.uniform1f(q.u('uForm'), form); gl.uniform1f(q.u('uDist'), d);
        gl.uniform2f(q.u('uHalf'), d * t * aspect, d * t);
        gl.uniform1f(q.u('uNameScale'), Math.min(d * t * aspect * 0.92, d * t * 0.62)); gl.uniform1f(q.u('uNameY'), 0);
        const b = new Float32Array(16).fill(99);
        bursts.forEach((x, i) => b.set([...x.c, clock - x.t], i * 4));
        gl.uniform4fv(q.u('uBurst'), b);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(wordVAO);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.words.length);
        gl.depthMask(true);
      }
    }
  }
  canvas.addEventListener('webglcontextlost', () => location.reload());

  let last = 0, paused = false;
  const frame = now => {
    if (!paused) { step(Math.min(0.05, (now - last) / 1000 || 0)); draw(); }
    last = now; requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // For screenshots: bouquet.at(seconds) steps to a moment and holds it there.
  window.bouquet = {
    count: g.words.length, triangles: g.index.length / 3,
    at(seconds, o = {}) {
      paused = true; while (clock < seconds) step(0.05);
      if (o.zoom) zoom = zoomTo = o.zoom; if (o.yaw !== undefined) yaw = o.yaw; if (o.pitch !== undefined) pitch = o.pitch;
      if (o.color) color = target = flat(o.color);
      draw(); gl.finish();
    }
  };
})();
