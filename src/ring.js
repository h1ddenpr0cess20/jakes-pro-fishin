/** The ring drawn on the water where a cast would come down: a few loose turns of a white pencil. */
import { clamp } from './util.js';

export function createRing(GFX, scene) {
  const turns = 3, N = 150, position = new Float32Array((N + 1) * 6), index = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * turns * Math.PI * 2, r = 0.62 + 0.05 * Math.sin(a * 0.7 + 1) + 0.03 * Math.sin(a * 2.3), w = 0.014 + 0.012 * Math.sin((i / N) * Math.PI) + 0.004 * Math.sin(i * 1.7), c = Math.cos(a), s = Math.sin(a);
    position.set([c * (r - w), 0, s * (r - w), c * (r + w), 0, s * (r + w)], i * 6);
    if (i < N) { const o = i * 2; index.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  }
  const geometry = new GFX.BufferGeometry();
  geometry.setAttribute('position', new GFX.BufferAttribute(position, 3)); geometry.setIndex(index);
  const mesh = new GFX.Mesh(geometry, new GFX.MeshBasicMaterial({ name: 'casting ring', color: new GFX.Color('#fff6dc'), transparent: true, opacity: 0.95, side: GFX.DoubleSide, depthWrite: false }));
  mesh.renderOrder = 5; mesh.visible = false; mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    update(at, time, camera) {
      mesh.visible = !!at;
      if (!at) return;
      const k = clamp(Math.hypot(at[0] - camera.position.x, at[1] - camera.position.z) / 14, 0.9, 2.2);
      mesh.position.set(at[0], 0.07, at[1]); mesh.rotation.y = Math.floor(time * 8) * 1.7; mesh.scale.set(k, 1, k);
    },
  };
}
