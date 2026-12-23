/** The sky over the lake through the day, washed and hatched, and the light it gives everything under it. */
import { clamp, lerp } from './util.js';

const hex = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const hour = (at, name, low, zenith, cloud, sun, haze, tint, dark = 0) => ({ at, name, low: hex(low), zenith: hex(zenith), cloud: hex(cloud), sun: hex(sun), haze: hex(haze), tint, dark });
/** The hours: when (0 to 24), and the colors of each. */
const HOURS = [
  hour(0, 'Night', '#33466e', '#141d3c', '#4a5c86', '#e9efff', '#2f4166', [0.34, 0.42, 0.72], 1),
  hour(4.8, 'Night', '#3d4f78', '#18224a', '#56678f', '#e9efff', '#384a72', [0.36, 0.44, 0.72], 1),
  hour(6.2, 'First Light', '#f4b28a', '#6b7fae', '#fbd5b0', '#ffd98a', '#d9a693', [0.92, 0.76, 0.72], 0.15),
  hour(8, 'Morning', '#f7dfae', '#7fb2c9', '#fff4dc', '#fff0b0', '#dfd6b8', [1.04, 0.97, 0.88]),
  hour(12, 'Midday', '#d9e6d8', '#5fa3c8', '#fffaf0', '#fff6cf', '#cbd9d0', [1.05, 1.03, 0.98]),
  hour(16.5, 'Afternoon', '#f3e0b0', '#6fa5bd', '#fff3d8', '#ffeeb0', '#d9d3b4', [1.07, 0.99, 0.87]),
  hour(18.6, 'Golden Hour', '#f9b45c', '#7d8fae', '#ffd79a', '#ffcf5c', '#e8b478', [1.12, 0.86, 0.62]),
  hour(19.9, 'Sundown', '#e8693f', '#5a5690', '#f79a6a', '#ff9a4a', '#c0685a', [0.90, 0.60, 0.60], 0.2),
  hour(21.2, 'Dusk', '#6d5a8c', '#232c58', '#7d6c9c', '#e9efff', '#54507e', [0.50, 0.48, 0.72], 0.8),
  hour(24, 'Night', '#33466e', '#141d3c', '#4a5c86', '#e9efff', '#2f4166', [0.34, 0.42, 0.72], 1),
];
export function lightAt(t) {
  const h = ((t % 24) + 24) % 24; let i = 0;
  while (i < HOURS.length - 2 && HOURS[i + 1].at <= h) i++;
  const a = HOURS[i], b = HOURS[i + 1], u = clamp((h - a.at) / (b.at - a.at)), mix = (k) => a[k].map((v, q) => lerp(v, b[k][q], u));
  const up = (h - 5.7) / 14.4, night = h < 5.7 || h > 20.1, s = night ? (((h + 24 - 20.1) % 24) / 9.6) : up, e = Math.sin(Math.PI * clamp(s)) * (night ? 0.75 : 0.95) + 0.02, az = lerp(-1.35, 1.35, s), c = Math.cos(e);
  return { hour: h, name: (u < 0.5 ? a : b).name, low: mix('low'), zenith: mix('zenith'), cloud: mix('cloud'), sun: mix('sun'), haze: mix('haze'), tint: mix('tint'), dark: lerp(a.dark, b.dark, u), night, way: [Math.sin(az) * c, Math.sin(e), -Math.cos(az) * c] };
}

