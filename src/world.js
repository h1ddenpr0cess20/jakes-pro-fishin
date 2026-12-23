/** The stage, the lake, its water and its sky, all drawn by one pencil. */
import * as GFX from 'madness-engine/gfx';
import { createSketch } from 'madness-engine/sketch';
import { createStage } from 'madness-engine/stage';
import { buildScenery } from './scenery.js';
import { createSky, lightAt } from './sky.js';
import { createWater } from './water.js';

export { GFX };
const HAZE = 1 / 640;

export async function createWorld(host, { pixelRatio = 1.5 } = {}) {
  const stage = await createStage(host, { preference: 'webgl', shadows: false, pixelRatio, backdrop: '#cfc6b4', label: "Jake's Pro Fishin'", lens: { distance: 10, fov: 46 }, depth: { far: 1100, most: 0.15, ratio: 0.03 } });
  const { scene, camera, renderer } = stage;
  // (The stage's own backdrop is not wanted: the sky here is drawn.)
  for (const o of scene.children) if (o.isMesh) o.visible = false;
  const ratio = renderer.getPixelRatio(), sketch = createSketch(GFX, { pixelRatio: ratio, haze: HAZE }), scenery = buildScenery(GFX), water = createWater(GFX, scenery), sky = createSky(GFX);
  // Trees and buildings are drawn round with a line as thick as they are big.
  sketch.add(scenery.plain, { lines: false });
  sketch.add(scenery.lined, { ink: 9 });
  scene.add(sky.mesh, scenery.group, water.mesh);
  water.uniforms.uPixel.value = sky.uniforms.uPixel.value = ratio;
  water.uniforms.uHaze.value = HAZE;
  let light = lightAt(8);
  return {
    GFX, stage, scene, camera, renderer, sketch, scenery, water, sky, ratio, haze: HAZE,
    get light() { return light; },
    setHour(h, time) {
      light = lightAt(h);
      sky.set(light, time);
      sketch.set({ hazeColor: light.haze, tint: light.tint });
      const u = water.uniforms;
      u.uHazeColor.value.setRGB(...light.haze); u.uTint.value.setRGB(...light.tint); u.uSky.value.setRGB(...light.low); u.uZenith.value.setRGB(...light.zenith); u.uSun.value.set(...light.way); u.uSunColor.value.setRGB(...light.sun);
    },
  };
}
