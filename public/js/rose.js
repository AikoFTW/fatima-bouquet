'use strict';
// The rose: every petal is a curved surface covered with lines of small words, and nothing else.
const Rose = (() => {
  const { sin, cos, PI, abs, max, min, pow, exp } = Math, lerp = (a, b, t) => a + (b - a) * t, clamp = x => max(0, min(1, x));
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => a.map(x => x * k);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), norm = a => mul(a, 1 / (len(a) || 1));
  const random = seed => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
  const HEART = 20, KIND = { petal: 0, leaf: 1, dust: 2 };

  // A petal as f(s, v): s runs across it, v from its foot to its lip. open: 0 = bud, 1 = in full bloom.
  function petal(i, total, open) {
    const r = random(900 + i * 37); for (let k = 0; k < 5; k++) r();
    const core = i < HEART, k = core ? i / HEART : (i - HEART) / (total - HEART - 1);
    const turn = core ? i * 2.39996 + (r() - .5) * .16 : HEART * 2.4 + (i - HEART) * (2 * PI / 5 + .21) + (r() - .5) * .14;
    let lean, tip, L, half, foot;
    if (core) [lean, tip, L, half, foot] = [lerp(-.16, .5, pow(k, 1.15)), lerp(-.1, 1.15, pow(k, 1.6)), lerp(.82, 1, k), lerp(2.2, 1, pow(k, .6)), lerp(.02, .17, k)];
    else [lean, tip, L, half, foot] = [lerp(.52, 1.2, k), lerp(1.4, 1.85, k), lerp(1.06, 1.3, k), lerp(.94, .78, k), lerp(.17, .21, k)];
    const kk = core ? k * .5 : .5 + k * .5;
    lean = lerp(lerp(-.2, .02, kk), lean, open); tip = lerp(-.25, tip, open); half = lerp(half * 1.12, half, open);
    const bowl = lerp(.55, 1.3, core ? pow(k, .8) : 1), lip = core ? lerp(.2, .7, k * k) : .85, n = 70, R = [foot * .3], Z = [0];
    for (let j = 0; j < n; j++) {
      const v = (j + .5) / n, a = (v < .28 ? lerp(bowl, lean, pow(v / .28, .7)) : lean + (tip - lean) * pow(clamp((v - .28) / .5), 2) * .45) + tip * pow(clamp((v - .74) / .26), 2) * lip;
      R.push(max(.012, R[j] + sin(a) * L / n)); Z.push(Z[j] + cos(a) * L / n);
    }
    const p1 = r() * 6.28, p2 = r() * 6.28, lift = (core ? k * k * .8 : 1) * open, drop = core ? 0 : -.1 * k * open;
    const at = (list, q) => { const x = clamp(q) * n, j = min(n - 1, x | 0); return lerp(list[j], list[j + 1], x - j); };
    return (s, v) => {
      const q = v * (1 - .26 * pow(abs(s), 2.8) + .03 * exp(-pow(s * 3.2, 2)) * lift), edge = pow(abs(s), 4) * pow(clamp((v - .45) / .55), 1.5);
      const wave = (sin(s * 3.4 + p1) * .042 + sin(s * 7.5 + p2) * .014) * pow(v, 5) * (core ? .4 : 1) * lerp(.4, 1, open);
      const rad = at(R, q) * (1 + .05 * s * s) + .03 * s * v + lift * edge * .06 + wave * .6, y = at(Z, q) - lift * edge * .17 + wave * cos(lean) + drop, a = turn + s * half;
      return [cos(a) * rad, y - .45, sin(a) * rad];
    };
  }

  // sizes[word] = width / height. Returns every word with its place in the bud, in the bloom, and on the picked petal.
  function build(sentences, words, sizes, density) {
    const W = [], r = random(77), total = HEART + sentences.length, index = new Map(words.map((w, i) => [w, i]));
    const put = o => W.push({ a: o.b, flat: [0, 0], v: 1, rim: 0, delay: 0, ...o });
    function weave(group, kind, bud, f, h, v0, list, delay, tone, shape) {
      const e = 1e-3; let v = v0, w = 0;
      while (v < .995) {
        const dv = len(sub(f(0, min(1, v + e)), f(0, v))) / e || 1, step = h * lerp(.8, 1.05, v) * .74 / dv, m = min(v + step / 2, .992), size = h * lerp(.8, 1.05, v);
        let s = .985 - r() * .04;                                              // right to left, as Arabic is read
        for (let guard = 0; guard < 400; guard++) {
          const id = index.get(list[w % list.length]), ds = len(sub(f(s, m), f(s - e, m))) / e || 1, wide = size * sizes[id] / ds;
          if (s - wide < -1) break;
          const c = s - wide / 2, u = norm(sub(f(c + e, m), f(c - e, m))), n = norm(cross(u, sub(f(c, min(1, m + e)), f(c, m - e))));
          put({ group, kind, id, a: bud(c, m), b: f(c, m), u, n, h: size, v: m, tone: tone + (r() - .5) * .3, delay, flat: shape ? shape(c, m) : [0, 0], rim: max(pow(m, 14), pow(abs(c), 16) * m) });
          s -= wide + size * .16 / ds; w++;
        }
        v += step;
      }
    }
    // A picked petal lies flat in front of her in this outline.
    const outline = (s, v) => [s * .97 * pow(sin(PI * pow(lerp(.02, .985, v), 1.7)), .5) * pow(min(1, v / .7 + .02), .35), (v - .5) * 2.5 + .08 * cos(s * 3) - .1];
    for (let i = 0; i < total; i++) {
      const core = i < HEART, bud = petal(i, total, 0), open = petal(i, total, 1);
      const list = core ? shuffle(words.slice(0, words.heart)) : sentences[i - HEART].split(' ');
      weave(i, KIND.petal, bud, open, (core ? .036 : .041) / density, core && i < 8 ? .4 : .16, list, core ? .1 * i / HEART : .15 + .3 * (1 - (i - HEART) / sentences.length), r(), core ? null : outline);
    }
    function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

    // Stem and two leaves, well below the flower.
    const G = total, list = shuffle(words.slice(0, words.heart)), stem = t => [.10 * sin(t * 2.4), -.5 - 3.1 * t, .08 * sin(t * 3)];
    const tube = (s, v) => { const c = stem(v), a = s * PI, q = lerp(.085, .043, min(1, v * 9)); return [c[0] + cos(a) * q, c[1], c[2] + sin(a) * q]; };
    for (let k = 0; k < 7; k++) for (let v = r() * .03, w = k; v < 1; w++) {
      const id = index.get(list[w % list.length]), h = .05 / density, step = h * sizes[id] / 3.1, s = k / 3.5 - 1, p = tube(s, v + step / 2), a = s * PI;
      put({ group: G, kind: KIND.leaf, id, b: p, a: p, u: norm(sub(tube(s, v), tube(s, v + step))), n: [cos(a), 0, sin(a)], h, tone: r() * .5, v: .55 }); v += step * 1.1;
    }
    for (const [t, az, L] of [[.36, .35, 1.0], [.52, PI + .1, .95]]) {
      const c = stem(t), d = [cos(az), 0, sin(az)], side = [-sin(az), 0, cos(az)];
      const leaf = k => (s, v) => { const w = .30 * pow(sin(PI * pow(clamp(v * .985 + .008), .75)), .85) * s; return add(add(c, mul(d, (.04 + (.14 + v) * L * lerp(.4, 1, k)))), add(mul(side, w * lerp(.3, 1, k)), [0, .10 + .42 * v - .50 * v * v + abs(w) * .35, 0])); };
      weave(G, KIND.leaf, leaf(0), leaf(1), .042 / density, .02, list, .1, .5);
      for (let v = -.13; v < .97; v += .03) { const rib = f => { const p = f(0, max(v, 0)); return v < 0 ? add(c, mul(sub(p, c), 1 + v / .14)) : add(p, [0, .006, 0]); }; put({ group: G, kind: KIND.leaf, id: 0, a: rib(leaf(0)), b: rib(leaf(1)), u: d, n: [0, 1, 0], h: .03, tone: 1, rim: 1 }); }
    }
    for (let i = 0; i < 90; i++) put({ group: G, kind: KIND.dust, id: words.length - 1, b: [(r() - .5) * 9, (r() - .5) * 9, (r() - .5) * 6], u: [1, 0, 0], n: [0, 0, 1], h: .02 + r() * .05, tone: r() });
    return { words: W, groups: total + 1, heart: HEART };
  }
  return { build, KIND };
})();