const VERTEX = `varying vec3 vWay;
void main() { vWay = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; gl_Position.z = p.w * 0.99999; }`;
const FRAGMENT = `uniform vec3 uLow; uniform vec3 uZenith; uniform vec3 uCloud; uniform vec3 uSunColor; uniform vec3 uSun; uniform vec3 uHazeColor; uniform float uDark; uniform float uMoon; uniform float uTime; uniform float uBoil; uniform float uPixel;
varying vec3 vWay;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { return 0.5 * vnoise(p) + 0.27 * vnoise(p * 2.03 + 5.0) + 0.15 * vnoise(p * 4.1 + 9.0) + 0.08 * vnoise(p * 8.3); }
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
float strokes(vec2 px, float angle, float gap, float seed) { vec2 d = vec2(cos(angle), sin(angle)), n = vec2(-d.y, d.x); float s = dot(px, n) / gap, t = dot(px, d), row = floor(s), len = gap * (9.0 + 9.0 * hash12(vec2(row, seed))), u = (t + hash12(vec2(row, seed + 2.0)) * len) / len; float w = (hash12(vec2(floor(u), row)) - 0.5) * 0.4; return (1.0 - smoothstep(0.10, 0.34, abs(fract(s + w) - 0.5))) * pow(sin(3.14159 * fract(u)), 0.6) * step(0.18, hash12(vec2(row * 3.0 + floor(u), seed + 5.0))); }
void main() {
  vec3 d = normalize(vWay); vec2 px = gl_FragCoord.xy / uPixel; vec2 drawn = px + floor(uBoil / 3.0) * 31.0;
  float up = max(d.y, 0.0);
  float bank = up + (vnoise(vec2(atan(d.x, -d.z) * 5.0, up * 14.0)) - 0.5) * 0.07;
  vec3 color = mix(uLow, uZenith, smoothstep(0.02, 0.62, bank));
  color = mix(uHazeColor, color, smoothstep(-0.01, 0.13, d.y));
  // Pencil laid over the wash, heavier up where it is deepest.
  float s = strokes(drawn, 0.62, 5.0, 3.0);
  color = mix(color, color * vec3(0.80, 0.86, 0.95), s * 0.42 * smoothstep(0.1, 0.55, bank));
  // The sun (or the moon): a disc, a ring left round it, and rays ruled out from it.
  float a = acos(clamp(dot(d, uSun), -1.0, 1.0)); vec3 rx = normalize(cross(uSun, vec3(0.0, 1.0, 0.0))), ry = cross(rx, uSun); float turn = atan(dot(d, ry), dot(d, rx));
  float r = 0.058; float glow = exp(-a * 4.2);
  color = mix(color, uSunColor, glow * 0.45 * (1.0 - uDark * 0.6));
  float ray = smoothstep(0.62, 0.80, vnoise(vec2(turn * 7.0 + floor(uBoil / 2.0) * 0.7, 3.0))) * smoothstep(0.075, 0.10, a) * smoothstep(0.34, 0.12, a);
  color = mix(color, uSunColor * 1.05, ray * 0.55 * (1.0 - uMoon));
  color = mix(color, uSunColor * 1.08, smoothstep(r + 0.002, r - 0.002, a));
  color = mix(color, color * 0.80, smoothstep(0.0035, 0.0010, abs(a - r)) * 0.8);
  if (uMoon > 0.5) color = mix(color, color * 0.80, smoothstep(0.55, 0.60, vnoise(vec2(dot(d, rx), dot(d, ry)) * 60.0)) * step(a, r - 0.004));
  // Stars, ticked in.
  vec2 g = vec2(atan(d.x, -d.z) * 26.0, d.y * 34.0), c = floor(g), f = fract(g) - 0.5 - (vec2(hash12(c), hash12(c + 7.0)) - 0.5) * 0.7; float tw = 0.6 + 0.4 * sin(uTime * 2.0 + hash12(c) * 40.0);
  float star = step(0.80, hash12(c + 3.0)) * max(smoothstep(0.045, 0.0, abs(f.x)) * smoothstep(0.17, 0.0, abs(f.y)), smoothstep(0.045, 0.0, abs(f.y)) * smoothstep(0.13, 0.0, abs(f.x)));
  color = mix(color, vec3(0.95, 0.92, 0.80), star * tw * uDark * smoothstep(0.08, 0.25, d.y));
  // Clouds: heaps of round puffs on a flat bottom, each puff drawn over the last, white where it faces the sun and hatched under.
  if (d.y > 0.0) {
    float az = atan(d.x, -d.z), el = asin(clamp(d.y, 0.0, 1.0));
    for (int layer = 0; layer < 2; layer++) {
      float L = float(layer), count = layer == 0 ? 15.0 : 8.0, size = layer == 0 ? 0.30 : 0.62, base = layer == 0 ? 0.125 : 0.235;
      float u = (az + uTime * (0.0012 + 0.0016 * L)) / 6.2831853 * count, here = floor(u);
      for (int c = -1; c <= 1; c++) {
        float cell = here + float(c), id = mod(cell, count) + L * 40.0 + 2.0;
        if (hash12(vec2(id, 1.0)) < 0.24) continue;
        float k = size * (0.55 + 0.65 * hash12(vec2(id, 2.0)));
        vec2 p = vec2((u - cell - 0.5 - (hash12(vec2(id, 3.0)) - 0.5) * 0.5) * 6.2831853 / count, el - base - (hash12(vec2(id, 4.0)) - 0.35) * 0.09 * (1.0 + L * 1.2)) / k;
        if (abs(p.x) > 1.0 || p.y < -0.04 || p.y > 0.75) continue;
        p += (vec2(vnoise(p * 9.0 + id), vnoise(p * 9.0 + id + 30.0)) - 0.5) * 0.045;
        for (int i = 0; i < 11; i++) {
          float f = float(i), h1 = hash12(vec2(id, f + 10.0)), h2 = hash12(vec2(id, f + 30.0));
          // (The tall ones in the middle first; the low ones, all along the bottom, over them.)
          float row = i < 3 ? 0.0 : i < 6 ? 1.0 : 2.0, n = i < 3 ? 3.0 : i < 6 ? 3.0 : 5.0, at = (i < 3 ? f : i < 6 ? f - 3.0 : f - 6.0);
          vec2 mid = vec2((at / (n - 1.0) - 0.5) * (row < 0.5 ? 0.52 : row < 1.5 ? 0.92 : 1.42) + (h1 - 0.5) * 0.2, (row < 0.5 ? 0.30 : row < 1.5 ? 0.19 : 0.06) + (h2 - 0.5) * 0.10);
          float r = (row < 0.5 ? 0.22 : row < 1.5 ? 0.21 : 0.17) * (0.8 + 0.45 * h2) * (1.0 - 0.35 * abs(mid.x));
          vec2 o = (p - mid) / r; float q = length(o);
          float flat_ = smoothstep(-0.004, 0.004, p.y - 0.012 * sin(p.x * 21.0 + id));
          float cover = smoothstep(1.0, 0.985, q) * flat_;
          if (cover <= 0.0) continue;
          float turned = dot(o, normalize(vec2(-0.45, 0.9))) + 0.6 * (p.y - 0.12);
          float shade = 1.0 - smoothstep(-0.30, 0.05, turned + (vnoise(p * 13.0) - 0.5) * 0.5);
          vec3 body = mix(uCloud, mix(uCloud, mix(uZenith, uLow, 0.45), 0.55), shade);
          body = mix(body, body * vec3(0.72, 0.76, 0.88), strokes(drawn, 1.02, 5.5, 8.0) * 0.55 * shade);
          // Its edge in pencil, heavier on the shaded side, and lost here and there.
          float line = smoothstep(0.945, 0.985, q) * smoothstep(0.34, 0.62, vnoise(p * 11.0 + f * 3.0 + id)) * (0.35 + 0.65 * shade);
          body = mix(body, body * vec3(0.52, 0.52, 0.64), line * 0.62);
          color = mix(color, mix(body, uHazeColor, (1.0 - L) * 0.30), cover * 0.97);
        }
      }
    }
  }
  color *= (vnoise(px * 0.75) * 0.16 + 0.90) * (vnoise(px / 110.0) * 0.12 + 0.94);
  gl_FragColor = vec4(OUTPUT_SRGB ? toSRGB(color) : color, 1.0);
}`;

