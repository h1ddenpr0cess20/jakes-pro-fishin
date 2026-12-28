/**
 * The water, drawn: a wash of color by depth and by the sky, the far bank standing in it upside down, long loose strokes across it,
 * and rings, wakes and splashes from a small sheet of real ripples that goes along with whoever is being looked at.
 */
import { MAP } from './scenery.js';
import { REACH } from './lake.js';
import { clamp } from './util.js';

const N = 200, CELL = 0.34, SPAN = N * CELL;

const COMMON = `
const vec3 PAPER = vec3(0.80, 0.735, 0.615);
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 fromSRGB(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
`;
const VERTEX = `uniform sampler2D uSheet; uniform vec2 uAt; uniform float uTime; uniform mat4 uMirrorView;
varying vec3 vWorld; varying vec4 vMirror; varying vec3 vRight;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec2 s = (w.xz - uAt) / ${SPAN.toFixed(3)} + 0.5;
  float edge = smoothstep(0.0, 0.08, min(min(s.x, s.y), min(1.0 - s.x, 1.0 - s.y)));
  float h = (textureLod(uSheet, s, 0.0).r - 0.5) * 1.6 * edge;
  w.y += h + 0.022 * sin(w.x * 0.55 + uTime * 1.1) + 0.018 * sin(w.z * 0.7 - uTime * 0.9 + w.x * 0.2);
  vWorld = w.xyz;
  vMirror = uMirrorView * vec4(w.x, 0.0, w.z, 1.0);
  vRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAGMENT = `uniform sampler2D uSheet; uniform sampler2D uMap; uniform sampler2D uMirror; uniform vec2 uAt; uniform float uTime; uniform float uBoil; uniform float uPixel; uniform float uHaze;
