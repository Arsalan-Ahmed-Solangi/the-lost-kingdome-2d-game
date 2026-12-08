import { ColliderBox, ColliderCylinder, MissionConfig } from '../types/game';
import { groundHeightAt } from './missions';

export interface FoliageInstance {
  x: number;
  y: number;
  z: number;
  s: number;
  rot: number;
  tint: string;
}

export interface MissionFoliage {
  trees: FoliageInstance[];
  rocks: FoliageInstance[];
  crystals: FoliageInstance[];
  extraCylinders: ColliderCylinder[];
  extraBoxes: ColliderBox[];
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const foliageCache = new Map<number, MissionFoliage>();

export function getMissionWorldProps(mission: MissionConfig): MissionFoliage {
  const cached = foliageCache.get(mission.id);
  if (cached) return cached;

  const rng = seededRandom(mission.id * 9173 + 41);
  const trees: FoliageInstance[] = [];
  const rocks: FoliageInstance[] = [];
  const crystals: FoliageInstance[] = [];
  const extraCylinders: ColliderCylinder[] = [];
  const extraBoxes: ColliderBox[] = [];

  const isClear = (x: number, z: number) => {
    if (Math.hypot(x - mission.playerSpawn.x, z - mission.playerSpawn.z) < 5.5) return false;
    for (const inter of mission.interactables) {
      if (Math.hypot(x - inter.position.x, z - inter.position.z) < 4.8) return false;
    }
    for (const st of mission.structures) {
      if (Math.hypot(x - st.position.x, z - st.position.z) < 6.2) return false;
    }
    for (const cz of mission.climbZones) {
      if (Math.hypot(x - cz.x, z - cz.z) < 4.5) return false;
    }
    for (const trap of mission.traps) {
      if (Math.hypot(x - trap.position.x, z - trap.position.z) < 3.8) return false;
    }
    for (const box of mission.colliders) {
      if (
        Math.abs(x - box.x) < box.halfW + 2.2 &&
        Math.abs(z - box.z) < box.halfD + 2.2
      ) {
        return false;
      }
    }
    if (mission.hasRiver && Math.abs(x - mission.hasRiver.xCenter) < mission.hasRiver.width * 0.85) {
      return false;
    }
    if (mission.hasLake && Math.hypot(x - mission.hasLake.x, z - mission.hasLake.z) < mission.hasLake.radius + 2.5) {
      return false;
    }
    if (mission.hasWaterfall && Math.hypot(x - mission.hasWaterfall.x, z - mission.hasWaterfall.z) < 8) {
      return false;
    }
    // Keep central avenue clear
    if (Math.abs(x) < 4.5 && z > -34 && z < 34) return false;
    return true;
  };

  // 1. Trees
  const treeCount = mission.id === 1 ? 85 : mission.id === 4 ? 32 : 0;
  let attempts = 0;
  while (trees.length < treeCount && attempts < 700) {
    attempts++;
    const angle = rng() * Math.PI * 2;
    const dist = 10 + rng() * (mission.playAreaRadius + 10);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (!isClear(x, z)) continue;
    const y = groundHeightAt(x, z, mission.id);
    if (y > 2.0 && dist < mission.playAreaRadius) continue;
    const palette = ['#265429', '#2e6331', '#1e4522', '#386e33'];
    const s = 0.85 + rng() * 0.65;
    trees.push({
      x,
      y,
      z,
      s,
      rot: rng() * Math.PI * 2,
      tint: palette[Math.floor(rng() * palette.length)],
    });
    if (dist <= mission.playAreaRadius + 2) {
      extraCylinders.push({ id: `tree_col_${trees.length}`, x, z, radius: 0.55 * s });
    }
  }

  // 2. Boulders / Rocks
  const rockCount = 55;
  attempts = 0;
  while (rocks.length < rockCount && attempts < 600) {
    attempts++;
    const angle = rng() * Math.PI * 2;
    const dist = 8 + rng() * (mission.playAreaRadius + 8);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (!isClear(x, z)) continue;
    // Keep rocks clear of other rocks
    if (rocks.some((r) => Math.hypot(r.x - x, r.z - z) < 2.6)) continue;
    const y = groundHeightAt(x, z, mission.id);
    const s = 0.7 + rng() * 1.25;
    rocks.push({
      x,
      y,
      z,
      s,
      rot: rng() * Math.PI * 2,
      tint: mission.id === 3 ? '#2c3347' : '#585a52',
    });
    if (dist <= mission.playAreaRadius + 2) {
      extraCylinders.push({ id: `rock_col_${rocks.length}`, x, z, radius: 0.98 * s });
    }
  }

  // 3. Glowing Crystals (Cavern & Sanctum)
  const crystalCount = mission.id === 3 ? 65 : mission.id === 5 ? 36 : 0;
  attempts = 0;
  while (crystals.length < crystalCount && attempts < 600) {
    attempts++;
    const angle = rng() * Math.PI * 2;
    const dist = 9 + rng() * (mission.playAreaRadius + 4);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (!isClear(x, z)) continue;
    const y = groundHeightAt(x, z, mission.id);
    const s = 0.6 + rng() * 1.2;
    const cPalette = mission.id === 3 ? ['#35e8ff', '#9c6bff', '#3effb8'] : ['#6be0ff', '#ffd166', '#8a9eff'];
    crystals.push({
      x,
      y,
      z,
      s,
      rot: rng() * Math.PI * 2,
      tint: cPalette[Math.floor(rng() * cPalette.length)],
    });
    if (dist <= mission.playAreaRadius + 2) {
      extraCylinders.push({ id: `crys_col_${crystals.length}`, x, z, radius: 0.62 * s });
    }
  }

  // 4. Colliders for all Structures (braziers, statues, pillars, arches, temple pyramid, aqueducts, bridge rails)
  for (const st of mission.structures) {
    const rot = st.rotationY || 0;
    const sc = st.scale || 1;
    if (st.kind === 'brazier') {
      extraCylinders.push({ id: `st_${st.id}`, x: st.position.x, z: st.position.z, radius: 0.65 });
    } else if (st.kind === 'statue') {
      extraCylinders.push({ id: `st_${st.id}`, x: st.position.x, z: st.position.z, radius: 1.3 });
    } else if (st.kind === 'ruin_pillar') {
      extraCylinders.push({ id: `st_${st.id}`, x: st.position.x, z: st.position.z, radius: 1.05 });
    } else if (st.kind === 'stone_arch') {
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      extraCylinders.push(
        { id: `st_${st.id}_l`, x: st.position.x - 3.2 * cos, z: st.position.z + 3.2 * sin, radius: 0.8 },
        { id: `st_${st.id}_r`, x: st.position.x + 3.2 * cos, z: st.position.z - 3.2 * sin, radius: 0.8 }
      );
    } else if (st.kind === 'aqueduct') {
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      [-8, 0, 8].forEach((ox, idx) => {
        extraCylinders.push({
          id: `st_${st.id}_${idx}`,
          x: st.position.x + ox * cos,
          z: st.position.z - ox * sin,
          radius: 1.25,
        });
      });
    } else if (st.kind === 'temple_pyramid') {
      extraBoxes.push({
        id: `st_${st.id}_body`,
        x: st.position.x,
        y: st.position.y + 4,
        z: st.position.z - 2.5,
        halfW: 11 * sc,
        halfH: 5 * sc,
        halfD: 5.0 * sc,
      });
    } else if (st.kind === 'bridge') {
      const sx = st.size?.x || 13;
      const sz = st.size?.z || 4.8;
      // Guard rails along the North and South edges of the bridge
      extraBoxes.push(
        {
          id: `st_${st.id}_rail_n`,
          x: st.position.x,
          y: st.position.y + 0.8,
          z: st.position.z - sz / 2 + 0.15,
          halfW: sx / 2,
          halfH: 1.2,
          halfD: 0.25,
        },
        {
          id: `st_${st.id}_rail_s`,
          x: st.position.x,
          y: st.position.y + 0.8,
          z: st.position.z + sz / 2 - 0.15,
          halfW: sx / 2,
          halfH: 1.2,
          halfD: 0.25,
        }
      );
    }
  }

  // 5. Waterfall cliff solid wall & flank boulders
  if (mission.hasWaterfall) {
    const wf = mission.hasWaterfall;
    extraBoxes.push({
      id: 'wf_cliff_wall',
      x: wf.x,
      y: wf.y + wf.height / 2,
      z: wf.z - 2.2,
      halfW: wf.width / 2 + 4,
      halfH: wf.height / 2 + 2,
      halfD: 2.8,
    });
    extraCylinders.push(
      { id: 'wf_boulder_l', x: wf.x - (wf.width / 2 + 2.5), z: wf.z, radius: 3.1 },
      { id: 'wf_boulder_r', x: wf.x + (wf.width / 2 + 2.5), z: wf.z, radius: 3.1 }
    );
  }

  // 6. Colliders for physical Interactable Pedestals, Tablets, Chests, Shrines
  for (const inter of mission.interactables) {
    if (inter.type === 'ancient_door') continue;
    const rad =
      inter.type === 'healing_shrine'
        ? 1.25
        : inter.type === 'clue'
        ? 0.72
        : inter.type === 'treasure_chest'
        ? 0.82
        : 0.88;
    extraCylinders.push({
      id: `inter_${inter.id}`,
      x: inter.position.x,
      z: inter.position.z,
      radius: rad,
    });
  }

  const result: MissionFoliage = {
    trees,
    rocks,
    crystals,
    extraCylinders,
    extraBoxes,
  };
  foliageCache.set(mission.id, result);
  return result;
}
