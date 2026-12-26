'use strict';
(async () => {
  const $ = id => document.getElementById(id);
  const gift = JSON.parse($('data').textContent), canvas = $('scene'), hint = $('hint');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, T = calm ? .01 : 1;
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) {                                       // very old phone: the sentences still work, one tap at a time
    let i = 0; const all = [...gift.petals, gift.last]; $('read').style.visibility = 'visible'; $('text').textContent = all[0];
    addEventListener('click', () => { $('text').textContent = all[++i % all.length]; }); return;
  }
  await document.fonts.load('700 80px Amiri', gift.name).catch(() => {});

  // ---------- her name, drawn once and used everywhere ----------
  const words = [gift.name, '•'];
  const atlas = document.createElement('canvas'), ROW = 128; atlas.width = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)); atlas.height = 2048;
  const x = atlas.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, atlas.width, atlas.height); x.fillStyle = '#fff'; x.textAlign = 'center';
  let cx = 8, cy = 8;
  const info = words.map(w => {
    x.font = '700 92px Amiri, serif'; let m = x.measureText(w);
    x.font = `700 ${Math.min(104, 92 * 114 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent))}px Amiri, serif`; m = x.measureText(w);
    const wide = Math.ceil(m.width) + 14; if (cx + wide > atlas.width - 8) { cx = 8; cy += ROW + 12; }
    x.fillText(w, cx + wide / 2, cy + ROW / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    const o = { uv: [cx / atlas.width, cy / atlas.height, (cx + wide) / atlas.width, (cy + ROW) / atlas.height], aspect: wide / ROW }; cx += wide + 12; return o;
  });
  const rose = Rose.build(gift.petals, words, info.map(i => i.aspect), 1), N = rose.words.length;
  // The opening is a storm of her name: extra copies fly in with the rest and melt into the rose as they land.
  const STORM = 18000, extra = Array.from({ length: Math.max(0, STORM - N) }, (_, i) => rose.words[i * 7 % N]).filter(w => w.kind !== Rose.KIND.dust), ALL = N + extra.length;

  // ---------- drawing: all movement happens on the graphics chip ----------
  const vert = `#version 300 es
precision highp float;
layout(location=0) in vec2 corner; layout(location=1) in vec3 aBud; layout(location=2) in vec3 aOpen; layout(location=3) in vec3 aU; layout(location=4) in vec3 aN;
layout(location=5) in vec4 aUV; layout(location=6) in vec4 aLook; layout(location=7) in vec4 aMore; layout(location=8) in vec4 aFlat;  // kind tone v rim | group delay random extra | x y w h
uniform mat4 uProj, uView; uniform float uTime, uForm, uBloom, uDim, uDist, uBig, uLift; uniform vec2 uHalf; uniform vec2 uGroup[${rose.groups}];   // picked, let go
out vec2 vUV; out vec3 vCol;
void main() {
  float kind = aLook.x, tone = aLook.y, r = aMore.z, r2 = fract(r * 71.7), r3 = fract(r * 233.3); vec2 g = uGroup[int(aMore.x + .5)]; vec2 size = aFlat.zw;
  float b = smoothstep(aMore.y, aMore.y + .55, uBloom);
  vec3 w = mix(aBud, aOpen, b); float mid = b * (1. - b) * 4.;
  w.xz *= 1. + mid * .10 * aLook.z; w.y += mid * .10 * aLook.z;                         // petals swing out in an arc
  w += vec3(sin(uTime * .8 + w.y * 1.7), 0., cos(uTime * .7 + w.y * 1.5)) * .014 * (w.y + 2.);
  vec3 p = (uView * vec4(w, 1.)).xyz, u = mat3(uView) * aU, n = mat3(uView) * aN;
  // arriving: words stream in from the sides
  float f = smoothstep(r * .55, r * .55 + .45, uForm), e = 1. - f; e = e * e * e;
  size *= 1. - aMore.w * smoothstep(.45, .97, f);
  p += vec3((r2 - .5) * 2. * (1.2 + 2.6 * uHalf.x), (r3 - .5) * 2.6 * uHalf.y, (r - .5) * 6.) * e;
  u = normalize(mix(vec3(1., 0., 0.), u, 1. - e * .999)); n = normalize(mix(vec3(0., 0., 1.), n, 1. - e * .999));
  // picked: the petal leaves the flower and lies flat in front of her
  float k = smoothstep(r2 * .25, .75 + r2 * .25, g.x);
  vec3 q = vec3(aFlat.xy * uBig + vec2(0., uLift), -uDist * .55); q.xy += vec2(sin(uTime * .9 + aFlat.y * 2.), cos(uTime * .8 + aFlat.x * 2.)) * .012 * uBig;
  p = mix(p, q, k) + vec3(sin(r * 40.), cos(r * 53.), r3) * sin(3.14159 * k) * .16;
  if (k > 0.) { u = normalize(mix(u, vec3(1., 0., 0.), k) + 1e-4); n = normalize(mix(n, vec3(0., 0., 1.), k) + 1e-4); size *= mix(1., uBig * .95, k); }
  // let go: it falls apart into words
  float o = smoothstep(r * .4, r * .4 + .6, g.y); p += vec3((r2 - .5) * 1.6 + sin(o * 5. + r * 9.) * .25, -2.2 * uHalf.y * o * (.5 + r3) , (r3 - .5)) * o;
  if (kind > 1.5) { p = vec3(aOpen.xy * vec2(uHalf.x * .24, uHalf.y * .24), -uDist) + vec3(sin(uTime * .1 + r * 9.), cos(uTime * .13 + r * 7.), 0.) * .2; u = vec3(1., 0., 0.); n = vec3(0., 0., 1.); }
  if (dot(n, p) > 0.) { n = -n; u = -u; }
  vec3 v = normalize(cross(n, u)); if (v.y < -.05) { v = -v; u = -u; }
  float face = abs(dot(n, normalize(p))), key = dot(n, normalize(vec3(-.45, .75, .55))) * .5 + .5, deep = smoothstep(.1, .85, aLook.z);
  vec3 c;
  if (kind < .5) {                       // rose: deep in the throat, pale at the lips
    c = mix(vec3(.26, .01, .05), vec3(.84, .10, .24), deep); c = mix(c, vec3(1., .42, .52), clamp(key * key * .75 * deep + (tone - .5) * .35, 0., 1.));
    c = mix(c, vec3(1., .78, .80), clamp(aLook.w * 1.1, 0., 1.)) * (.42 + .75 * key);
    c *= mix(.45, 1., smoothstep(uDist + 1.5, uDist - .9, -p.z));                       // the far side sinks into the dark
  } else if (kind < 1.5) c = mix(vec3(.02, .17, .10), vec3(.16, .60, .38), tone * .8 * key + .1) * (.5 + .7 * key) + vec3(.55, .9, .7) * aLook.w * .6;
  else c = vec3(.8, .7, .72) * (.15 + .5 * r2) * (.6 + .4 * sin(uTime * (.6 + r) + r * 40.)) * smoothstep(0., .5, uForm);
  c = mix(c * uDim, mix(vec3(.80, .12, .25), vec3(1., .50, .58), tone * .6 + aLook.w * .6) * mix(.20, .95, smoothstep(.35, 1.05, length(aFlat.xy * vec2(1.05, .8)))), k) * smoothstep(0., .12, uForm) * (1. - o);
  vCol = c; vUV = mix(aUV.xy, aUV.zw, vec2(corner.x + .5, .5 - corner.y));
  gl_Position = uProj * vec4(p + u * corner.x * size.x + v * corner.y * size.y, 1.);
  if (o >= 1.) gl_Position = vec4(2., 2., 2., 1.);
}`;
  const frag = `#version 300 es
precision mediump float; uniform sampler2D uAtlas; in vec2 vUV; in vec3 vCol; out vec4 o;
void main() { float a = clamp(texture(uAtlas, vUV, -.8).r * 1.7, 0., 1.); if (a < .16) discard; o = vec4(vCol, a); }`;
  const P = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(P, s); }
  gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(P));
  gl.useProgram(P); const loc = {}, U = n => loc[n] ??= gl.getUniformLocation(P, n);
  const buffer = d => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); };
  buffer(new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const S = 28, D = new Float32Array(ALL * S);
  [...rose.words, ...extra].forEach((w, i) => D.set([...w.a, ...w.b, ...w.u, ...w.n, ...info[w.id].uv, w.kind, w.tone, w.v, w.rim, w.group, w.delay, Math.random(), i < N ? 0 : 1, ...w.flat, w.h * info[w.id].aspect, w.h], i * S));
  buffer(D); let off = 0; [3, 3, 3, 3, 4, 4, 4, 4].forEach((n, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, S * 4, off); gl.vertexAttribDivisor(i + 1, 1); off += n * 4; });
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, atlas); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic'); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.clearColor(0, 0, 0, 1);

  // ---------- camera ----------
  const TAN = .25, s = { form: 0, bloom: 0, dim: 1, zoom: 1 }, group = new Float32Array(rose.groups * 2);
  let W, H, dpr = Math.min(devicePixelRatio || 1, 2), dist, half, yaw = -.4, pitch = .74, spin = 0, clock = 0, view, proj;
  const resize = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    dist = Math.max(2.95 / (2 * TAN * W / H), 4.1 / (2 * TAN)); half = [dist * TAN * W / H, dist * TAN];
  };
  new ResizeObserver(resize).observe(canvas); resize();
  function camera() {
    const f = 1 / TAN, a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch), z = dist / s.zoom, oy = .3;      // look a little below the flower
    view = [a, b * d, -b * c, 0, 0, c, d, 0, b, -a * d, a * c, 0, 0, oy * c, oy * d - z, 1];
    proj = [f * H / W, 0, 0, 0, 0, f, 0, 0, 0, 0, -1.01, -1, 0, 0, -.2, 0];
  }
  function draw() {
    camera(); gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U('uProj'), false, proj); gl.uniformMatrix4fv(U('uView'), false, view); gl.uniform2fv(U('uGroup'), group); gl.uniform2f(U('uHalf'), ...half);
    const near = half.map(h => h * .55);
    for (const [k, v] of Object.entries({ uTime: calm ? 0 : clock, uForm: s.form, uBloom: s.bloom, uDim: s.dim, uDist: dist, uBig: Math.min(near[0] * 1.02, near[1] * .66), uLift: 0 })) gl.uniform1f(U(k), v);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, s.form < 1 ? ALL : N);
  }

  // ---------- the rose arrives and opens ----------
  const FIRST = rose.heart, LAST = rose.groups - 1; let left, picked, busy = true, reading = null, ready = false;
  const say = t => gsap.timeline().to(hint, { opacity: 0, duration: .25 }).add(() => { hint.textContent = t; }).to(hint, { opacity: 1, duration: .6 });
  function start() {
    group.fill(0); left = gift.petals.map((_, i) => FIRST + i); picked = 0; busy = true; ready = false;
    return gsap.timeline().set(s, { form: 0, bloom: 0, dim: 1 })
      .to(s, { form: 1, duration: 4.6 * T, ease: 'power1.inOut' }, 0)
      .to(s, { bloom: 1, duration: 4 * T, ease: 'sine.inOut' }, 3.4 * T)
      .add(() => { busy = false; ready = true; say('المسي ورقة باش تقرايها'); });
  }
  let intro = start();
  gsap.from('h1', { opacity: 0, duration: 2 });

  // ---------- picking ----------
  const at = i => {                                // where a word is on the screen
    const o = i * S + 3, a = D[o], b = D[o + 1], c = D[o + 2], v = [0, 1, 2].map(k => view[k] * a + view[k + 4] * b + view[k + 8] * c + view[k + 12]);
    return [(proj[0] * v[0] / -v[2] + 1) / 2 * W, (1 - proj[5] * v[1] / -v[2]) / 2 * H, -v[2]];
  };
  function under(px, py) {
    let best = null, near = 1e9, any = 1e9, closest = null;
    for (let i = 0; i < N; i += 2) {
      const g = D[i * S + 20]; if (g >= LAST) continue;
      const free = left.includes(g), [X, Y, z] = at(i), d = Math.hypot(X - px, Y - py);
      if (d < 13 && free && z < near) { near = z; best = g; }
      if (d < any && (free || !left.length)) { any = d; closest = g; }
    }
    if (best !== null) return best;
    return any < 90 ? (left.length ? closest : 'heart') : null;       // a tap on the middle takes the nearest petal
  }
  const state = Array.from({ length: rose.groups }, () => ({ p: 0, o: 0 }));
  const sync = g => () => { group[g * 2] = state[g].p; group[g * 2 + 1] = state[g].o; };
  function pick(g) {
    busy = true; spin = 0; const last = g === 'heart';
    $('text').textContent = last ? gift.last : gift.petals[g - FIRST]; $('from').textContent = last ? gift.from : '';
    const tl = gsap.timeline({ onComplete: () => { reading = g; busy = false; } }).to(hint, { opacity: 0, duration: .3 }, 0).to('h1', { opacity: 0, duration: .5 }, 0).to(s, { dim: last ? .22 : .05, duration: 1.1 * T }, 0);
    if (last) tl.to(s, { zoom: 1.35, duration: 1.6 * T, ease: 'sine.inOut' }, 0);
    else { left = left.filter(x => x !== g); picked++; Object.assign(state[g], { p: 0, o: 0 }); tl.to(state[g], { p: 1, duration: 1.7 * T, ease: 'power2.inOut', onUpdate: sync(g) }, 0); }
    tl.fromTo('#read', { autoAlpha: 0, scale: .92 }, { autoAlpha: 1, scale: 1, yPercent: -50, y: 0, duration: .9 * T, ease: 'power2.out' }, (last ? .8 : 1.15) * T);
  }
  function letGo() {
    const g = reading, last = g === 'heart'; reading = null; busy = true;
    const tl = gsap.timeline({ onComplete: () => { busy = last; if (!last) say(left.length ? 'المسي ورقة أخرى' : 'دابا المسي قلب الوردة'); } })
      .to('#read', { autoAlpha: 0, duration: .45 * T }, 0).to(s, { dim: 1, zoom: 1, duration: 1.2 * T }, .15 * T).to('h1', { opacity: 1, duration: .8 }, .4 * T);
    if (!last) tl.to(state[g], { o: 1, duration: 1.7 * T, ease: 'power1.in', onUpdate: sync(g) }, 0);
    else tl.fromTo('#again', { autoAlpha: 0 }, { autoAlpha: 1, duration: .6 });
  }
  $('again').addEventListener('click', () => { gsap.to('#again', { autoAlpha: 0, duration: .3 }); intro = start(); });

  // drag turns the rose, a tap picks
  const fingers = new Map(); let moved = 0, pinch = 0;
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) { moved = 0; spin = 0; } else { moved = 99; pinch = 0; } });
  canvas.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId); if (!f) return;
    const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (reading !== null || moved < 7) return;
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch); pinch = d; return; }
    yaw += dx * .008; spin = dx * .008; pitch = Math.min(1.3, Math.max(-.1, pitch + dy * .006));
  });
  const zoom = k => { if (ready && !busy) s.zoom = Math.min(3.2, Math.max(1, s.zoom * k)); };
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015)); }, { passive: false });
  const lift = e => {
    if (!fingers.delete(e.pointerId) || e.type !== 'pointerup' || moved > 9) return;
    if (!ready && intro.isActive()) { intro.timeScale(6); return; }          // an eager tap opens the rose right away
    if (busy) return;
    if (reading !== null) return letGo();
    const g = under(e.clientX, e.clientY); if (g !== null) pick(g);
  };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  addEventListener('keydown', e => { if (busy || !['Enter', ' ', 'Escape'].includes(e.key) || e.target.tagName === 'BUTTON') return; if (reading !== null) letGo(); else if (e.key !== 'Escape') pick(left[0] ?? 'heart'); });

  // ---------- every frame ----------
  let slow = 0, frames = 0, paused = false;
  gsap.ticker.lagSmoothing(200, 33);
  gsap.ticker.add((t, ms) => {
    if (paused) return;
    const dt = Math.min(.05, ms / 1000); clock += dt;
    if (!fingers.size) { yaw += spin * dt * 60 + (calm || reading !== null ? 0 : dt * .16); spin *= Math.exp(-dt * 3); }
    draw();
    if (ms < 250 && !document.hidden) { frames++; if (ms > 21) slow++; if (frames > 50) { if (slow > 20 && dpr > 1) { dpr = Math.max(1, dpr * .82); resize(); } frames = slow = 0; } }   // a slow phone gets a softer picture, never a choppy one
  });
  canvas.addEventListener('webglcontextlost', () => location.reload());

  window.rose = { count: N, pick, letGo, get left() { return left; }, at(sec, o = {}) { paused = true; intro.pause(Math.min(sec, intro.duration()), false); clock = sec; yaw = o.yaw ?? yaw; pitch = o.pitch ?? pitch; draw(); gl.finish(); }, go() { paused = false; } };
})().catch(e => { console.error(e); document.getElementById('hint').textContent = 'وقع مشكل. عاودي حلي الصفحة.'; document.getElementById('hint').style.opacity = 1; });
