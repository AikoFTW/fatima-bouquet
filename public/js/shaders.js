'use strict';
const Shaders = (() => {
  const common = `#version 300 es
precision highp float;
uniform mat4 uProj; uniform mat4 uView; uniform float uTime, uMorph, uBloom;
uniform vec3 uPal[15];           // shadow, middle, light for each material
vec3 shade(vec3 n, vec3 p, float mat, float ao, float tone) {
  int m = int(min(mat, 5.) + .5); if (m == 5) m = 0;
  vec3 key = normalize(vec3(-.45, .8, .6));
  float d = dot(n, key) * .5 + .5, rim = pow(1. - abs(dot(n, normalize(-p))), 2.);
  float l = clamp(ao * (.3 + 1.0 * d * d) + rim * .2 * ao + (tone - .5) * .3, 0., 1.);
  vec3 a = uPal[m * 3], b = uPal[m * 3 + 1], c = uPal[m * 3 + 2];
  return l < .5 ? mix(a, b, l * 2.) : mix(b, c, l * 2. - 1.);
}
float ease(float a, float b, float x) { return smoothstep(a, b, x); }
`;
  const wordVert = common + `
layout(location=0) in vec2 corner;
layout(location=1) in vec3 aBud; layout(location=2) in vec3 aOpen;
layout(location=3) in vec3 aU;   layout(location=4) in vec3 aN;
layout(location=5) in vec4 aUV;  layout(location=6) in vec4 aLook;   // mat, ao, tone, delay
layout(location=7) in vec4 aName;                                    // x, y, size, random
layout(location=8) in vec2 aSize;
uniform float uForm, uDist, uNameScale, uNameY; uniform vec2 uHalf; uniform vec4 uBurst[4];
out vec2 vUV; out vec4 vCol;
void main() {
  float mat = aLook.x, r = aName.w;
  float r2 = fract(r * 57.31), r3 = fract(r * 113.7);
  vec2 size = aSize; vec3 p, u, n; float alpha = 1.;
  if (mat > 4.5) {                                     // drifting words
    float fall = fract(aBud.x + uTime * (.018 + .02 * aBud.y));
    p = vec3((aOpen.x * 2. - 1.) * uHalf.x * 1.15 + sin(uTime * .5 + r * 20.) * .15, (1. - 2.2 * fall + .1) * uHalf.y, -uDist + (aOpen.y - .35) * 3.2);
    float t = uTime * (.3 + r2 * .5) + r * 30.;
    u = normalize(vec3(cos(t) , sin(t * .7) * .5, sin(t) * .7)); n = normalize(cross(u, vec3(.2 * sin(t), 1., .1)));
    alpha = .7 * ease(3., 7., uDist) * ease(.5, 1., uForm) * ease(0., .12, fall) * (1. - ease(.85, 1., fall));
  } else {
    float m = ease(r * .55, r * .55 + .45, uMorph), b = ease(aLook.w * .75, aLook.w * .75 + .42, uBloom);
    vec3 w = mix(aBud, aOpen, b);
    w += vec3(sin(uTime * .9 + w.y * 2.), 0., cos(uTime * .8 + w.y * 2.)) * .012 * (w.y + 1.6);
    for (int i = 0; i < 4; i++) {                      // a tapped rose scatters, then gathers itself again
      float age = uBurst[i].w; if (age > 5.) continue;
      vec3 d = w - uBurst[i].xyz; float near = 1. - ease(.3, .8, length(d));
      float amp = ease(0., .5, age) * (1. - ease(1.1, 3. + r, age)) * near;
      w += (normalize(d + .01) * (.5 + r2) + vec3(sin(r * 40.), r3, cos(r * 40.)) * .45) * amp;
    }
    vec3 pb = (uView * vec4(w, 1.)).xyz;
    vec3 pn = vec3(aName.xy * uNameScale + vec2(0., uNameY), -uDist);
    vec3 away = vec3((r - .5) * 2.6 * uHalf.x, (r2 - .5) * 2.6 * uHalf.y, -uDist + (r3 - .3) * 3.);
    pn = mix(away, pn, ease(r2 * .5, r2 * .5 + .5, uForm));
    pn.z += sin(uTime * 1.4 + aName.x * 9.) * .03;
    p = mix(pn, pb, m);
    float arc = sin(3.14159 * m), ang = r * 6.283 + m * 3.;
    p += vec3(cos(ang), sin(ang), r3) * arc * (.35 + r2 * .7);
    u = normalize(mix(vec3(1., 0., 0.), mat3(uView) * aU, m) + 1e-4);
    n = normalize(mix(vec3(0., 0., 1.), mat3(uView) * aN, m) + 1e-4);
    float scale = mix(aName.z * uNameScale / aSize.y, 1., m);
    size *= scale;
    alpha = mix(ease(0., .4, uForm), 1., m);
  }
  if (dot(n, p) > 0.) { n = -n; u = -u; }              // never mirrored
  vec3 v = normalize(cross(n, u));
  if (v.y < -.05) { v = -v; u = -u; }                  // never upside down
  vec3 col = shade(n, p, mat, aLook.y, aLook.z);
  float nameish = mat > 4.5 ? 0. : 1. - ease(.5, 1., uMorph);
  vCol = vec4(mix(col, mix(uPal[1], uPal[2], .55 + .45 * r2), nameish), alpha);
  vUV = mix(aUV.xy, aUV.zw, vec2(corner.x + .5, .5 - corner.y));
  p += u * corner.x * size.x + v * corner.y * size.y;
  gl_Position = uProj * vec4(p, 1.);
}`;
  const wordFrag = `#version 300 es
precision highp float;
uniform sampler2D uAtlas; in vec2 vUV; in vec4 vCol; out vec4 o;
void main() { float a = texture(uAtlas, vUV, -.6).r; a = clamp(a * 1.35, 0., 1.) * vCol.a; if (a < .02) discard; o = vec4(vCol.rgb * a, a); }`;
  const meshVert = common + `
layout(location=0) in vec3 aBud; layout(location=1) in vec3 aOpen; layout(location=2) in vec3 aN; layout(location=3) in vec4 aLook;
out vec3 vCol;
void main() {
  float b = ease(aLook.w * .75, aLook.w * .75 + .42, uBloom), g = ease(.35, .95, uMorph);
  vec3 w = mix(aBud, aOpen, b);
  w = mix(vec3(0., -1.6, 0.), w, g);
  w += vec3(sin(uTime * .9 + w.y * 2.), 0., cos(uTime * .8 + w.y * 2.)) * .012 * (w.y + 1.6);
  vec3 p = (uView * vec4(w, 1.)).xyz, n = normalize(mat3(uView) * aN);
  if (dot(n, p) > 0.) n = -n;
  vCol = shade(n, p, aLook.x, aLook.y * .85, .45) * (aLook.x > 1.5 && aLook.x < 2.5 ? .72 : .62);
  gl_Position = uProj * vec4(p * 1.0035, 1.);           // sits just behind its words
}`;
  const meshFrag = `#version 300 es
precision highp float; in vec3 vCol; out vec4 o; void main() { o = vec4(vCol, 1.); }`;
  return { wordVert, wordFrag, meshVert, meshFrag };
})();
