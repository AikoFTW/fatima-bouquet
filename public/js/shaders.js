'use strict';
const Shaders = (() => {
  const head = `#version 300 es
precision highp float;
`;
  // Movement shared by the petals and the words printed on them, so they never drift apart.
  const move = `
uniform mat4 uProj, uView; uniform float uTime, uBloom, uGrow;
vec3 bouquet(vec3 bud, vec3 open, float delay) {
  vec3 w = mix(bud, open, smoothstep(delay * .75, delay * .75 + .42, uBloom));
  w += vec3(sin(uTime * .9 + w.y * 2.), 0., cos(uTime * .8 + w.y * 2.)) * .012 * (w.y + 1.6);
  return mix(vec3(0., -1.7, 0.), w, uGrow);
}
`;
  const meshVert = head + move + `
layout(location=0) in vec3 aBud; layout(location=1) in vec3 aOpen; layout(location=2) in vec3 aN; layout(location=3) in vec4 aLook; layout(location=4) in vec2 aSV;
uniform mat4 uModel; uniform float uSolid;
out vec3 vP, vN; out vec4 vLook; out vec2 vSV;
void main() {
  vec3 w = uSolid > .5 ? (uModel * vec4(aBud, 1.)).xyz : bouquet(aBud, aOpen, aLook.w);
  vP = (uView * vec4(w, 1.)).xyz;
  vN = mat3(uView) * (uSolid > .5 ? mat3(uModel) * aN : aN);
  vLook = aLook; vSV = aSV;
  gl_Position = uProj * vec4(vP + normalize(vP) * (uSolid > .5 ? 0. : .011), 1.);   // just behind its words
}`;
  const meshFrag = head + `
in vec3 vP, vN; in vec4 vLook; in vec2 vSV; out vec4 o;
uniform float uFlash;
void main() {
  vec3 V = normalize(-vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
  vec3 L = normalize(vec3(-.5, .85, .65)), H = normalize(L + V);
  float raw = dot(N, L), nl = clamp(raw * .5 + .5, 0., 1.), nv = max(dot(N, V), 0.), nh = max(dot(N, H), 0.);
  float ao = clamp(vLook.y, 0., 1.), tone = vLook.z, glow = nl * nl;
  vec3 light = mix(vec3(.24, .13, .13), vec3(1.34, 1.27, 1.16), glow);
  int m = int(vLook.x + .5); vec3 c;
  if (m == 0) {                                        // velvet petals
    float edge = smoothstep(.55, 1., vSV.y);
    float vein = sin(vSV.x * 46. + sin(vSV.y * 9.) * 1.5) * .5 + .5;
    vec3 base = mix(vec3(.16, .0, .015), vec3(.50, .006, .035), smoothstep(.1, .85, vSV.y));
    base = mix(base, vec3(.72, .035, .075), edge * .75) * (.8 + .4 * tone) * (.94 + .06 * vein);
    c = base * light * ao;
    c += vec3(.75, .10, .14) * pow(1. - nv, 3.) * .34 * ao;           // sheen
    c += vec3(.55, .01, .02) * max(-raw, 0.) * .22 * ao;              // light through the petal
    c += vec3(1., .6, .55) * pow(nh, 22.) * .06 * ao;
  } else if (m == 1) {                                 // leaves
    float rib = exp(-abs(vSV.x) * 26.), side = smoothstep(.9, 1., sin((vSV.y * 1.2 - abs(vSV.x) * .35) * 52.));
    c = mix(vec3(.012, .085, .03), vec3(.05, .20, .06), tone) + vec3(.06, .13, .05) * (rib * .8 + side * .22);
    c = c * light * ao + vec3(.7, .9, .7) * pow(nh, 30.) * .13 * ao;
  } else if (m == 2) {                                 // ivory paper
    c = vec3(.86, .74, .62) * (light * .8 + vec3(.24, .14, .11)) * ao * (.88 + .2 * tone);
  } else if (m == 3) {                                 // satin
    vec3 base = vec3(.52, .008, .04);
    float t = pow(max(1. - abs(dot(N, H) - .86) * 5., 0.), 2.);
    c = base * (light * .9 + .06) * ao + vec3(1., .42, .42) * (t * .16 + pow(nh, 40.) * .35) * ao;
  } else if (m == 4) {                                 // small white blossoms
    c = vec3(.95, .88, .84) * light * ao;
  } else {                                             // gift box
    c = vec3(.88, .77, .66) * (light * .78 + vec3(.25, .145, .115)) * (.9 + .15 * tone);
    vec2 q = vec2(abs(vSV.x), abs(vSV.y * 2. - 1.));
    c *= 1. - .16 * smoothstep(.75, 1., max(q.x, q.y));
  }
  c += c * uFlash * vec3(1.5, 1.05, .6);
  c = c / (c * .28 + .86);
  o = vec4(pow(max(c, 0.), vec3(.4545)), 1.);
}`;
  const wordVert = head + move + `
layout(location=0) in vec2 corner;
layout(location=1) in vec3 aBud; layout(location=2) in vec3 aOpen; layout(location=3) in vec3 aU; layout(location=4) in vec3 aN;
layout(location=5) in vec4 aUV; layout(location=6) in vec4 aLook; layout(location=7) in vec4 aName; layout(location=8) in vec2 aSize;
uniform float uForm, uMorph, uDist, uNameScale, uNameY, uPx; uniform vec3 uFrom;
out vec2 vUV; out vec4 vCol; out float vShade;
void main() {
  float r = aName.w, r2 = fract(r * 57.31), r3 = fract(r * 113.7);
  float m = smoothstep(r * .5, r * .5 + .5, uMorph), f = smoothstep(r2 * .5, r2 * .5 + .5, uForm);
  vec3 w = bouquet(aBud, aOpen, aLook.w);
  vec3 pb = (uView * vec4(w, 1.)).xyz;
  vec3 pn = vec3(aName.x * uNameScale, aName.y * uNameScale + uNameY, -uDist);
  pn.z += sin(uTime * 1.4 + aName.x * 9.) * .03;
  vec3 start = uFrom + (vec3(r, r2, r3) - .5) * vec3(1.2, .6, 1.2);     // inside the box
  pn = mix(start, pn, f) + vec3(cos(r * 6.283 + f * 5.), .8, sin(r * 6.283 + f * 5.)) * sin(3.14159 * f) * (.3 + r3 * .8);
  vec3 p = mix(pn, pb, m);
  float ang = r * 6.283 + m * 3.5;
  p += vec3(cos(ang), sin(ang) * .6, r3) * sin(3.14159 * m) * (.3 + r2 * .8);
  vec3 u = normalize(mix(vec3(1., 0., 0.), mat3(uView) * aU, m) + 1e-4), n = normalize(mix(vec3(0., 0., 1.), mat3(uView) * aN, m) + 1e-4);
  vec2 size = aSize * mix(aName.z * uNameScale / aSize.y, 1., m);
  if (dot(n, p) > 0.) { n = -n; u = -u; }              // never mirrored
  vec3 v = normalize(cross(n, u));
  if (v.y < -.05) { v = -v; u = -u; }                  // never upside down
  // From afar the words take the colour of the petal; up close they turn to clear cream ink.
  float px = size.y * uPx / -p.z, near = smoothstep(9., 30., px);
  float d = dot(n, normalize(vec3(-.5, .85, .65))) * .5 + .5, light = (d * d * .75 + .4) * mix(aLook.y, 1., .25);
  int mat = int(aLook.x + .5);
  vec3 far = vec3(1., .33, .34), ink = vec3(1., .93, .84);
  if (mat == 1) { far = vec3(.55, .82, .5); ink = vec3(.92, 1., .84); }
  if (mat == 2) { far = vec3(.72, .42, .38); ink = vec3(.45, .03, .10); light = 1.; }
  if (mat == 3) { far = vec3(1., .66, .55); ink = vec3(1., .9, .72); }
  vec3 col = mix(far * light, ink * mix(light, 1., .62), near);
  if (mat == 2) col = mix(far, ink, near);
  float gold = 1. - smoothstep(.35, .9, m);
  vCol = vec4(mix(col, mix(vec3(1., .74, .42), vec3(1., .95, .8), r2), gold), mix(smoothstep(0., .12, uForm), mix(.6, 1., near) * mix(.4, 1., uBloom), m));
  vShade = near * m * (mat == 2 ? 0. : 1.);
  vUV = mix(aUV.xy, aUV.zw, vec2(corner.x + .5, .5 - corner.y));
  p += u * corner.x * size.x + v * corner.y * size.y;
  gl_Position = uProj * vec4(p, 1.);
}`;
  const wordFrag = head + `
uniform sampler2D uAtlas; in vec2 vUV; in vec4 vCol; in float vShade; out vec4 o;
void main() {
  float a = clamp(texture(uAtlas, vUV, -.7).r * 1.3, 0., 1.) * vCol.a;
  float s = texture(uAtlas, vUV - vec2(.0008, .0016), .5).r * .5 * vShade;   // a soft shadow lifts the letters off the petal
  float all = a + s * (1. - a); if (all < .02) discard;
  o = vec4(vCol.rgb * a, all);
}`;
  // Soft lights: bokeh behind, sparkles in front, the glow from the box, and its shadow.
  const lightVert = head + `
layout(location=0) in vec2 corner; layout(location=1) in vec4 aPos; layout(location=2) in vec4 aCol;
uniform mat4 uProj; uniform float uTime, uDist, uSpark; uniform vec2 uHalf; out vec2 vC; out vec4 vCol; out float vSoft;
void main() {
  float r = aPos.w, big = aCol.w;
  float up = fract(aPos.y + uTime * mix(.022, .006, big) * (.5 + r));
  vec3 p = vec3((aPos.x * 2. - 1.) * uHalf.x * 1.2 + sin(uTime * .3 + r * 30.) * .15, (up * 2.3 - 1.15) * uHalf.y, -uDist);
  float s = mix(.022 + .03 * r, .3 + .65 * r, big); s *= uHalf.y / 3.;
  float tw = mix(.35 + .65 * pow(sin(uTime * (1. + r * 2.) + r * 40.) * .5 + .5, 2.), .7 + .3 * sin(uTime * .5 + r * 20.), big);
  float a = tw * smoothstep(0., .15, up) * (1. - smoothstep(.8, 1., up)) * mix(.4 + uSpark, .13, big);
  vC = corner * 2.; vCol = vec4(aCol.rgb, a); vSoft = big;
  gl_Position = uProj * vec4(p + vec3(corner * 2. * s, 0.), 1.);
}`;
  const lightFrag = head + `
in vec2 vC; in vec4 vCol; in float vSoft; out vec4 o;
void main() { float d = length(vC); float a = mix(exp(-d * d * 5.) * (1. - smoothstep(.8, 1., d)), 1. - smoothstep(.72, 1., d), vSoft) * vCol.a; o = vec4(vCol.rgb * a, 0.); }`;
  const spotVert = head + `
layout(location=0) in vec2 corner; uniform mat4 uProj, uView; uniform vec3 uAt; uniform vec2 uSize; uniform float uFlat; out vec2 vC;
void main() { vC = corner * 2.; vec3 p = uFlat > .5 ? (uView * vec4(uAt + vec3(vC.x * uSize.x, 0., vC.y * uSize.y), 1.)).xyz : (uView * vec4(uAt, 1.)).xyz + vec3(vC * uSize, 0.); gl_Position = uProj * vec4(p, 1.); }`;
  const spotFrag = head + `
in vec2 vC; uniform vec4 uTint; uniform float uAdd; out vec4 o;
void main() { float d = length(vC), a = pow(max(1. - d, 0.), 1.8) * uTint.a; o = vec4(uTint.rgb * a, a * (1. - uAdd)); }`;
  return { meshVert, meshFrag, wordVert, wordFrag, lightVert, lightFrag, spotVert, spotFrag };
})();
