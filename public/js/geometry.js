'use strict';
// Builds the bouquet: every shape is a curved surface f(s, v) -> [x, y, z].
// tessellate() turns a surface into a dark backing mesh; weave() covers it with lines of tiny words.
const Geometry = (() => {
  const { sin, cos, PI, abs, max, min, hypot, pow } = Math;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => hypot(a[0], a[1], a[2]);
  const norm = a => mul(a, 1 / (len(a) || 1));
  const lerp = (a, b, t) => a + (b - a) * t;
  const MAT = { rose: 0, leaf: 1, paper: 2, ribbon: 3, filler: 4, box: 5 };

  // Same bouquet every time.
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // One rose petal. o: 0 = heart of the rose, 1 = outermost petal. bloom: 0 = bud, 1 = open.
  function petal(o, turn, bloom, ruffle) {
    const open = o * lerp(0.12, 1, bloom);
    const L = lerp(0.62, 1.12, o), mid = lerp(-0.16, 0.95, open), curl = lerp(0.12, 1.15, open * open);
    const N = 24, prof = [[0.015, 0]];
    for (let i = 0; i < N; i++) {
      const v = (i + 0.5) / N;
      const a = v < 0.3 ? lerp(1.35 * lerp(0.45, 1, o), mid, v / 0.3) : mid + curl * pow((v - 0.3) / 0.7, 2.2);
      const p = prof[i];
      prof.push([max(0.012, p[0] + sin(a) * L / N), p[1] + cos(a) * L / N]);
    }
    const half = lerp(1.75, 0.72, pow(o, 0.6));
    return (s, v) => {
      const q = v * (1 - 0.2 * pow(abs(s), 3) + 0.03 * (1 - abs(s)));   // rounded top edge
      const x = min(q, 1) * N, i = min(N - 1, x | 0), t = x - i;
      const wave = sin(s * 5 + ruffle) * 0.035 * o * v * v * v;
      const r = lerp(prof[i][0], prof[i + 1][0], t) * (1 + 0.1 * o * s * s) + 0.03 * s * v;  // edges overlap, never cut through
      const y = lerp(prof[i][1], prof[i + 1][1], t) + wave;
      const a = turn + s * half;
      return [cos(a) * r, y, sin(a) * r];
    };
  }

  function build(words, wordInfo) {
    const W = [], M = [], I = [], roses = [];

    // One word: closed position, open position, reading direction, normal, look.
    function word(id, a, b, u, n, h, mat, ao, tone, delay) {
      W.push({ id, a, b, u, n, h, mat, ao, tone, delay });
    }
    // Word 0 is her name. The others are dealt like cards, so the same one never repeats side by side.
    let deck = [];
    const pick = () => {
      if (words.length < 2 || rnd() < 0.2) return 0;
      if (!deck.length) { deck = words.map((_, i) => i).slice(1); for (let i = deck.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [deck[i], deck[j]] = [deck[j], deck[i]]; } }
      return deck.pop();
    };

    function tessellate(fa, fb, nu, nv, mat, delay, tone, aoOf) {
      const base = M.length, e = 1e-3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const s = i / nu * 2 - 1, v = j / nv, vv = max(v, 0.02);
        const n = norm(cross(sub(fb(s + e, vv), fb(s - e, vv)), sub(fb(s, vv + e), fb(s, vv - e))));
        M.push({ a: fa(s, v), b: fb(s, v), n, mat, ao: aoOf(v, s), tone, delay, s, v });
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const p = base + j * (nu + 1) + i, q = p + nu + 1;
        I.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }

    function weave(fa, fb, h, v0, mat, delay, tone, aoOf) {
      const e = 1e-3;
      let v = v0;
      for (let guard = 0; v < 0.985 && guard < 90; guard++) {
        const dv = len(sub(fb(0, min(1, v + e)), fb(0, v))) / e || 1;
        const size = h * lerp(0.8, 1.1, v), step = size * 1.12 / dv;
        const mid = min(v + step / 2, 0.98);
        let s = -0.985 + rnd() * 0.05;
        for (let k = 0; k < 200; k++) {
          const ds = len(sub(fb(s + e, mid), fb(s, mid))) / e || 1;
          let id = pick(), w = size * wordInfo[id].aspect / ds;
          if (s + w > 1.0) { id = 0; w = size * wordInfo[0].aspect / ds; }   // no room for a phrase: use her name
          if (s + w > 1.0) break;
          const c = s + w / 2, b = fb(c, mid);
          const u = norm(sub(fb(c + e, mid), fb(c - e, mid)));
          const n = norm(cross(u, sub(fb(c, mid + e), fb(c, mid - e))));
          word(id, fa(c, mid), b, u, n, size, mat, aoOf(mid, c), tone + (rnd() - 0.5) * 0.22, delay + rnd() * 0.06);
          s += w + size * 0.32 / ds;
        }
        v += step;
      }
    }
    function surface(fa, fb, o) {
      tessellate(fa, fb, o.nu, o.nv, o.mat, o.delay, o.tone, o.ao);
      weave(fa, fb, o.h, o.v0 || 0.02, o.mat, o.delay, o.tone, o.ao);
    }

    // ----- roses on a dome -----
    function rose(polar, az, size, delay) {
      const d = [sin(polar) * cos(az), cos(polar), sin(polar) * sin(az)];
      const c = [d[0] * 1.14, d[1] * 0.8 - 0.16, d[2] * 1.14];
      const x = norm(cross(d, abs(d[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0])), z = cross(x, d);
      const spin = rnd() * 6.28, tone = lerp(0.32, 0.68, rnd()), N = 21;
      const place = (f, k) => (s, v) => {
        const p = mul(f(s, v), size * k);
        return add(c, add(add(mul(x, p[0]), mul(d, p[1] - size * 0.35)), mul(z, p[2])));
      };
      for (let i = 0; i < N; i++) {
        const o = (i + 0.4) / N, turn = spin + i * 2.39996, ruf = rnd() * 6;
        const jo = min(1, o * lerp(0.92, 1.08, rnd()));
        surface(place(petal(jo, turn, 0, ruf), 0.72), place(petal(jo, turn, 1, ruf), 1), {
          nu: i < 6 ? 18 : 14, nv: 12, mat: MAT.rose, h: 0.064, v0: i < 4 ? 2 : lerp(0.68, 0.56, o),   // words only where the petal shows
          delay: delay + o * 0.12, tone: tone + (rnd() - 0.5) * 0.12,
          ao: v => lerp(0.06, 1, pow(v, 1.5)) * lerp(0.7, 1, o)
        });
      }
      roses.push({ c: add(c, mul(d, size * 0.15)), r: size, d });
    }
    rose(0.0, 0, 0.56, 0);
    for (let i = 0; i < 6; i++) rose(0.86, i / 6 * 2 * PI + PI / 2, 0.52 + rnd() * 0.05, 0.12 + rnd() * 0.25);
    for (let i = 0; i < 9; i++) rose(1.46, i / 9 * 2 * PI + 0.35, 0.42 + rnd() * 0.06, 0.38 + rnd() * 0.3);

    // ----- leaves -----
    for (let i = 0; i < 17; i++) {
      const az = i / 17 * 2 * PI + rnd() * 0.2, out = [cos(az), 0, sin(az)], side = [-sin(az), 0, cos(az)];
      const L = lerp(0.68, 0.88, rnd()), up = lerp(0.05, 0.75, rnd()), wd = lerp(0.17, 0.22, rnd());
      const leaf = k => (s, v) => {
        const w = wd * pow(sin(PI * min(0.999, max(0.001, pow(v, 0.8)))), 0.85) * s * k;
        const r = 0.92 + L * v * lerp(0.75, 1, k), y = -0.3 + up * v - 0.42 * v * v + abs(w) * 0.55 + sin(v * 14) * 0.008 * abs(s);
        return add(add(mul(out, r), mul(side, w)), [0, y, 0]);
      };
      surface(leaf(0.35), leaf(1), { nu: 10, nv: 16, mat: MAT.leaf, h: 0.062, delay: 0.1 + rnd() * 0.3, tone: rnd(),
        v0: 0.08, ao: (v, s) => lerp(0.4, 1, v) * (abs(s) < 0.08 ? 1.25 : 1) });
    }

    // ----- baby's breath between the roses -----
    for (let i = 0; i < 28; i++) {
      const polar = lerp(0.4, 1.62, Math.sqrt(rnd())), az = i * 2.39996, R = 1.34 + rnd() * 0.13;
      const c = [sin(polar) * cos(az) * R, cos(polar) * R * 0.86 - 0.06, sin(polar) * sin(az) * R], r = 0.035 + rnd() * 0.03;
      const delay = 0.3 + rnd() * 0.5, base = [c[0] * 0.6, c[1] * 0.6 - 0.12, c[2] * 0.6];
      const sprig = k => (s, v) => add(add(base, mul(sub(c, base), v * k)), [cos(s * PI) * 0.006, 0, sin(s * PI) * 0.006]);
      tessellate(sprig(0.4), sprig(1), 3, 1, MAT.leaf, delay, 0.7, () => 1);
      for (let k = 0; k < 4; k++) {          // a few tiny blossoms on each sprig
        const q = k ? 0.036 : 0, at = add(c, [cos(k * 2.1) * q, k ? 0.012 * k - 0.03 : 0.02, sin(k * 2.1) * q]);
        const ball = m => (s, v) => { const h = PI * (0.02 + 0.96 * v), a = -s * PI, z = r * 0.44 * m * (1 + 0.14 * cos(a * 5)); return add(at, [cos(a) * sin(h) * z, -cos(h) * z, sin(a) * sin(h) * z]); };
        tessellate(ball(0.3), ball(1), 10, 5, MAT.filler, delay, rnd(), v => lerp(0.6, 1, v));
      }
    }

    // ----- paper cone: two pleated sheets -----
    const TIE = -1.62;
    for (const [k, off, rim] of [[1, 0, 0], [0.93, 0.5, 0.17]]) {
      const cone = open => (s, v) => {
        const a = s * PI + off, pleat = sin(a * 11 + off * 5) * 0.05 * v * v + sin(a * 4 + 1) * 0.04 * v * v;
        const r = (0.13 + 1.1 * pow(v, 0.9) * open) * k + pleat * open;
        return [cos(a) * r, TIE + (1.36 + rim + sin(a * 5 + off) * 0.1) * v, sin(a) * r];
      };
      surface(cone(0.35), cone(1), { nu: 176, nv: 14, mat: MAT.paper, h: 0.076, delay: 0, tone: k === 1 ? 0.6 : 0.2,
        ao: (v, s) => lerp(0.6, 1, v) * (0.82 + 0.26 * cos((s * PI + off) * 11 + off * 5)) });
    }

    // ----- stems -----
    for (let i = 0; i < 13; i++) {
      const az = i * 2.39996, q = Math.sqrt((i + 0.5) / 13), L = 0.72 + rnd() * 0.16;
      const stem = k => (s, v) => {
        const r = q * (0.09 + 0.3 * v * k), a = s * PI;
        return [cos(az) * r + cos(a) * 0.026, TIE + 0.05 - L * v, sin(az) * r + sin(a) * 0.026];
      };
      tessellate(stem(0.4), stem(1), 6, 5, MAT.leaf, 0.05, 0.4, () => 0.6);
      // Words run down the stem, on four sides.
      for (let f = 0; f < 4; f++) for (let y = 0.1; y < 0.95;) {
        const id = pick(), w = 0.047 * wordInfo[id].aspect / L, s = f / 2 - 0.75, g = stem(1), p = g(s, y + w / 2);
        if (y + w > 1) break;
        const n = [cos(s * PI), 0, sin(s * PI)], u = norm(sub(g(s, y), g(s, y + w)));
        word(id, stem(0.4)(s, y + w / 2), p, u, n, 0.047, MAT.leaf, 0.85, 0.3 + rnd() * 0.5, 0.05 + rnd() * 0.2);
        y += w + 0.02;
      }
    }

    // ----- ribbon: band, two loops, two tails -----
    const bow = { nu: 4, nv: 26, mat: MAT.ribbon, h: 0.07, delay: 0.2, tone: 0.6 };
    const ribbon = (path, wide, o = {}) => {
      // Lines of words run along the ribbon: s is its length, v its width.
      const f = k => (s, v) => {
        const t = (s + 1) / 2, p = path(t), w = wide(t);
        return add([p[0] * k, TIE + 0.03 + p[1] * k, p[2]], mul(w, v - 0.5));
      };
      surface(f(0.4), f(1), { ...bow, nu: 48, nv: 5, v0: 0.03, ao: () => 1, ...o });
    };
    ribbon(t => [cos(t * 2 * PI) * 0.185, 0, sin(t * 2 * PI) * 0.185], () => [0, 0.17, 0]);
    for (const m of [-1, 1]) {
      ribbon(t => [m * 0.58 * pow(sin(PI * t), 0.8), 0.19 * sin(2 * PI * t) + 0.1 * sin(PI * t), 0.21 + 0.05 * sin(PI * t)],
        t => [0, 0.09, 0.05 + 0.15 * sin(PI * t)], { ao: (v, s) => 0.65 + 0.35 * abs(s) });
      ribbon(t => [m * (0.05 + 0.33 * t + 0.05 * sin(t * 6)), -0.78 * t, 0.22 + 0.09 * sin(t * 5)],
        () => [m * 0.13, 0.05, 0.03], { delay: 0.3 });
    }
    ribbon(t => [lerp(-0.075, 0.075, t), 0.01, 0.24 + 0.03 * sin(PI * t)], () => [0, 0.16, 0], { nu: 6 });

    // ----- soft shadows: every surface is darkened by the roses that crowd it -----
    const shadow = (p, n, own) => {
      let dark = 0;
      for (const o of roses) {
        const d = sub(o.c, p), q = len(d); if (q > 1.4 || (own && q < o.r * 1.02)) continue;
        dark += max(0, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / (q || 1) + 0.35) * o.r * o.r / max(0.16, q * q) * 0.42;
      }
      const depth = min(1, max(0, (hypot(p[0], p[1] + 0.25, p[2]) - 0.75) / 0.6));
      return (1 - min(0.68, dark)) * lerp(0.35, 1, depth);
    };
    for (const list of [M, W]) for (const m of list) {
      if (m.mat === MAT.rose || m.mat === MAT.leaf) m.ao *= shadow(m.b, m.n, m.mat === MAT.rose);
    }
    return { words: W, mesh: M, index: I, roses };
  }

  // The gift box. Each part moves on its own: four walls that fold open, a floor, and a lid with its bow.
  function box() {
    const parts = {}, HALF = 0.88, TALL = 1.4, T = 0.04;
    let M, I;
    const part = (name, fn) => { M = []; I = []; fn(); parts[name] = { mesh: M, index: I }; };
    const slab = (c, h, mat, tone = 0.5) => {
      for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
        const u = (ax + 1) % 3, w = (ax + 2) % 3, base = M.length, n = [0, 0, 0]; n[ax] = sg;
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const p = [...c]; p[ax] += sg * h[ax]; p[u] += i * h[u]; p[w] += j * h[w];
          M.push({ a: p, b: p, n, mat, ao: 1, tone, delay: 0, s: i, v: (j + 1) / 2 });
        }
        I.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    };
    const strip = (f, nu, nv) => {
      const base = M.length, e = 1e-3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const s = i / nu, v = j / nv, p = f(s, v);
        const n = norm(cross(sub(f(s + e, v), f(s - e, v)), sub(f(s, v + e), f(s, v - e))));
        M.push({ a: p, b: p, n, mat: MAT.ribbon, ao: 0.75 + 0.25 * sin(PI * s), tone: 0.5, delay: 0, s: s * 2 - 1, v });
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = base + j * (nu + 1) + i, q = p + nu + 1; I.push(p, p + 1, q, p + 1, q + 1, q); }
    };
    part('wall', () => { slab([0, TALL / 2, 0], [HALF + T * 0.96, TALL / 2, T], MAT.box); slab([0, TALL / 2 - 0.01, 0.012], [0.14, TALL / 2 - 0.01, T], MAT.ribbon); });
    part('floor', () => slab([0, -T, 0], [HALF, T, HALF], MAT.box, 0.3));
    part('lid', () => {
      const L = HALF + 0.09, D = 0.19;
      slab([0, 0, 0], [L, T, L], MAT.box, 0.6);
      for (const s of [-1, 1]) { slab([0, -D, s * L], [L + 0.03, D + T, 0.03], MAT.box); slab([s * L, -D, 0], [0.03, D + T, L], MAT.box); }
      slab([0, 0.012, 0], [L + 0.045, T, 0.14], MAT.ribbon); slab([0, 0.013, 0], [0.14, T, L + 0.045], MAT.ribbon);
      for (const s of [-1, 1]) { slab([0, -D, s * L], [0.14, D + T, 0.042], MAT.ribbon); slab([s * L, -D, 0], [0.042, D + T, 0.14], MAT.ribbon); }
    });
    part('bow', () => {
      // Eight loops in two tiers, a knot, and four tails.
      for (let i = 0; i < 10; i++) {
        const low = i < 6, az = low ? i / 6 * 2 * PI + 0.3 : (i - 6) / 4 * 2 * PI + 0.75, R = low ? 0.78 : 0.5, up = low ? 0.42 : 0.72, wd = low ? 0.3 : 0.25;
        strip((s, v) => {
          const a = sin(PI * s), out = R * pow(max(0, a), 0.75), y = 0.06 + up * (0.62 * s * a + 0.3 * a), w = (v - 0.5) * wd * (0.35 + 0.65 * a);
          return [cos(az) * out - sin(az) * w, y, sin(az) * out + cos(az) * w];
        }, 30, 4);
      }
      for (let i = 0; i < 4; i++) {
        const az = i / 4 * 2 * PI + 0.45;
        strip((s, v) => { const o = 0.05 + 0.98 * s, w = (v - 0.5) * 0.22; return [cos(az) * o - sin(az) * w, 0.1 + 0.05 * sin(s * 9) * (1 - s * 0.4) + (0.02 + 0.14 * sin(PI * s)), sin(az) * o + cos(az) * w]; }, 22, 3);
      }
      strip((s, v) => { const a = s * 2 * PI, q = 0.13 * sin(PI * (0.12 + 0.76 * v)); return [cos(a) * q, 0.12 + 0.24 * v, sin(a) * q]; }, 18, 8);
    });
    // One loose petal, drawn many times as they fall.
    part('petal', () => strip((s, v) => {
      const x = (s - 0.5) * 2, w = 0.13 * pow(sin(PI * min(0.97, 0.06 + v * 0.86)), 0.7);
      return [x * w, x * x * 0.05 + 0.07 * v * v, (v - 0.5) * 0.28];
    }, 8, 8));
    parts.petal.mesh.forEach(m => { m.mat = MAT.rose; m.ao = 0.9; });
    return { parts, HALF, TALL };
  }
  return { build, box, MAT };
})();
