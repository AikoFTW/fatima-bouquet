'use strict';
(async () => {
  const $ = id => document.getElementById(id);
  const gift = JSON.parse($('gift').textContent), canvas = $('scene');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) {                                   // very old phone: skip to the card
    $('open').remove(); $('card').style.visibility = 'visible'; return;
  }
  const FONT = 'Messiri, Tahoma, sans-serif';
  await Promise.all([document.fonts.load('700 80px Messiri', gift.name), document.fonts.load('700 80px Ruqaa', gift.name)]).catch(() => {});

  // ---------- word atlas ----------
  const words = [gift.name, ...gift.words];
  const atlas = document.createElement('canvas'); atlas.width = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)); atlas.height = 2048;
  const ax = atlas.getContext('2d'), ROW = 150;
  ax.fillStyle = '#000'; ax.fillRect(0, 0, atlas.width, atlas.height); ax.fillStyle = '#fff'; ax.textBaseline = 'alphabetic'; ax.textAlign = 'center';
  let cx = 12, cy = 12;
  const info = words.map(w => {
    ax.font = `700 100px ${FONT}`;
    let m = ax.measureText(w);
    const px = Math.min(122, 134 * 100 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent));
    ax.font = `700 ${px}px ${FONT}`; m = ax.measureText(w);
    const width = Math.min(Math.ceil(m.width) + 24, atlas.width - 24);
    if (cx + width > atlas.width - 12) { cx = 12; cy += ROW + 16; }
    ax.fillText(w, cx + width / 2, cy + ROW / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, width);
    const r = { uv: [cx / atlas.width, cy / atlas.height, (cx + width) / atlas.width, (cy + ROW) / atlas.height], aspect: width / ROW };
    cx += width + 16; return r;
  });

  // ---------- where each word sits when they spell her name ----------
  const NAME_H = 0.036;
  function namePoints(count) {
    const c = document.createElement('canvas'); c.width = 900; c.height = 700;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.textAlign = 'center'; x.font = `700 100px ${FONT}`;
    let m = x.measureText(gift.name);
    const size = 100 * Math.min(860 / m.width, 620 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent));
    x.font = `700 ${size}px ${FONT}`; m = x.measureText(gift.name);
    x.fillText(gift.name, 450, 350 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    const d = x.getImageData(0, 0, 900, 700).data, ink = (X, y) => d[((y | 0) * 900 + X) * 4 + 3] > 128;
    const spots = [], h = NAME_H * 450;
    for (let y = h / 2; y < 700; y += h * 0.52) for (let X = 0; X < 900; X++) {
      if (!ink(X, y)) continue;
      let end = X; while (end < 900 && ink(end, y)) end++;
      const n = Math.max(1, Math.round((end - X) / (h * info[0].aspect * 0.5)));
      for (let i = 0; i < n; i++) spots.push([X + (i + 0.5) / n * (end - X), y]);
      X = end;
    }
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [spots[i], spots[j]] = [spots[j], spots[i]]; }
    return Array.from({ length: count }, (_, i) => { const s = spots[i % (spots.length || 1)] || [450, 350]; return [(s[0] - 450) / 450, (350 - s[1]) / 450, i < spots.length ? NAME_H : 0]; });
  }

  // ---------- GPU setup ----------
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const loc = {}, u = n => loc[n] ??= gl.getUniformLocation(p, n);
    return { use: () => gl.useProgram(p), f: (n, ...v) => gl['uniform' + v.length + 'f'](u(n), ...v), m: (n, v) => gl.uniformMatrix4fv(u(n), false, v) };
  };
  const buffer = (data, target = gl.ARRAY_BUFFER) => { gl.bindBuffer(target, gl.createBuffer()); gl.bufferData(target, data, gl.STATIC_DRAW); };
  const layout = (sizes, first, divisor) => {
    const stride = sizes.reduce((a, b) => a + b) * 4; let off = 0;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(first + i); gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(first + i, divisor); off += n * 4; });
  };
  const pack = (list, size, write) => { const out = new Float32Array(list.length * size); list.forEach((x, i) => out.set(write(x, i), i * size)); return out; };
  const vao = fn => { const v = gl.createVertexArray(); gl.bindVertexArray(v); fn(); gl.bindVertexArray(null); return v; };
  const quad = () => { buffer(new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5])); layout([2], 0, 0); };
  const meshOf = ({ mesh, index }) => ({ count: index.length, vao: vao(() => {
    buffer(pack(mesh, 15, m => [...m.a, ...m.b, ...m.n, m.mat, m.ao, m.tone, m.delay, m.s, m.v])); layout([3, 3, 3, 4, 2], 0, 0);
    buffer(new Uint32Array(index), gl.ELEMENT_ARRAY_BUFFER);
  }) });

  const S = Shaders, meshP = program(S.meshVert, S.meshFrag), wordP = program(S.wordVert, S.wordFrag), lightP = program(S.lightVert, S.lightFrag), spotP = program(S.spotVert, S.spotFrag);
  const g = Geometry.build(words, info), B = Geometry.box(), bouquet = meshOf(g);
  const part = Object.fromEntries(Object.entries(B.parts).map(([k, v]) => [k, meshOf(v)]));

  const fits = w => info[w.id].aspect <= info[0].aspect * 1.25;     // short words spell the name
  const slots = namePoints(g.words.filter(fits).length); let slot = 0;
  const wordVAO = vao(() => {
    quad();
    buffer(pack(g.words, 26, w => {
      const at = fits(w) ? slots[slot++] : [slots[slot % slots.length][0], slots[slot % slots.length][1], 0];
      return [...w.a, ...w.b, ...w.u, ...w.n, ...info[w.id].uv, w.mat, w.ao, w.tone, w.delay, ...at, Math.random(), w.h * info[w.id].aspect, w.h];
    })); layout([3, 3, 3, 3, 4, 4, 4, 2], 1, 1);
  });
  const quadVAO = vao(quad), BOKEH = 26, SPARKS = 70;
  const lightVAO = vao(() => {
    quad();
    buffer(pack(Array.from({ length: BOKEH + SPARKS }), 8, (_, i) => [Math.random(), Math.random(), 0, Math.random(), ...(i % 3 ? [1, .66, .34] : [1, .36, .36]), i < BOKEH ? 1 : 0]));
    layout([4, 4], 1, 1);
  });
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, atlas); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  atlas.width = atlas.height = 0;

  // ---------- camera ----------
  const FOV = 0.5, TAN = Math.tan(FOV / 2), HOME = { x: 0, y: -0.5, z: 0 };
  let W, H, aspect, home, shiftY = 0, dpr = Math.min(devicePixelRatio || 1, 2), view, proj;
  const cam = { yaw: -0.5, pitch: 0.36, zoom: 1, ...HOME };         // zoom: 1 = whole bouquet
  function resize() {
    W = canvas.clientWidth; H = canvas.clientHeight; aspect = W / H;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const top = $('title').getBoundingClientRect().bottom, bottom = H - $('foot').offsetHeight - 16, room = Math.max(0.35, (bottom - top) / H);
    home = Math.max(4.05 / (2 * TAN * room), 3.3 / (2 * TAN * aspect)) + 0.6;
    shiftY = 1 - (top + bottom) / H;
  }
  new ResizeObserver(resize).observe(canvas); resize();
  const dist = () => home / cam.zoom;
  function camera() {
    const d = dist(), near = 0.08, far = 60, f = 1 / TAN, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const r = [cy, sy * sp, -sy * cp, 0, cp, sp, sy, -cy * sp, cy * cp];
    view = [r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, 0, 0, 0, 1];
    for (let i = 0; i < 3; i++) view[12 + i] = -(view[i] * cam.x + view[4 + i] * cam.y + view[8 + i] * cam.z) - (i === 2 ? d : 0);
    proj = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, -shiftY, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0];
    return d;
  }
  const toView = p => [0, 1, 2].map(i => view[i] * p[0] + view[i + 4] * p[1] + view[i + 8] * p[2] + view[i + 12]);
  const project = p => { const v = toView(p); return { x: (proj[0] * v[0] / -v[2] + 1) / 2 * W, y: (1 - (proj[5] * v[1] + proj[9] * v[2]) / -v[2]) / 2 * H, z: -v[2] }; };

  // ---------- the gift opening, one GSAP timeline ----------
  const s = { form: 0, morph: 0, grow: 0, bloom: 0, lid: 0, tip: 0, bow: 1, fold: 0, sink: 0, squash: 0, glow: 0, spark: 0, petals: 0 };
  let opened = false, ready = false, clock = 0, focus = null;
  gsap.ticker.lagSmoothing(200, 33);
  gsap.from('#open', { y: 40, opacity: 0, duration: 0.9, delay: 0.4, ease: 'power3.out' });
  gsap.fromTo('#title', { opacity: 0 }, { opacity: 1, duration: 1.2 });
  const pulse = gsap.to('#open', { scale: 1.05, duration: 0.9, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: 1.6 });

  const tl = gsap.timeline({ paused: true, onComplete: () => { ready = true; } })
    .to('#open', { scale: 0.8, opacity: 0, duration: 0.35, ease: 'back.in(2)' }, 0)
    .set('#open', { visibility: 'hidden' })
    .to(s, { squash: 1, duration: 0.3, ease: 'power2.out' }, 0)
    .to(s, { squash: 0, duration: 0.7, ease: 'elastic.out(1.1,.4)' }, 0.3)
    .to(s, { bow: 0, duration: 0.55, ease: 'back.in(1.6)' }, 0.35)
    .to(s, { lid: 1, duration: 1.5, ease: 'power2.in' }, 0.8)
    .to(s, { tip: 1, duration: 1.5, ease: 'power1.in' }, 0.8)
    .to('#title', { opacity: 0, duration: 0.4 }, 0.5)
    .to('#title', { opacity: 1, duration: 1.2 }, 6.5)
    .to(s, { glow: 1, duration: 0.9, ease: 'power2.out' }, 0.95)
    .to(s, { spark: 1.4, duration: 1 }, 1)
    .to(s, { form: 1, duration: 2.3, ease: 'power1.inOut' }, 1.15)
    .to(s, { fold: 1, duration: 1.3, ease: 'bounce.out' }, 2.3)
    .to(s, { glow: 0.35, duration: 2 }, 2.4)
    .to(cam, { yaw: 0, duration: 4.2, ease: 'sine.inOut' }, 0)
    .to(s, { sink: 1, duration: 1.4, ease: 'power2.in' }, 5)
    .to(s, { morph: 1, duration: 3.4, ease: 'power1.inOut' }, 5)
    .to(s, { grow: 1, duration: 2.3, ease: 'power3.out' }, 6)
    .to(s, { bloom: 1, duration: 5, ease: 'power1.inOut' }, 6.7)
    .to(cam, { yaw: 1.1, duration: 6.5, ease: 'sine.inOut' }, 5.2)
    .to(s, { glow: 0, spark: 0.35, duration: 3 }, 7)
    .set(s, { petals: 1 }, 8.5)
    .fromTo('#card', { autoAlpha: 0, y: 70 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'back.out(1.3)' }, 9.6)
    .fromTo('#hint', { autoAlpha: 0 }, { autoAlpha: 1, duration: 1 }, 10.8);
  function open() {
    if (opened) return; opened = true; pulse.kill();
    if (calm) tl.progress(1); else tl.play();
  }
  $('open').addEventListener('click', open);

  // ---------- each rose has its own message ----------
  const say = (text, near) => gsap.timeline()
    .to('#words', { opacity: 0, y: -8, duration: 0.18, ease: 'power1.in' })
    .add(() => { $('line').textContent = text; document.body.classList.toggle('near', near); $('back').tabIndex = near ? 0 : -1; })
    .fromTo('#words', { y: 10 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' });
  const glide = (to, time) => gsap.to(cam, { ...to, duration: calm ? 0 : time, ease: 'power3.inOut', overwrite: true });
  function visit(i) {
    const r = g.roses[i]; focus = i; spin = 0;
    let yaw = Math.atan2(-r.d[0], r.d[2]); yaw += Math.round((cam.yaw - yaw) / (2 * Math.PI)) * 2 * Math.PI;
    if (Math.hypot(r.d[0], r.d[2]) < 0.1) yaw = cam.yaw;
    const d = Math.max(r.r * 1.12 / (TAN * aspect), r.r * 2.5 / (2 * TAN * 0.62));
    glide({ yaw, pitch: Math.min(1.12, Math.max(0.22, Math.asin(r.d[1]) + 0.06)), zoom: home / (d + 0.25), x: r.c[0], y: r.c[1], z: r.c[2] }, 1.5);
    if (gift.roses.length) say(gift.roses[i % gift.roses.length], true);
  }
  function leave() {
    if (focus === null && cam.zoom < 1.02) return;
    if (focus !== null) say(gift.message, false);
    focus = null; glide({ zoom: 1, pitch: 0.36, ...HOME }, 1.3);
  }
  $('back').addEventListener('click', leave);
  addEventListener('keydown', e => { if (e.key === 'Escape') leave(); });

  // ---------- touch ----------
  const fingers = new Map(); let moved = 0, pinch = 0, spin = 0;
  const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const zoomTo = z => {
    const most = focus === null ? home / 2.7 : home / 0.95;
    cam.zoom = Math.min(most, Math.max(1, z));
  };
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ready) { gsap.killTweensOf(cam); spin = 0; }
    if (fingers.size === 1) moved = 0; else if (fingers.size === 2) { pinch = gap() / cam.zoom; moved = 99; }
  });
  canvas.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId); if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (!ready || moved < 6) return;
    if (fingers.size === 2) zoomTo(gap() / pinch);
    else if (fingers.size === 1) { const k = 0.007 / Math.sqrt(cam.zoom); cam.yaw += dx * k; spin = dx * k; cam.pitch = Math.min(1.25, Math.max(-0.05, cam.pitch + dy * k * 0.8)); }
  });
  const lift = e => {
    if (!fingers.delete(e.pointerId) || e.type !== 'pointerup' || moved > 8) return;
    if (!opened) return open();
    if (!ready) return;
    camera();
    const hit = g.roses.map((r, i) => ({ i, r, s: project(r.c), out: toView(r.c.map((v, k) => v + r.d[k]))[2] - toView(r.c)[2] }))
      .filter(h => h.out > -0.35 && Math.hypot(h.s.x - e.offsetX, h.s.y - e.offsetY) < h.r.r * H / (2 * TAN * h.s.z) * 1.1).sort((a, b) => a.s.z - b.s.z)[0];
    if (hit && hit.i !== focus) visit(hit.i); else if (!hit) leave();
  };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (ready) { gsap.killTweensOf(cam); zoomTo(cam.zoom * Math.exp(-e.deltaY * 0.0015)); } }, { passive: false });

  // ---------- drawing ----------
  const mat = ({ x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1 }) => {      // T * Ry * Rx * Rz * S
    const a = Math.cos(ry), b = Math.sin(ry), c = Math.cos(rx), d = Math.sin(rx), e = Math.cos(rz), f = Math.sin(rz);
    return [(a * e + b * d * f) * sx, c * f * sx, (-b * e + a * d * f) * sx, 0, (-a * f + b * d * e) * sy, c * e * sy, (b * f + a * d * e) * sy, 0, b * c * sz, -d * sz, a * c * sz, 0, x, y, z, 1];
  };
  const solid = (p, m) => { meshP.m('uModel', m); gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_INT, 0); };
  const FALL = Array.from({ length: 16 }, () => Array.from({ length: 5 }, Math.random));
  const spot = (at, size, tint, flat, add) => { spotP.f('uAt', ...at); spotP.f('uSize', ...size); spotP.f('uTint', ...tint); spotP.f('uFlat', flat); spotP.f('uAdd', add); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

  function draw() {
    const d = camera(), t = calm ? 0 : clock, half = [d * TAN * aspect, d * TAN], far = home * 1.5;
    const base = -1.5 - s.sink * 7, bob = opened ? 0 : Math.sin(t * 1.6) * 0.03, sq = 1 - s.squash * 0.09, wide = 1 + s.squash * 0.045, showBox = s.sink < 1;
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.BLEND); gl.disable(gl.DEPTH_TEST);

    const lights = (first, count, depth) => {      // instances are split by re-pointing, so bokeh stays behind and sparkles in front
      lightP.use(); lightP.m('uProj', proj); lightP.f('uTime', t); lightP.f('uDist', depth); lightP.f('uSpark', s.spark * 0.6); lightP.f('uHalf', depth * TAN * aspect, depth * TAN);
      gl.bindVertexArray(lightVAO); gl.bindBuffer(gl.ARRAY_BUFFER, lightVAO.data ??= gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING));
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, first * 32); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, first * 32 + 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    };
    lights(0, BOKEH, far);
    spotP.use(); spotP.m('uProj', proj); spotP.m('uView', view); gl.bindVertexArray(quadVAO);
    if (showBox) { spot([0, base - 0.1, 0], [2.2, 2.2], [0.05, 0, 0.01, 0.95], 1, 0); }
    if (s.glow > 0) spot([0, -0.6, 0], [4.2, 4.2], [1, 0.55, 0.22, s.glow * 0.7], 0, 1);

    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    meshP.use(); meshP.m('uProj', proj); meshP.m('uView', view); meshP.f('uTime', t); meshP.f('uBloom', s.bloom); meshP.f('uGrow', s.grow);
    if (showBox) {
      meshP.f('uSolid', 1); meshP.f('uFlash', s.glow * 0.25);
      solid(part.floor, mat({ y: base }));
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2, h = B.HALF * wide;
        solid(part.wall, mat({ x: Math.sin(a) * h, y: base + bob * 0, z: Math.cos(a) * h, ry: a, rx: s.fold * (Math.PI / 2 - 0.02), sx: wide, sy: sq }));
      }
      if (s.lid < 1) {
        const lid = { y: base + B.TALL * sq + 0.05 + bob * 0.4 + s.lid * 9, x: s.lid * 1.2, rz: -s.tip * 1.5, rx: s.tip * 0.7 };
        solid(part.lid, mat(lid));
        if (s.bow > 0.01) solid(part.bow, mat({ ...lid, y: lid.y + 0.04, sx: s.bow * 0.86, sz: s.bow * 0.86, sy: s.bow * 0.86 * (1 + Math.sin(t * 2.2) * 0.015) }));
      }
    }
    meshP.f('uFlash', 0);
    if (s.petals) {
      meshP.f('uSolid', 1);
      FALL.forEach(([a, b, c, e, f], i) => {
        const fall = (clock * (0.035 + 0.03 * b) + a) % 1, r = 1.7 + c * 1.5, q = f * 6.28 + clock * 0.12;
        const grow = Math.min(1, fall * 8, (1 - fall) * 8);
        solid(part.petal, mat({ x: Math.cos(q) * r + Math.sin(clock * 0.8 + i) * 0.2, y: 2.4 - fall * 5.4, z: Math.sin(q) * r, ry: clock * (0.4 + e) + i, rx: Math.sin(clock * (0.7 + b) + i) * 1.1, rz: Math.cos(clock * 0.9 + i) * 0.8, sx: grow, sy: grow, sz: grow }));
      });
    }
    if (s.grow > 0.01) { meshP.f('uSolid', 0); gl.bindVertexArray(bouquet.vao); gl.drawElements(gl.TRIANGLES, bouquet.count, gl.UNSIGNED_INT, 0); }

    gl.enable(gl.BLEND); gl.depthMask(false);
    if (s.form > 0) {
      wordP.use(); wordP.m('uProj', proj); wordP.m('uView', view); wordP.f('uTime', t); wordP.f('uBloom', s.bloom); wordP.f('uGrow', s.grow);
      wordP.f('uForm', s.form); wordP.f('uMorph', s.morph); wordP.f('uDist', d - 1.3); wordP.f('uNameScale', Math.min(half[0] * 0.84, half[1] * 0.6)); wordP.f('uNameY', half[1] * 0.2); wordP.f('uPx', canvas.height / (2 * TAN));
      wordP.f('uFrom', ...toView([0, -1.3, 0]));
      gl.bindVertexArray(wordVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.words.length);
    }
    if (cam.zoom < 1.6) { gl.disable(gl.DEPTH_TEST); lights(BOKEH, SPARKS, home * 0.75); }
    gl.bindVertexArray(null);
  }

  // ---------- keep it smooth: if this phone falls behind, lower the resolution a little, never the motion ----------
  let slow = 0, frames = 0, paused = false;
  function pace(ms) {
    if (document.hidden || ms > 250) return;
    frames++; if (ms > 21) slow++;
    if (frames < 50) return;
    if (slow > 20 && dpr > 1) { dpr = Math.max(1, dpr * 0.82); resize(); }
    frames = slow = 0;
  }
  gsap.ticker.add((time, delta) => {
    if (paused) return;
    const dt = Math.min(0.05, delta / 1000); clock += dt; pace(delta);
    if (ready && !fingers.size && focus === null) { cam.yaw += spin * dt * 60 + (calm ? 0 : dt * 0.09 / cam.zoom); spin *= Math.exp(-dt * 3); }
    draw();
  });
  canvas.addEventListener('webglcontextlost', () => location.reload());
  document.fonts.ready.then(resize);

  // For screenshots: gift.at(seconds) jumps to a moment of the opening and holds it.
  window.gift = {
    count: g.words.length, triangles: bouquet.count / 3, cam, visit, leave,
    at(sec, o = {}) { paused = true; if (sec > 0) { opened = true; pulse.kill(); tl.pause(Math.min(sec, tl.duration()), false); ready = sec >= tl.duration(); } clock = sec + 5; Object.assign(cam, o); draw(); gl.finish(); }
  };
})();