export function createSky(GFX) {
  const C = () => ({ value: new GFX.Color(1, 1, 1) }), uniforms = { uLow: C(), uZenith: C(), uCloud: C(), uSunColor: C(), uHazeColor: C(), uSun: { value: new GFX.Vector3(0, 1, 0) }, uDark: { value: 0 }, uMoon: { value: 0 }, uTime: { value: 0 }, uBoil: { value: 0 }, uPixel: { value: 1 } };
  const mesh = new GFX.Mesh(new GFX.SphereGeometry(10, 48, 24), new GFX.ShaderMaterial({ name: 'sky', uniforms, glsl: { vertex: VERTEX, fragment: FRAGMENT }, side: GFX.BackSide, depthWrite: false }));
  mesh.name = 'sky'; mesh.frustumCulled = false; mesh.renderOrder = -10;
  return {
    mesh, uniforms,
    set(l, time) {
      uniforms.uLow.value.setRGB(...l.low); uniforms.uZenith.value.setRGB(...l.zenith); uniforms.uCloud.value.setRGB(...l.cloud); uniforms.uSunColor.value.setRGB(...l.sun); uniforms.uHazeColor.value.setRGB(...l.haze);
      uniforms.uSun.value.set(...l.way); uniforms.uDark.value = l.dark; uniforms.uMoon.value = l.night ? 1 : 0; uniforms.uTime.value = time; uniforms.uBoil.value = Math.floor(time * 6) % 60;
    },
  };
}
