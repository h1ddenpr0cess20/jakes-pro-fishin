/** Where all this is looked at from. */
import { ground } from './lake.js';
import { clamp, lerp, smooth, toward, wrap } from './util.js';

export function createCamera(world) {
  const { GFX, camera, stage, scenery } = world, at = new GFX.Vector3(20, 3, 118), look = new GFX.Vector3(8, 1.5, 140), wantAt = new GFX.Vector3(), wantLook = new GFX.Vector3(), base = 46;
  let yaw = 0, pitch = 0, idle = 0, fov = base, shake = 0, cut = true, far = 0, arm = 1;
  stage.focus = look;
  return {
    at, look,
    get yaw() { return Math.atan2(look.x - at.x, look.z - at.z); },
    cut() { cut = true; }, kick(k) { shake = Math.max(shake, k); }, center() { yaw = pitch = 0; },
    update(dt, { mode, skipper, input, towing = false, aim = 0, target = null, time, orbit = null }) {
      const shape = innerWidth / Math.max(1, innerHeight);
      if (camera.aspect !== shape) { camera.aspect = shape; camera.updateProjectionMatrix(); }
      const b = skipper.boat.state, { length } = skipper.boat.info, narrow = clamp(1.35 / camera.aspect, 1, 2.1);
      if (mode !== 'fish' && mode !== 'fight') { yaw -= input.dragX * 0.005; pitch = clamp(pitch + input.dragY * 0.003, -0.25, 0.7); }
      const [turn, tilt] = input.look; if (turn || tilt) { yaw -= turn * 2.4 * dt; pitch = clamp(pitch - tilt * 1.1 * dt, -0.25, 0.7); }
      if (input.drag || turn || tilt) idle = 0; else idle += dt;
      let rate = 5, zoom = base;
      // (Trolling, from further up and back: the boards out to the sides show, and the lines.)
      far = toward(far, mode === 'drive' && towing ? 1 : 0, 1.6, dt);
      if (mode === 'drive') {
        if (idle > 1.6 && Math.abs(b.speed) > 1) { yaw = toward(yaw, 0, 1.5, dt); pitch = toward(pitch, 0, 1.5, dt); }
        const h = b.heading + yaw + Math.PI, d = (length * 0.86 + 3.0 + Math.min(3, Math.abs(b.speed) * 0.12)) * (0.82 + 0.18 * narrow) + far * 4.5, S = Math.sin(h), C = Math.cos(h);
        wantAt.set(b.x + S * d * Math.cos(pitch), 2.35 + length * 0.07 + far * 2.6 + d * Math.sin(pitch), b.z + C * d * Math.cos(pitch));
        wantLook.set(b.x - S * lerp(5, 2, far), 1.15 - far * 0.5 + Math.min(0.5, narrow * 0.3), b.z - C * lerp(5, 2, far));
        zoom = base + Math.min(12, Math.abs(b.speed) * 0.55); rate = 6;
      } else if (mode === 'fish' || mode === 'fight') {
        const p = skipper.at(), S = Math.sin(aim), C = Math.cos(aim), far = target ? Math.hypot(target.x - p.x, target.z - p.z) : 14, fight = mode === 'fight', back = (fight ? 3.3 : 3.5) * narrow, side = 0.95;
        // (Over his right shoulder: his rod is in the picture and he is not in the way of it.)
        wantAt.set(p.x - S * back - C * side, p.y + 2.25 + (fight ? 0.35 : 0) + (narrow - 1) * 0.7, p.z - C * back + S * side);
        const reach = target ? clamp(far * 0.55, 3.5, 11) : 9;
        wantLook.set(p.x + S * reach, p.y + (target ? lerp(0.95, 0.1, smooth(4, 20, far)) : 0.75), p.z + C * reach);
        if (target && fight) wantLook.y += clamp(target.y, 0, 1.4) * 0.35;
        zoom = target ? lerp(base + 3, base - 8, smooth(8, 26, far)) : base; rate = fight ? 4 : 5;
      } else if (mode === 'land') {
        const p = skipper.at(), h = b.heading + skipper.state.face + 0.28 + yaw * 0.6 + 0.10 * Math.sin(time * 0.35), d = 2.75 * (0.75 + narrow * 0.3);
        wantAt.set(p.x + Math.sin(h) * d, p.y + 1.42 + Math.sin(pitch) * 1.5, p.z + Math.cos(h) * d);
        const s = 0.46 * (narrow > 1.05 ? 0 : 1); wantLook.set(p.x + Math.cos(h) * s, p.y + 1.24 - (narrow - 1) * 0.35, p.z - Math.sin(h) * s); rate = 3.2; zoom = 42;
      } else if (orbit) {
        const { from, d, h, y, aside = 0, spin = 0 } = orbit, a = h + yaw + spin * time, D = d * (0.6 + narrow * 0.4), shift = aside * d * (narrow > 1.05 ? 0 : 1), C = Math.cos(a), S = Math.sin(a);
        wantAt.set(from.x + S * D * Math.cos(y + pitch), from.y + D * Math.sin(y + pitch), from.z + C * D * Math.cos(y + pitch));
        wantLook.set(from.x + C * shift, from.y - (narrow > 1.05 ? D * 0.16 : 0), from.z - S * shift); rate = 3.5; zoom = 40;
      }
      wantAt.y = Math.max(wantAt.y, ground(wantAt.x, wantAt.z) + 0.7, 0.45);
      const k = cut ? 1 : 1 - Math.exp(-rate * dt);
      // (Going fast it is carried along with the boat, so that it does not lag.)
      if (!cut && mode === 'drive') { const sn = Math.sin(b.heading) * b.speed * dt, cs = Math.cos(b.heading) * b.speed * dt; at.x += sn; at.z += cs; look.x += sn; look.z += cs; }
      at.lerp(wantAt, k); look.lerp(wantLook, k); fov = lerp(fov, zoom, cut ? 1 : 1 - Math.exp(-2.5 * dt));
      shake = Math.max(0, shake - dt * 1.6);
      // Nothing solid is let in between: it comes in at once, and goes back out easily.
      const p = skipper.at(), pivot = orbit && mode === 'orbit' ? [orbit.from.x, orbit.from.y, orbit.from.z] : [p.x, p.y + 1.5, p.z];
      arm = scenery.solids.reach(pivot, at.toArray(), cut ? 1 : toward(arm, 1, 2.5, dt)); cut = false;
      camera.position.set(...pivot).lerp(at, arm);
      skipper.uncover(mode === 'drive' || mode === 'orbit' ? null : camera.position);
      if (shake) { camera.position.x += Math.sin(time * 61) * shake * 0.05; camera.position.y += Math.sin(time * 47) * shake * 0.05; }
      if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
      camera.lookAt(look);
      camera.updateMatrixWorld();
    },
    turned: (a) => wrap(a - Math.atan2(look.x - at.x, look.z - at.z)),
  };
}