uniform vec3 uHazeColor; uniform vec3 uTint; uniform vec3 uSky; uniform vec3 uZenith; uniform vec3 uSun; uniform vec3 uSunColor; uniform vec3 uEye; uniform vec4 uBoat; uniform vec2 uHull; uniform sampler2D uKeel; uniform vec4 uKeelBox; uniform mat4 uAboard; uniform vec4 uFishA; uniform vec4 uFishB; uniform vec4 uFishC;
varying vec3 vWorld; varying vec4 vMirror; varying vec3 vRight;
${COMMON}
// The shape of a fish at \`f\` (x, z, heading, length; none if it has no length), seen from over it, its tail going.
float fishAt(vec2 q, vec4 f) {
  if (f.w < 0.01) return 0.0;
  vec2 r = q - f.xy; float s = sin(f.z), c = cos(f.z); float u = (r.x * s + r.y * c) / f.w + 0.5, v = (r.x * c - r.y * s) / f.w;
  if (u < -0.1 || u > 1.1) return 0.0;
  v -= 0.09 * sin(uTime * 7.0 + u * 5.0) * (1.0 - u);
  float w = 0.13 * pow(clamp(u - 0.12, 0.0, 1.0) / 0.55, 0.8) * sqrt(clamp((1.0 - u) / 0.42, 0.0, 1.0)); w = max(w, u < 0.20 ? 0.13 * (0.20 - u) / 0.2 + 0.012 : 0.0); w = max(w, 0.20 * (1.0 - smoothstep(0.0, 0.07, abs(u - 0.62 - abs(v) * -0.5))));
  return smoothstep(0.02, -0.02, abs(v) - w);
}
vec2 mapAt(vec2 p) { return vec2(p.x / ${(2 * REACH.x).toFixed(1)} + 0.5, p.y / ${(2 * REACH.z).toFixed(1)} + 0.5); }
void main() {
  vec2 px = gl_FragCoord.xy / uPixel;
  vec3 V = normalize(uEye - vWorld);
  float dist = length(uEye - vWorld);
  vec2 q = vWorld.xz;
  // There is no water in the boat, however it leans and whatever wave it is in. (uKeelBox: half its length, the lowest and highest its shape goes, the widest it is.)
  vec3 aboard = (uAboard * vec4(vWorld, 1.0)).xyz;
  vec2 hull = vec2(aboard.z / uKeelBox.x * 0.5 + 0.5, (aboard.y - uKeelBox.y) / (uKeelBox.z - uKeelBox.y));
  if (hull.x > 0.0 && hull.x < 1.0 && hull.y > 0.0) {
    vec2 size = vec2(textureSize(uKeel, 0));
    if (abs(aboard.x) < textureLod(uKeel, (clamp(hull, 0.0, 1.0) * (size - 1.0) + 0.5) / size, 0.0).r * uKeelBox.w - 0.007) discard;
  }
  // The ripples: how they slope, and what foam is on them.
  vec2 s = (q - uAt) / ${SPAN.toFixed(3)} + 0.5;
  float edge = smoothstep(0.0, 0.06, min(min(s.x, s.y), min(1.0 - s.x, 1.0 - s.y)));
  float e = 1.0 / ${N.toFixed(1)};
  vec4 here = texture(uSheet, s);
  vec2 slope = edge * vec2(texture(uSheet, s + vec2(e, 0.0)).r - texture(uSheet, s - vec2(e, 0.0)).r, texture(uSheet, s + vec2(0.0, e)).r - texture(uSheet, s - vec2(0.0, e)).r) * 2.35;
  float foam = here.g * edge;
  vec4 land = texture(uMap, mapAt(q));
  float shore = (land.r - 0.50196) * 6.375;
  float depth = max(0.0, max(land.b * 14.17, shore));
  // The size of the hand's strokes goes by how far off they are, so there are as many of them near as far. (Seen low, they lie flat of themselves.)
  float level = log2(max(dist, 3.0) / 8.0), l0 = floor(level), blend = smoothstep(0.35, 0.95, level - l0);
  float k0 = exp2(-l0), k1 = k0 * 0.5;
  vec2 st = vec2(q.x * 0.8 + q.y * 0.6, q.y * 0.8 - q.x * 0.6) * vec2(1.0, 2.0), drift = vec2(uTime * 0.10, uTime * 0.16);
  float w0 = vnoise(st * 0.85 * k0 + drift + slope * 2.0), w1 = vnoise(st * 0.85 * k1 + drift + 7.0 + slope * 2.0);
  float w2 = vnoise(st * 2.1 * k0 - drift * 1.5 + 19.0 + slope * 3.0), w3 = vnoise(st * 2.1 * k1 - drift * 1.5 + 19.0 + slope * 3.0);
  float wave = mix(w0, w1, blend), fine = mix(w2, w3, blend);
  // Color by depth: sand, green, then blue; laid in washes with an edge to them.
  float d = depth + (vnoise(q * 0.35) - 0.5) * 0.7 * min(1.0, depth);
  vec3 shallow = vec3(0.40, 0.42, 0.19), mid = vec3(0.060, 0.29, 0.235), deep = vec3(0.010, 0.105, 0.190);
  vec3 body = mix(shallow, mid, smoothstep(0.1, 1.5, d)); body = mix(body, deep, 0.45 * smoothstep(2.0, 2.4, d) + 0.55 * smoothstep(3.6, 7.0, d));
  body *= uTint;
  // What it reflects: the picture the mirror took from under the water, pulled about by the waves, more the further down it hangs.
  float facing = clamp(V.y - (slope.x * V.x + slope.y * V.z) * 1.2, 0.0, 1.0);
  float mirror = 0.10 + 0.82 * pow(1.0 - facing, 2.6);
  vec2 bend = vec2(((wave - 0.5) * 0.045 + (fine - 0.5) * 0.03), (wave - 0.5) * 0.05 + (fine - 0.5) * 0.02) * mix(1.0, 0.35, smoothstep(20.0, 160.0, dist)) + vec2(dot(slope, vec2(vRight.x, vRight.z)), -dot(slope, vec2(-vRight.z, vRight.x))) * 0.5;
  vec2 m = vMirror.xy / vMirror.w * 0.5 + 0.5 + bend;
  vec3 seen = fromSRGB(texture(uMirror, clamp(m, vec2(0.002), vec2(0.998))).rgb) * 0.88;
  vec3 sky = mix(uSky, uZenith, 0.35) * mix(vec3(1.0), uTint, 0.3);
  vec3 color = mix(body, seen, mirror);
  // Strokes: darker ones where a wave turns from the light, and the paper let through where it faces it.
  float grain = smoothstep(0.32, 0.6, vnoise(vec2(px.x * 0.80 + px.y * 0.60, (px.y * 0.80 - px.x * 0.60) * 4.2) * 0.095 + uBoil * 13.0));
  float bold = smoothstep(0.635, 0.68, wave) * (0.4 + 0.6 * grain);
  color = mix(color, color * vec3(0.50, 0.62, 0.74), 0.5 * bold);
  color = mix(color, color * vec3(0.40, 0.48, 0.60), 0.55 * (1.0 - smoothstep(0.012, 0.030, abs(wave - 0.655))) * grain);
  float glint = smoothstep(0.785, 0.81, fine) * (0.35 + 0.65 * grain);
  color = mix(color, mix(PAPER, sky, 0.55) * uTint * 1.12, 0.42 * glint);
  // The sun on it, in broken dashes.
  vec3 H = normalize(V + uSun); float shine = pow(max(0.0, H.y - 0.5 * abs(slope.x + slope.y)), 90.0);
  color = mix(color, uSunColor, clamp(shine * 1.6, 0.0, 1.0) * smoothstep(0.46, 0.52, fine));
  // Rings and wakes: a dark line on one side of each and a light one on the other.
  float lean = dot(slope, vec2(-0.55, -0.83)), steep = length(slope);
  color = mix(color, PAPER * uTint * 1.12, 0.75 * smoothstep(0.030, 0.085, lean));
  color = mix(color, color * 0.38, 0.80 * smoothstep(0.030, 0.080, -lean));
  // Foam, torn at its edges and drawn round.
  float torn = vnoise(q * 3.2 + uTime * 0.2) * 0.6 + vnoise(q * 9.0 - uTime * 0.3) * 0.4;
  float f = smoothstep(0.0, 0.05, foam - 0.12 - torn * 0.55);
  color = mix(color, vec3(0.05, 0.10, 0.14), 0.55 * smoothstep(-0.10, -0.02, foam - 0.12 - torn * 0.55) * (1.0 - f) * step(0.05, foam));
  color = mix(color, vec3(0.93, 0.90, 0.82) * uTint, f);
  // The boat's shade under it.
  vec2 r = q - uBoat.xy; vec2 b = vec2(r.x * uBoat.w - r.y * uBoat.z, r.x * uBoat.z + r.y * uBoat.w) / uHull;
  float shade = 1.0 - smoothstep(0.75, 1.25, length(vec2(b.x, b.y * (0.9 + 0.1 * abs(b.y)))) + (wave - 0.5) * 0.35);
  color = mix(color, color * vec3(0.34, 0.40, 0.50), 0.75 * shade);
  float fish = max(fishAt(q + slope * 1.5, uFishA), max(fishAt(q + slope * 1.5, uFishB), fishAt(q + slope * 1.5, uFishC)));
  color = mix(color, vec3(0.010, 0.045, 0.065) * uTint, fish * (0.62 + 0.25 * grain));
  // Where it meets the land: a wet dark line, a broken white one, and thin enough to see the bottom through.
  float lap = shore + 0.05 * sin(uTime * 0.9 + q.x * 0.6 + q.y * 0.4) + (vnoise(q * 2.2) - 0.5) * 0.10;
  color = mix(color, vec3(0.90, 0.87, 0.78) * uTint, 0.8 * smoothstep(0.10, 0.06, abs(lap - 0.14)) * smoothstep(0.35, 0.55, vnoise(q * 1.7 + uTime * 0.15)));
  float alpha = clamp(mix(0.30, 0.97, smoothstep(0.05, 2.6, depth)) + mirror * 0.75 + f, 0.0, 1.0);
  alpha = mix(alpha, 1.0, smoothstep(30.0, 90.0, dist));
  color *= (vnoise(px * 0.75) * 0.20 + 0.87) * (vnoise(px / 110.0) * 0.14 + 0.93);
  color = mix(uHazeColor, color, exp(-pow(dist * uHaze, 1.4)));
  gl_FragColor = vec4(OUTPUT_SRGB ? toSRGB(color) : color, alpha);
}`;

export function createWater(GFX, scenery) {
  // Rings of points round the middle, close together there and far apart further off.
  const sides = 128, radii = [0]; for (let r = 0.5; r < 900; r += r < 34 ? 0.42 : r * 0.09) radii.push(r);
  const g = new GFX.BufferGeometry(), p = [], idx = [];
  for (const r of radii) for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  for (let i = 0; i + 1 < radii.length; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides); idx.push(a, b, a + sides, b, b + sides, a + sides); }
  g.setAttribute('position', new GFX.BufferAttribute(Float32Array.from(p), 3));
  g.setIndex(new GFX.BufferAttribute(Uint16Array.from(idx), 1));
  let h = new Float32Array(N * N), v = new Float32Array(N * N), foam = new Float32Array(N * N), a2 = new Float32Array(N * N), b2 = new Float32Array(N * N), c2 = new Float32Array(N * N);
  const pixels = new Uint8Array(N * N * 4).fill(128), sheet = new GFX.DataTexture(pixels, N, N);
  sheet.magFilter = sheet.minFilter = GFX.LinearFilter;
  const picture = new GFX.FrameTexture(), under = new GFX.PerspectiveCamera(50, 1, 0.1, 1000), plane = new GFX.Vector4();
  const C = (r, gr, b) => new GFX.Color(r, gr, b), uniforms = {
    uSheet: { value: sheet }, uMap: { value: scenery.map }, uMirror: { value: picture }, uMirrorView: { value: new GFX.Matrix4() }, uAt: { value: new GFX.Vector2(0, 0) }, uTime: { value: 0 }, uBoil: { value: 0 }, uPixel: { value: 1 }, uHaze: { value: 0.002 },
    uHazeColor: { value: C(1, 1, 1) }, uTint: { value: C(1, 1, 1) }, uSky: { value: C(1, 1, 1) }, uZenith: { value: C(1, 1, 1) }, uSun: { value: new GFX.Vector3(0, 1, 0) }, uSunColor: { value: C(1, 1, 1) }, uEye: { value: new GFX.Vector3() },
    uBoat: { value: new GFX.Vector4(0, 0, 0, 1) }, uHull: { value: new GFX.Vector2(1, 3) }, uKeel: { value: new GFX.DataTexture(new Uint8Array(4), 1, 1) }, uKeelBox: { value: new GFX.Vector4(3, -1, 1, 0) }, uAboard: { value: new GFX.Matrix4() }, uFishA: { value: new GFX.Vector4() }, uFishB: { value: new GFX.Vector4() }, uFishC: { value: new GFX.Vector4() },
  };
  const material = new GFX.ShaderMaterial({ name: 'water', uniforms, glsl: { vertex: VERTEX, fragment: FRAGMENT }, transparent: true, depthWrite: true });
  const mesh = new GFX.Mesh(g, material);
  mesh.name = 'water'; mesh.frustumCulled = false; mesh.renderOrder = 5;
  let cx = 0, cz = 0, due = 0, started = false;
  const slide = (src, dst, dx, dz) => { dst.fill(0); for (let j = Math.max(0, -dz); j < Math.min(N, N - dz); j++) for (let i = Math.max(0, -dx); i < Math.min(N, N - dx); i++) dst[j * N + i] = src[(j + dz) * N + i + dx]; };
  function center(x, z) {
    const i = Math.round(x / CELL), j = Math.round(z / CELL), dx = i - cx, dz = j - cz;
    if (!dx && !dz && started) return;
    if (started && Math.abs(dx) < N && Math.abs(dz) < N) { slide(h, a2, dx, dz); [h, a2] = [a2, h]; slide(v, b2, dx, dz); [v, b2] = [b2, v]; slide(foam, c2, dx, dz); [foam, c2] = [c2, foam]; }
    cx = i; cz = j; started = true;
  }
  const cell = (x, z) => [x / CELL - cx + N / 2, z / CELL - cz + N / 2];
  function each(x, z, r, fn) { const [a, b] = cell(x, z), q = Math.max(0.8, r / CELL), R = Math.ceil(q * 1.6); for (let j = Math.max(2, Math.floor(b - R)); j <= Math.min(N - 3, b + R); j++) for (let i = Math.max(2, Math.floor(a - R)); i <= Math.min(N - 3, a + R); i++) { const d = Math.hypot(i - a, j - b) / q; if (d < 1.6) fn(j * N + i, Math.exp(-d * d * 2.2)); } }
  function step() {
    for (let j = 1; j < N - 1; j++) for (let i = 1, o = j * N + 1; i < N - 1; i++, o++) v[o] = (v[o] + ((h[o - 1] + h[o + 1] + h[o - N] + h[o + N]) * 0.25 - h[o]) * 0.52) * 0.985;
    for (let o = 0; o < N * N; o++) { h[o] = (h[o] + v[o]) * 0.996; foam[o] *= 0.982; }
  }
  return {
    mesh, uniforms,
    /** The boat's shape (skipper.js's shapeOf: `wide` its half widths, `along` from stern to bow by `up` from `low` to `high`): there is no water in the boat. */
    hull({ along, up, half, low, high, wide }) {
      const most = Math.max(0.01, ...wide), shape = new Uint8Array(along * up * 4);
      wide.forEach((w, i) => { shape[i * 4] = Math.round((w / most) * 255); });
      uniforms.uKeel.value.dispose();
      const t = uniforms.uKeel.value = new GFX.DataTexture(shape, along, up);
      t.magFilter = t.minFilter = GFX.LinearFilter; t.needsUpdate = true;
      uniforms.uKeelBox.value.set(half, low, high, most);
    },
    /** A push down (or up) on it at (x, z), `r` meters across. */
    poke(x, z, r, depth) { each(x, z, r, (o, k) => { h[o] = clamp(h[o] - depth * k, -0.42, 0.42); }); },
    froth(x, z, r, much) { each(x, z, r, (o, k) => { foam[o] = Math.min(1, Math.max(foam[o], much * k)); }); },
    /** A splash: a hole knocked in it and a scatter of white. */
    splash(x, z, size = 1) { this.poke(x, z, 0.45 * size, 0.34 * Math.min(1.1, size)); this.froth(x, z, 0.6 * size, 0.95); for (let i = 0; i < 7 * size; i++) { const a = Math.random() * 6.28, r = (0.4 + Math.random() * 0.8) * size; this.froth(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.25, 0.75); } },
    /** Takes the picture that hangs in it upside down: what an eye as far under the water as the camera is over it would see, of what is over it. */
    reflect(renderer, scene, camera, scale = 0.6) {
      const e = camera.matrixWorld.elements, p = camera.position;
      under.position.set(p.x, -p.y, p.z);
      under.up.set(0, 1, 0);
      under.lookAt(p.x - e[8], -p.y + e[9], p.z - e[10]);
      under.updateMatrixWorld();
      under.projectionMatrix.copy(camera.projectionMatrix);
      // Its near plane is laid along the water, so nothing below that gets in the way.
      const v = under.matrixWorldInverse.elements, m = under.projectionMatrix.elements, n = [v[4], v[5], v[6]], d = -(n[0] * v[12] + n[1] * v[13] + n[2] * v[14]) + 0.03;
      plane.set(n[0], n[1], n[2], d);
      const qx = (Math.sign(plane.x) + m[8]) / m[0], qy = (Math.sign(plane.y) + m[9]) / m[5], qw = (1 + m[10]) / m[14], k = 2 / (plane.x * qx + plane.y * qy - plane.z + plane.w * qw);
      m[2] = plane.x * k; m[6] = plane.y * k; m[10] = plane.z * k + 1; m[14] = plane.w * k;
      uniforms.uMirrorView.value.multiplyMatrices(under.projectionMatrix, under.matrixWorldInverse);
      mesh.visible = false;
      renderer.capture(scene, under, picture, { scale });
      mesh.visible = true;
    },
    level: (x, z, t) => 0.022 * Math.sin(x * 0.55 + t * 1.1) + 0.018 * Math.sin(z * 0.7 - t * 0.9 + x * 0.2),
    update(dt, time, camera, focus) {
      center(focus.x, focus.z);
      due += dt; let n = 0;
      while (due > 1 / 40 && n++ < 3) { step(); due -= 1 / 40; }
      if (due > 0.1) due = 0;
      for (let o = 0; o < N * N; o++) { pixels[o * 4] = clamp(127.5 + h[o] * 159, 0, 255); pixels[o * 4 + 1] = foam[o] * 255; }
      sheet.needsUpdate = true;
      uniforms.uAt.value.set((cx - 0.5) * CELL + CELL * 0.5, (cz - 0.5) * CELL + CELL * 0.5);
      uniforms.uTime.value = time; uniforms.uBoil.value = Math.floor(time * 6) % 64; uniforms.uEye.value.copy(camera.position);
      mesh.position.set(Math.round(focus.x / CELL) * CELL, 0, Math.round(focus.z / CELL) * CELL);
      mesh.updateMatrixWorld();
    },
  };
}
