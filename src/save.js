/** What is kept between visits: records, the rig, and the settings. */
import { saveSlot } from 'madness-engine/storage';

const FRESH = () => ({ journal: {}, best: 0, wins: 0, rig: { boat: 'bass', boats: {}, rod: { type: 'casting', palette: 'whistle', name: 'Setsuko' }, lure: 'spinnerbait', patterns: {}, outfit: 'Bass Navy', look: {}, gear: {}, patch: null }, settings: { music: 0.5, sfx: 0.9, fine: true, rumble: true }, told: {} });
export function createSave(store) {
  const slot = saveSlot('jakes-pro-fishin.v1', store), data = FRESH(), was = slot.read();
  if (was && typeof was === 'object') for (const k of Object.keys(data)) if (typeof was[k] === typeof data[k]) data[k] = data[k] && typeof data[k] === 'object' ? { ...data[k], ...was[k] } : was[k];
  return {
    data,
    keep() { slot.write(data); },
    /** Writes a catch down. Says whether it is the first of its kind, and whether it is the biggest. */
    log({ kind, pounds, length }) {
      const was_ = data.journal[kind], first = !was_, record = !was_ || pounds > was_.pounds;
      data.journal[kind] = { count: (was_?.count ?? 0) + 1, pounds: Math.max(pounds, was_?.pounds ?? 0), length: Math.max(length, was_?.length ?? 0) };
      slot.write(data);
      return { first, record };
    },
  };
}
