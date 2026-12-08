import { MissionConfig } from '../types/game';

/**
 * Deterministic terrain & platform heightfield shared by terrain geometry,
 * player physics, enemy navigation, and prop grounding.
 */
export function groundHeightAt(x: number, z: number, missionId: number): number {
  if (missionId === 1) {
    // Gentle rolling jungle hills
    let h = Math.sin(x * 0.07) * Math.cos(z * 0.07) * 0.55 + Math.sin((x + z) * 0.04) * 0.3;

    // Flatten spawn & main central path around z=28..15
    const spawnDist = Math.hypot(x, z - 28);
    if (spawnDist < 8) {
      h *= Math.max(0, (spawnDist - 4) / 4);
    }

    // Riverbed depression along x = -8.5 (except under the bridge at z = 10..14)
    const riverDist = Math.abs(x - (-8.5));
    const onBridge = z >= 9.5 && z <= 14.5 && x >= -15 && x <= -2;
    if (onBridge) {
      // Smooth bridge arch
      const bt = 1 - Math.abs(x - (-8.5)) / 6.5;
      return Math.max(h, 0.55 + bt * 0.45);
    }
    if (riverDist < 4.5 && z > -28 && z < 42) {
      const dip = (1 - riverDist / 4.5) * 1.1;
      h -= dip;
    }

    // Emerald lagoon depression near waterfall (x: -10, z: -28)
    const lagDist = Math.hypot(x - (-10), z - (-28));
    if (lagDist < 9) {
      h -= (1 - lagDist / 9) * 1.0;
    }

    // Eastern Climbable Stone Plateau (x: 16..28, z: -4..10)
    if (x >= 16 && x <= 28 && z >= -4 && z <= 10) {
      return 3.2;
    }

    // Temple Forecourt Steps at z: -26..-38, x: -9..9
    if (x >= -9 && x <= 9 && z <= -26 && z >= -40) {
      if (z >= -29) return 0.4;
      if (z >= -32) return 0.85;
      return 1.25;
    }

    return h;
  }

  if (missionId === 2) {
    // Temple of Secrets: stepped central sanctuary
    if (x >= -10 && x <= 10 && z >= -6 && z <= 6) {
      return 3.0;
    }
    // Smooth ramps up to the central balcony from North & South
    if (x >= -4 && x <= 4 && z > 6 && z <= 13) {
      return 3.0 * (1 - (z - 6) / 7);
    }
    if (x >= -4 && x <= 4 && z >= -13 && z < -6) {
      return 3.0 * (1 - (-6 - z) / 7);
    }
    // Hidden inner chamber floor
    if (x >= -12 && x <= 12 && z <= -18 && z >= -34) {
      return 0.4;
    }
    return 0;
  }

  if (missionId === 3) {
    // Underground Cavern: gentle rocky undulations + stream depression + east crystal shelf
    if (x >= 15 && x <= 27 && z >= -16 && z <= -2) {
      return 2.8;
    }
    const streamDist = Math.abs(x - (-6 + Math.sin(z * 0.08) * 3));
    const onCavernBridge = z >= -3 && z <= 3 && x >= -13 && x <= 1;
    if (onCavernBridge) return 0.65;

    let h = Math.sin(x * 0.11) * Math.cos(z * 0.09) * 0.4;
    if (streamDist < 3.5 && z > -24 && z < 32) {
      h -= (1 - streamDist / 3.5) * 0.85;
    }
    if (Math.hypot(x, z - (-30)) < 10) return 0.4; // Boss chamber platform
    return h;
  }

  if (missionId === 4) {
    // Lost Civilization: sunken twilight forum & elevated mirror dais
    if (x >= -7 && x <= 7 && z >= -11 && z <= -1) {
      return 2.6;
    }
    if (x >= -3.5 && x <= 3.5 && z > -1 && z <= 6) {
      return 2.6 * (1 - (z + 1) / 7);
    }
    if (Math.hypot(x, z - 12) < 9) return -0.35; // Sunken plaza
    return Math.sin(x * 0.06) * Math.cos(z * 0.06) * 0.25;
  }

  // Mission 5: Eternal Sanctum circular dais
  const r = Math.hypot(x, z);
  if (r < 9) return 0.4;
  if (z <= -15 && z >= -24 && Math.abs(x) <= 6) return 0.9; // Altar step
  return 0;
}

export const MISSIONS: MissionConfig[] = [
  // ============================================================================
  // MISSION 1: THE FORGOTTEN JUNGLE
  // ============================================================================
  {
    id: 1,
    title: 'The Forgotten Jungle',
    subtitle: 'Chapter I · Uncharted Emerald Valley',
    description:
      'Follow ancient carvings through the dense tropical canopy, cross the river bridge, climb the mossy cliff for the Sun Key, and awaken the three Sun Rune Pillars to unseal the Lost Kingdom.',
    atmosphere: 'jungle_day',
    ambientSoundMode: 'jungle',
    playerSpawn: { x: 0, y: 0.2, z: 28 },
    playerSpawnYaw: 0,
    hasWaterfall: { x: -10, y: 0, z: -38, width: 9, height: 15 },
    hasRiver: { zStart: -28, zEnd: 42, xCenter: -8.5, width: 6.5 },
    hasLake: { x: -10, z: -28, radius: 9 },
    playAreaRadius: 48,
    puzzleTargetCount: 3,
    puzzleDescription: 'Awaken 3 Sun Rune Pillars & recover the Sun Key',
    requiredKeyId: 'sun_key',
    finalObjectiveId: 'm1_temple_gate',
    finalObjectiveLabel: 'Unlock the Lost Temple Gate',
    totalArtifacts: 3,
    colliders: [
      // Eastern climbable stone plateau solid block
      { id: 'm1_plateau', x: 22, y: 1.6, z: 3, halfW: 6, halfH: 1.6, halfD: 7 },
      // Temple entrance flank walls
      { id: 'm1_temple_w_left', x: -8.5, y: 3.5, z: -34, halfW: 4.5, halfH: 3.5, halfD: 3 },
      { id: 'm1_temple_w_right', x: 8.5, y: 3.5, z: -34, halfW: 4.5, halfH: 3.5, halfD: 3 },
      // Locked gate collider (removed when m1_temple_gate opens)
      { id: 'm1_gate_block', x: 0, y: 3.2, z: -33.5, halfW: 4, halfH: 3.2, halfD: 1.2, doorId: 'm1_temple_gate' },
    ],
    cylinders: [
      { id: 'm1_statue_1', x: -5.5, z: -28, radius: 1.3 },
      { id: 'm1_statue_2', x: 5.5, z: -28, radius: 1.3 },
      { id: 'm1_obelisk_c1', x: 3.2, z: 20, radius: 0.9 },
      { id: 'm1_obelisk_c2', x: -18, z: 10, radius: 0.9 },
    ],
    climbZones: [
      {
        id: 'm1_vine_cliff',
        x: 15.6,
        z: 1,
        minY: 0,
        maxY: 3.2,
        width: 5.2,
        facingYaw: Math.PI / 2,
        topLanding: { x: 18.0, y: 3.2, z: 1 },
      },
    ],
    interactables: [
      {
        id: 'm1_clue_1',
        type: 'clue',
        label: 'Ancient Explorer Tablet',
        prompt: 'Inspect Tablet',
        position: { x: 3.2, y: 0, z: 20 },
        radius: 2.8,
        clueTitle: 'Inscription of the First Threshold',
        clueText:
          '“Beyond the emerald river and beneath the roaring falls lies the gate of Aethel-Zul. Awaken the three Sun Rune Pillars scattered across the valley, and climb the vine-draped eastern cliff to claim the Sun Key.”',
      },
      {
        id: 'm1_clue_2',
        type: 'clue',
        label: 'Moss-Covered Obelisk',
        prompt: 'Read Obelisk',
        position: { x: -18, y: 0, z: 10 },
        radius: 2.8,
        clueTitle: 'Chronicle of the Cascade',
        clueText:
          '“Our priests hid a sacred Jade Jaguar Mask beside the waterfall lagoon before sealing the temple doors forever. Beware the shadow beasts that still stalk these woods.”',
      },
      {
        id: 'm1_rune_1',
        type: 'rune_pillar',
        label: 'Western Sun Rune Pillar',
        prompt: 'Awaken Sun Rune',
        position: { x: -21, y: 0, z: -2 },
        radius: 2.8,
        isObjective: true,
      },
      {
        id: 'm1_rune_2',
        type: 'rune_pillar',
        label: 'Lagoon Sun Rune Pillar',
        prompt: 'Awaken Sun Rune',
        position: { x: -1, y: 0, z: -15 },
        radius: 2.8,
        isObjective: true,
      },
      {
        id: 'm1_rune_3',
        type: 'rune_pillar',
        label: 'Eastern Grove Rune Pillar',
        prompt: 'Awaken Sun Rune',
        position: { x: 18, y: 0, z: -18 },
        radius: 2.8,
        isObjective: true,
      },
      {
        id: 'm1_key_sun',
        type: 'key',
        label: 'Ancient Sun Key',
        prompt: 'Take Sun Key',
        position: { x: 22, y: 3.2, z: 1 },
        radius: 2.6,
        keyName: 'sun_key',
        isObjective: true,
      },
      {
        id: 'm1_chest_1',
        type: 'treasure_chest',
        label: 'Cliffside Relic Chest',
        prompt: 'Open Treasure Chest',
        position: { x: 22, y: 3.2, z: 6.5 },
        radius: 2.6,
        artifactName: 'Golden Compass Relic',
        isMainArtifact: true,
      },
      {
        id: 'm1_artifact_1',
        type: 'artifact',
        label: 'Jade Jaguar Mask',
        prompt: 'Collect Ancient Artifact',
        position: { x: -22, y: 0, z: -24 },
        radius: 2.6,
        artifactName: 'Jade Jaguar Mask',
        isMainArtifact: true,
      },
      {
        id: 'm1_artifact_2',
        type: 'artifact',
        label: 'Bronze Sun Medallion',
        prompt: 'Collect Ancient Artifact',
        position: { x: 12, y: 0, z: 16 },
        radius: 2.6,
        artifactName: 'Bronze Sun Medallion',
        isMainArtifact: true,
      },
      {
        id: 'm1_shrine_1',
        type: 'healing_shrine',
        label: 'Spring of Renewal',
        prompt: 'Restore Health',
        position: { x: -2.5, y: 0, z: -22 },
        radius: 2.8,
      },
      {
        id: 'm1_temple_gate',
        type: 'ancient_door',
        label: 'Lost Kingdom Temple Gate',
        prompt: 'Unseal Temple Entrance',
        position: { x: 0, y: 1.25, z: -31.5 },
        radius: 3.8,
        requiredKey: 'sun_key',
        requiredPuzzleCount: 3,
        targetDoorId: 'm1_temple_gate',
        isObjective: true,
      },
    ],
    traps: [
      { id: 'm1_trap_1', type: 'spikes', position: { x: -15, y: 0, z: -12 }, radius: 1.8, damage: 14, cycleDuration: 3.6, phaseOffset: 0 },
      { id: 'm1_trap_2', type: 'spikes', position: { x: 9, y: 0, z: -22 }, radius: 1.8, damage: 14, cycleDuration: 3.6, phaseOffset: 1.8 },
    ],
    enemies: [
      {
        id: 'm1_enemy_1',
        name: 'Jungle Shadow Stalker',
        archetype: 'jungle_stalker',
        position: { x: -19, y: 0, z: 4 },
        patrolRadius: 6,
        detectRange: 13,
        attackRange: 2.3,
        maxHp: 60,
        damage: 12,
        speed: 4.5,
      },
      {
        id: 'm1_enemy_2',
        name: 'Ruins Prowler',
        archetype: 'jungle_stalker',
        position: { x: 11, y: 0, z: -14 },
        patrolRadius: 6,
        detectRange: 13,
        attackRange: 2.3,
        maxHp: 65,
        damage: 12,
        speed: 4.7,
      },
      {
        id: 'm1_enemy_3',
        name: 'Gatekeeper Guardian',
        archetype: 'temple_guardian',
        position: { x: 0, y: 0.4, z: -24 },
        patrolRadius: 5,
        detectRange: 14,
        attackRange: 2.6,
        maxHp: 90,
        damage: 16,
        speed: 3.4,
      },
    ],
    structures: [
      { id: 'm1_bridge', kind: 'bridge', position: { x: -8.5, y: 0.3, z: 12 }, size: { x: 13, y: 0.4, z: 4.8 } },
      { id: 'm1_temple', kind: 'temple_pyramid', position: { x: 0, y: 0, z: -38 }, scale: 1.15 },
      { id: 'm1_door_1', kind: 'ancient_door', position: { x: 0, y: 1.25, z: -33.5 }, doorId: 'm1_temple_gate' },
      { id: 'm1_stat_l', kind: 'statue', position: { x: -5.5, y: 0.4, z: -28 }, rotationY: 0.3 },
      { id: 'm1_stat_r', kind: 'statue', position: { x: 5.5, y: 0.4, z: -28 }, rotationY: -0.3 },
      { id: 'm1_arch_1', kind: 'stone_arch', position: { x: 0, y: 0, z: 12 }, rotationY: 0 },
      { id: 'm1_plat_mesh', kind: 'pedestal_platform', position: { x: 22, y: 1.6, z: 3 }, size: { x: 12, y: 3.2, z: 14 } },
      { id: 'm1_brazier_1', kind: 'brazier', position: { x: -4.2, y: 1.25, z: -31 }, glowColor: '#ff9d2e' },
      { id: 'm1_brazier_2', kind: 'brazier', position: { x: 4.2, y: 1.25, z: -31 }, glowColor: '#ff9d2e' },
    ],
  },

  // ============================================================================
  // MISSION 2: TEMPLE OF SECRETS
  // ============================================================================
  {
    id: 2,
    title: 'Temple of Secrets',
    subtitle: 'Chapter II · The Sun Sanctuary',
    description:
      'Infiltrate the torchlit temple courtyard, dodge ancient blade and spike traps, align the three Sacred Glyph Dials, and unseal the hidden chamber containing the Golden Sun Crown.',
    atmosphere: 'temple_dusk',
    ambientSoundMode: 'temple',
    playerSpawn: { x: 0, y: 0, z: 30 },
    playerSpawnYaw: 0,
    playAreaRadius: 44,
    puzzleTargetCount: 3,
    puzzleDescription: 'Align 3 Sacred Glyph Dials',
    finalObjectiveId: 'm2_sun_crown',
    finalObjectiveLabel: 'Claim the Golden Sun Crown inside the Secret Chamber',
    totalArtifacts: 3,
    colliders: [
      // Central raised dais
      { id: 'm2_dais', x: 0, y: 1.5, z: 0, halfW: 10, halfH: 1.5, halfD: 6 },
      // Hidden chamber walls
      { id: 'm2_cham_l', x: -10, y: 3.5, z: -24, halfW: 2.5, halfH: 3.5, halfD: 11 },
      { id: 'm2_cham_r', x: 10, y: 3.5, z: -24, halfW: 2.5, halfH: 3.5, halfD: 11 },
      { id: 'm2_cham_back', x: 0, y: 3.5, z: -35, halfW: 12, halfH: 3.5, halfD: 2 },
      // Front secret wall (slides open when 3 dials are aligned)
      { id: 'm2_secret_wall_col', x: 0, y: 3.2, z: -15, halfW: 7.5, halfH: 3.2, halfD: 1.2, doorId: 'm2_secret_wall' },
    ],
    cylinders: [
      { id: 'm2_p1', x: -12, z: 18, radius: 1.1 },
      { id: 'm2_p2', x: 12, z: 18, radius: 1.1 },
      { id: 'm2_p3', x: -12, z: -8, radius: 1.1 },
      { id: 'm2_p4', x: 12, z: -8, radius: 1.1 },
    ],
    climbZones: [
      {
        id: 'm2_balcony_climb',
        x: 10.4,
        z: 0,
        minY: 0,
        maxY: 3.0,
        width: 3.2,
        facingYaw: -Math.PI / 2,
        topLanding: { x: 7.5, y: 3.0, z: 0 },
      },
    ],
    interactables: [
      {
        id: 'm2_clue_1',
        type: 'clue',
        label: 'Scribe’s Relief',
        prompt: 'Read Relief',
        position: { x: -4.5, y: 0, z: 22 },
        radius: 2.8,
        clueTitle: 'Trial of the Three Dials',
        clueText:
          '“Only when all three Glyph Dials—West, East, and the High Altar—are turned toward the Sun will the northern sanctuary wall part to reveal the Crown.”',
      },
      {
        id: 'm2_dial_1',
        type: 'glyph_dial',
        label: 'West Alcove Glyph Dial',
        prompt: 'Rotate Glyph Dial',
        position: { x: -18, y: 0, z: 8 },
        radius: 2.8,
        isObjective: true,
        targetDoorId: 'm2_secret_wall',
      },
      {
        id: 'm2_dial_2',
        type: 'glyph_dial',
        label: 'East Alcove Glyph Dial',
        prompt: 'Rotate Glyph Dial',
        position: { x: 18, y: 0, z: 8 },
        radius: 2.8,
        isObjective: true,
        targetDoorId: 'm2_secret_wall',
      },
      {
        id: 'm2_dial_3',
        type: 'glyph_dial',
        label: 'High Altar Glyph Dial',
        prompt: 'Rotate Glyph Dial',
        position: { x: 0, y: 3.0, z: 0 },
        radius: 2.8,
        isObjective: true,
        targetDoorId: 'm2_secret_wall',
      },
      {
        id: 'm2_artifact_1',
        type: 'artifact',
        label: 'Ceremonial Obsidian Dagger',
        prompt: 'Collect Artifact',
        position: { x: -20, y: 0, z: -12 },
        radius: 2.6,
        artifactName: 'Ceremonial Obsidian Dagger',
        isMainArtifact: true,
      },
      {
        id: 'm2_chest_1',
        type: 'treasure_chest',
        label: 'Bronze Priest Chest',
        prompt: 'Open Treasure Chest',
        position: { x: 20, y: 0, z: -12 },
        radius: 2.6,
        artifactName: 'Sunburst Chalice',
        isMainArtifact: true,
      },
      {
        id: 'm2_shrine_1',
        type: 'healing_shrine',
        label: 'Torchlit Sanctuary Font',
        prompt: 'Restore Health',
        position: { x: 6, y: 0, z: 22 },
        radius: 2.8,
      },
      {
        id: 'm2_sun_crown',
        type: 'artifact',
        label: 'Golden Sun Crown',
        prompt: 'Claim Golden Sun Crown',
        position: { x: 0, y: 0.4, z: -27 },
        radius: 3.2,
        artifactName: 'Golden Sun Crown',
        isObjective: true,
        isMainArtifact: true,
      },
    ],
    traps: [
      { id: 'm2_trap_1', type: 'spikes', position: { x: -3.5, y: 0, z: 16 }, radius: 1.9, damage: 16, cycleDuration: 3.2, phaseOffset: 0 },
      { id: 'm2_trap_2', type: 'spikes', position: { x: 3.5, y: 0, z: 16 }, radius: 1.9, damage: 16, cycleDuration: 3.2, phaseOffset: 1.6 },
      { id: 'm2_trap_3', type: 'pendulum', position: { x: 0, y: 0, z: -11 }, radius: 2.4, damage: 20, cycleDuration: 3.0, phaseOffset: 0.4 },
      { id: 'm2_trap_4', type: 'spikes', position: { x: 0, y: 0.4, z: -21 }, radius: 2.0, damage: 16, cycleDuration: 3.4, phaseOffset: 0.8 },
    ],
    enemies: [
      {
        id: 'm2_g1',
        name: 'Bronze Temple Guardian',
        archetype: 'temple_guardian',
        position: { x: -14, y: 0, z: 10 },
        patrolRadius: 5,
        detectRange: 13,
        attackRange: 2.6,
        maxHp: 95,
        damage: 16,
        speed: 3.6,
      },
      {
        id: 'm2_g2',
        name: 'Bronze Temple Guardian',
        archetype: 'temple_guardian',
        position: { x: 14, y: 0, z: 10 },
        patrolRadius: 5,
        detectRange: 13,
        attackRange: 2.6,
        maxHp: 95,
        damage: 16,
        speed: 3.6,
      },
      {
        id: 'm2_g3',
        name: 'Sanctum Warden',
        archetype: 'temple_guardian',
        position: { x: 0, y: 0.4, z: -23 },
        patrolRadius: 4,
        detectRange: 12,
        attackRange: 2.8,
        maxHp: 130,
        damage: 20,
        speed: 3.9,
      },
    ],
    structures: [
      { id: 'm2_dais_mesh', kind: 'pedestal_platform', position: { x: 0, y: 1.5, z: 0 }, size: { x: 20, y: 3.0, z: 12 } },
      { id: 'm2_secret_door', kind: 'secret_wall', position: { x: 0, y: 3.2, z: -15 }, doorId: 'm2_secret_wall' },
      { id: 'm2_p_1', kind: 'ruin_pillar', position: { x: -12, y: 0, z: 18 } },
      { id: 'm2_p_2', kind: 'ruin_pillar', position: { x: 12, y: 0, z: 18 } },
      { id: 'm2_p_3', kind: 'ruin_pillar', position: { x: -12, y: 0, z: -8 } },
      { id: 'm2_p_4', kind: 'ruin_pillar', position: { x: 12, y: 0, z: -8 } },
      { id: 'm2_b1', kind: 'brazier', position: { x: -7, y: 0, z: 24 }, glowColor: '#ff9d2e' },
      { id: 'm2_b2', kind: 'brazier', position: { x: 7, y: 0, z: 24 }, glowColor: '#ff9d2e' },
      { id: 'm2_b3', kind: 'brazier', position: { x: -6, y: 3.0, z: 4 }, glowColor: '#ffd166' },
      { id: 'm2_b4', kind: 'brazier', position: { x: 6, y: 3.0, z: 4 }, glowColor: '#ffd166' },
      { id: 'm2_b5', kind: 'brazier', position: { x: -5, y: 0.4, z: -27 }, glowColor: '#ff9d2e' },
      { id: 'm2_b6', kind: 'brazier', position: { x: 5, y: 0.4, z: -27 }, glowColor: '#ff9d2e' },
    ],
  },

  // ============================================================================
  // MISSION 3: THE UNDERGROUND WORLD
  // ============================================================================
  {
    id: 3,
    title: 'The Underground World',
    subtitle: 'Chapter III · Bioluminescent Crystal Abyss',
    description:
      'Descend into glowing crystal caverns beneath the temple. Attune three Echo Resonance Crystals, brave thermal geysers, defeat the Cavern Leviathan, and claim the Heart of the Earth.',
    atmosphere: 'cavern_night',
    ambientSoundMode: 'cavern',
    playerSpawn: { x: 0, y: 0, z: 30 },
    playerSpawnYaw: 0,
    hasRiver: { zStart: -22, zEnd: 32, xCenter: -6, width: 5.5 },
    playAreaRadius: 44,
    puzzleTargetCount: 3,
    puzzleDescription: 'Attune 3 Echo Resonance Crystals',
    finalObjectiveId: 'm3_heart_earth',
    finalObjectiveLabel: 'Claim the Heart of the Earth',
    totalArtifacts: 3,
    colliders: [
      { id: 'm3_shelf', x: 21, y: 1.4, z: -9, halfW: 6, halfH: 1.4, halfD: 7 },
      { id: 'm3_gate_block', x: 0, y: 3.0, z: -18, halfW: 8, halfH: 3.0, halfD: 1.2, doorId: 'm3_abyss_gate' },
    ],
    cylinders: [
      { id: 'm3_stat1', x: -8, z: -18, radius: 1.4 },
      { id: 'm3_stat2', x: 8, z: -18, radius: 1.4 },
    ],
    climbZones: [
      {
        id: 'm3_crystal_climb',
        x: 14.6,
        z: -9,
        minY: 0,
        maxY: 2.8,
        width: 3.2,
        facingYaw: Math.PI / 2,
        topLanding: { x: 17.2, y: 2.8, z: -9 },
      },
    ],
    interactables: [
      {
        id: 'm3_clue_1',
        type: 'clue',
        label: 'Crystal Miner’s Ledger',
        prompt: 'Inspect Ledger',
        position: { x: 4, y: 0, z: 22 },
        radius: 2.8,
        clueTitle: 'Resonance of the Deep',
        clueText:
          '“The Abyssal Barrier responds only to harmonic stone. Attune the three Echo Crystals scattered in the cavern grottos, and beware the Cavern Leviathan guarding the Heart.”',
      },
      {
        id: 'm3_echo_1',
        type: 'echo_crystal',
        label: 'Cyan Echo Crystal',
        prompt: 'Attune Echo Crystal',
        position: { x: -20, y: 0, z: 12 },
        radius: 2.8,
        isObjective: true,
        targetDoorId: 'm3_abyss_gate',
      },
      {
        id: 'm3_echo_2',
        type: 'echo_crystal',
        label: 'Amethyst Echo Crystal',
        prompt: 'Attune Echo Crystal',
        position: { x: 18, y: 0, z: 10 },
        radius: 2.8,
        isObjective: true,
        targetDoorId: 'm3_abyss_gate',
      },
      {
        id: 'm3_echo_3',
        type: 'echo_crystal',
        label: 'Emerald Echo Crystal',
        prompt: 'Attune Echo Crystal',
        position: { x: -16, y: 0, z: -10 },
        radius: 2.8,
        isObjective: true,
        targetDoorId: 'm3_abyss_gate',
      },
      {
        id: 'm3_artifact_1',
        type: 'artifact',
        label: 'Sapphire Cavern Chalice',
        prompt: 'Collect Artifact',
        position: { x: 21, y: 2.8, z: -9 },
        radius: 2.6,
        artifactName: 'Sapphire Cavern Chalice',
        isMainArtifact: true,
      },
      {
        id: 'm3_chest_1',
        type: 'treasure_chest',
        label: 'Crystal Vault Coffer',
        prompt: 'Open Treasure Chest',
        position: { x: -24, y: 0, z: -2 },
        radius: 2.6,
        artifactName: 'Obsidian Star Shard',
        isMainArtifact: true,
      },
      {
        id: 'm3_shrine_1',
        type: 'healing_shrine',
        label: 'Luminous Healing Pool',
        prompt: 'Restore Health',
        position: { x: 7, y: 0, z: -12 },
        radius: 2.8,
      },
      {
        id: 'm3_heart_earth',
        type: 'artifact',
        label: 'Heart of the Earth',
        prompt: 'Claim Heart of the Earth',
        position: { x: 0, y: 0.4, z: -31 },
        radius: 3.2,
        artifactName: 'Heart of the Earth',
        isObjective: true,
        isMainArtifact: true,
      },
    ],
    traps: [
      { id: 'm3_geyser_1', type: 'geyser', position: { x: -11, y: 0, z: 6 }, radius: 2.1, damage: 16, cycleDuration: 3.8, phaseOffset: 0 },
      { id: 'm3_geyser_2', type: 'geyser', position: { x: 9, y: 0, z: 2 }, radius: 2.1, damage: 16, cycleDuration: 3.8, phaseOffset: 1.9 },
      { id: 'm3_geyser_3', type: 'geyser', position: { x: -5, y: 0.4, z: -24 }, radius: 2.2, damage: 18, cycleDuration: 4.0, phaseOffset: 1.0 },
    ],
    enemies: [
      {
        id: 'm3_c1',
        name: 'Crystal Crawler',
        archetype: 'crystal_crawler',
        position: { x: -16, y: 0, z: 16 },
        patrolRadius: 5,
        detectRange: 13,
        attackRange: 2.3,
        maxHp: 75,
        damage: 14,
        speed: 4.6,
      },
      {
        id: 'm3_c2',
        name: 'Crystal Crawler',
        archetype: 'crystal_crawler',
        position: { x: 14, y: 0, z: 4 },
        patrolRadius: 5,
        detectRange: 13,
        attackRange: 2.3,
        maxHp: 80,
        damage: 14,
        speed: 4.8,
      },
      {
        id: 'm3_boss',
        name: 'Cavern Leviathan',
        archetype: 'cavern_leviathan',
        position: { x: 0, y: 0.4, z: -26 },
        patrolRadius: 4,
        detectRange: 14,
        attackRange: 3.2,
        maxHp: 175,
        damage: 20,
        speed: 3.6,
        isBoss: true,
      },
    ],
    structures: [
      { id: 'm3_bridge', kind: 'bridge', position: { x: -6, y: 0.25, z: 0 }, size: { x: 14, y: 0.4, z: 5.5 } },
      { id: 'm3_shelf_mesh', kind: 'pedestal_platform', position: { x: 21, y: 1.4, z: -9 }, size: { x: 12, y: 2.8, z: 14 } },
      { id: 'm3_abyss_door', kind: 'ancient_door', position: { x: 0, y: 3.0, z: -18 }, doorId: 'm3_abyss_gate' },
      { id: 'm3_stat_l', kind: 'statue', position: { x: -8, y: 0, z: -18 }, rotationY: 0.2 },
      { id: 'm3_stat_r', kind: 'statue', position: { x: 8, y: 0, z: -18 }, rotationY: -0.2 },
    ],
  },

  // ============================================================================
  // MISSION 4: THE LOST CIVILIZATION
  // ============================================================================
  {
    id: 4,
    title: 'The Lost Civilization',
    subtitle: 'Chapter IV · Sunken City of Aethel-Zul',
    description:
      'Traverse the twilight avenues of the vanished capital. Uncover ancient chronicles, align three Solar Mirror Prisms to open the Royal Archive Vault, and recover the Astral Scepter.',
    atmosphere: 'ruins_twilight',
    ambientSoundMode: 'ruins',
    playerSpawn: { x: 0, y: 0, z: 30 },
    playerSpawnYaw: 0,
    playAreaRadius: 46,
    puzzleTargetCount: 3,
    puzzleDescription: 'Align 3 Solar Mirror Prisms',
    finalObjectiveId: 'm4_scepter',
    finalObjectiveLabel: 'Retrieve the Royal Astral Scepter',
    totalArtifacts: 3,
    colliders: [
      { id: 'm4_dais', x: 0, y: 1.3, z: -6, halfW: 7, halfH: 1.3, halfD: 5 },
      { id: 'm4_vault_l', x: -9, y: 3.5, z: -27, halfW: 3, halfH: 3.5, halfD: 8 },
      { id: 'm4_vault_r', x: 9, y: 3.5, z: -27, halfW: 3, halfH: 3.5, halfD: 8 },
      { id: 'm4_vault_gate', x: 0, y: 3.2, z: -21, halfW: 6, halfH: 3.2, halfD: 1.2, doorId: 'm4_vault_door' },
    ],
    cylinders: [
      { id: 'm4_aq1', x: -16, z: 14, radius: 1.2 },
      { id: 'm4_aq2', x: 16, z: 14, radius: 1.2 },
      { id: 'm4_stat_c', x: 0, z: 12, radius: 1.5 },
    ],
    climbZones: [
      {
        id: 'm4_dais_climb',
        x: 7.4,
        z: -6,
        minY: 0,
        maxY: 2.6,
        width: 3.2,
        facingYaw: -Math.PI / 2,
        topLanding: { x: 4.5, y: 2.6, z: -6 },
      },
    ],
    interactables: [
      {
        id: 'm4_clue_1',
        type: 'clue',
        label: 'Royal Plaza Chronicle',
        prompt: 'Read Chronicle',
        position: { x: 0, y: -0.35, z: 15 },
        radius: 3.0,
        clueTitle: 'The Fall of Aethel-Zul',
        clueText:
          '“When King Solon tapped the Eternal Core beneath the city, time itself fractured. Our citizens descended into the Starlit Sanctum, sealing the Royal Archive behind three Solar Prisms.”',
      },
      {
        id: 'm4_clue_2',
        type: 'clue',
        label: 'Astronomer’s Pillar',
        prompt: 'Read Pillar',
        position: { x: -16, y: 0, z: 2 },
        radius: 2.8,
        clueTitle: 'Vault Alignment Notes',
        clueText:
          '“Align the Western, Eastern, and Dais Prisms to focus twilight starlight onto the Archive Gate. The Astral Scepter holds the key to the Sanctum below.”',
      },
      {
        id: 'm4_prism_1',
        type: 'mirror_prism',
        label: 'West Avenue Solar Prism',
        prompt: 'Align Solar Prism',
        position: { x: -20, y: 0, z: 12 },
        radius: 2.8,
        isObjective: true,
        targetDoorId: 'm4_vault_door',
      },
      {
        id: 'm4_prism_2',
        type: 'mirror_prism',
        label: 'East Avenue Solar Prism',
        prompt: 'Align Solar Prism',
        position: { x: 20, y: 0, z: 6 },
        radius: 2.8,
        isObjective: true,
        targetDoorId: 'm4_vault_door',
      },
      {
        id: 'm4_prism_3',
        type: 'mirror_prism',
        label: 'Upper Dais Solar Prism',
        prompt: 'Align Solar Prism',
        position: { x: 0, y: 2.6, z: -6 },
        radius: 2.8,
        isObjective: true,
        targetDoorId: 'm4_vault_door',
      },
      {
        id: 'm4_artifact_1',
        type: 'artifact',
        label: 'Astrolabe Tablet',
        prompt: 'Collect Artifact',
        position: { x: -22, y: 0, z: -14 },
        radius: 2.6,
        artifactName: 'Astrolabe Tablet',
        isMainArtifact: true,
      },
      {
        id: 'm4_chest_1',
        type: 'treasure_chest',
        label: 'Royal Treasury Chest',
        prompt: 'Open Treasure Chest',
        position: { x: 22, y: 0, z: -14 },
        radius: 2.6,
        artifactName: 'Crown Seal Ring',
        isMainArtifact: true,
      },
      {
        id: 'm4_shrine_1',
        type: 'healing_shrine',
        label: 'Aqueduct Healing Fountain',
        prompt: 'Restore Health',
        position: { x: 10, y: 0, z: 18 },
        radius: 2.8,
      },
      {
        id: 'm4_scepter',
        type: 'artifact',
        label: 'Royal Astral Scepter',
        prompt: 'Claim Royal Astral Scepter',
        position: { x: 0, y: 0, z: -30 },
        radius: 3.2,
        artifactName: 'Royal Astral Scepter',
        isObjective: true,
        isMainArtifact: true,
      },
    ],
    traps: [
      { id: 'm4_trap_1', type: 'pendulum', position: { x: -10, y: 0, z: 4 }, radius: 2.2, damage: 18, cycleDuration: 3.2, phaseOffset: 0 },
      { id: 'm4_trap_2', type: 'spikes', position: { x: 0, y: 0, z: -16 }, radius: 2.0, damage: 16, cycleDuration: 3.0, phaseOffset: 1.2 },
    ],
    enemies: [
      {
        id: 'm4_s1',
        name: 'Astral Sentinel',
        archetype: 'astral_sentinel',
        position: { x: -14, y: 0, z: 16 },
        patrolRadius: 6,
        detectRange: 14,
        attackRange: 2.6,
        maxHp: 110,
        damage: 17,
        speed: 4.1,
      },
      {
        id: 'm4_s2',
        name: 'Astral Sentinel',
        archetype: 'astral_sentinel',
        position: { x: 14, y: 0, z: 10 },
        patrolRadius: 6,
        detectRange: 14,
        attackRange: 2.6,
        maxHp: 110,
        damage: 17,
        speed: 4.1,
      },
      {
        id: 'm4_s3',
        name: 'Archive Warden',
        archetype: 'astral_sentinel',
        position: { x: 0, y: 0, z: -25 },
        patrolRadius: 4,
        detectRange: 12,
        attackRange: 2.8,
        maxHp: 140,
        damage: 20,
        speed: 4.2,
      },
    ],
    structures: [
      { id: 'm4_dais_m', kind: 'pedestal_platform', position: { x: 0, y: 1.3, z: -6 }, size: { x: 14, y: 2.6, z: 10 } },
      { id: 'm4_vault_d', kind: 'ancient_door', position: { x: 0, y: 3.2, z: -21 }, doorId: 'm4_vault_door' },
      { id: 'm4_aq_l', kind: 'aqueduct', position: { x: -18, y: 0, z: 0 }, rotationY: Math.PI / 2 },
      { id: 'm4_aq_r', kind: 'aqueduct', position: { x: 18, y: 0, z: 0 }, rotationY: Math.PI / 2 },
      { id: 'm4_stat_c_m', kind: 'statue', position: { x: 0, y: -0.35, z: 12 }, rotationY: 0 },
      { id: 'm4_b1', kind: 'brazier', position: { x: -5, y: 0, z: 22 }, glowColor: '#ffd166' },
      { id: 'm4_b2', kind: 'brazier', position: { x: 5, y: 0, z: 22 }, glowColor: '#ffd166' },
    ],
  },

  // ============================================================================
  // MISSION 5: THE FINAL DISCOVERY
  // ============================================================================
  {
    id: 5,
    title: 'The Final Discovery',
    subtitle: 'Chapter V · Sanctum of the Eternal Core',
    description:
      'Enter the cosmic heart beneath the lost kingdom. Activate the three Sealing Obelisks to shatter the Eternal King’s shield, defeat the Automaton Sovereign, and claim the Crown of Eternity.',
    atmosphere: 'sanctum_void',
    ambientSoundMode: 'sanctum',
    playerSpawn: { x: 0, y: 0, z: 28 },
    playerSpawnYaw: 0,
    playAreaRadius: 38,
    puzzleTargetCount: 3,
    puzzleDescription: 'Activate 3 Sealing Obelisks & Defeat the Eternal King',
    finalObjectiveId: 'm5_crown_eternity',
    finalObjectiveLabel: 'Claim the Crown of Eternity',
    totalArtifacts: 3,
    colliders: [],
    cylinders: [
      { id: 'm5_p1', x: -16, z: 10, radius: 1.3 },
      { id: 'm5_p2', x: 16, z: 10, radius: 1.3 },
      { id: 'm5_p3', x: -16, z: -12, radius: 1.3 },
      { id: 'm5_p4', x: 16, z: -12, radius: 1.3 },
    ],
    climbZones: [],
    interactables: [
      {
        id: 'm5_clue_1',
        type: 'clue',
        label: 'Sanctum Inscription',
        prompt: 'Read Inscription',
        position: { x: 0, y: 0, z: 21 },
        radius: 2.8,
        clueTitle: 'The Ultimate Secret',
        clueText:
          '“King Solon did not perish—he bound his spirit to the Eternal Automaton to preserve the stars inside this vault. Activate the three Sealing Obelisks, defeat the Sovereign, and ascend to the Altar of Eternity.”',
      },
      {
        id: 'm5_ob_1',
        type: 'rune_pillar',
        label: 'Western Sealing Obelisk',
        prompt: 'Channel Sealing Obelisk',
        position: { x: -20, y: 0, z: 2 },
        radius: 3.0,
        isObjective: true,
      },
      {
        id: 'm5_ob_2',
        type: 'rune_pillar',
        label: 'Eastern Sealing Obelisk',
        prompt: 'Channel Sealing Obelisk',
        position: { x: 20, y: 0, z: 2 },
        radius: 3.0,
        isObjective: true,
      },
      {
        id: 'm5_ob_3',
        type: 'rune_pillar',
        label: 'Northern Sealing Obelisk',
        prompt: 'Channel Sealing Obelisk',
        position: { x: 0, y: 0, z: -26 },
        radius: 3.0,
        isObjective: true,
      },
      {
        id: 'm5_artifact_1',
        type: 'artifact',
        label: 'Orb of Dawn',
        prompt: 'Collect Artifact',
        position: { x: -22, y: 0, z: -18 },
        radius: 2.6,
        artifactName: 'Orb of Dawn',
        isMainArtifact: true,
      },
      {
        id: 'm5_artifact_2',
        type: 'artifact',
        label: 'Astral Codex',
        prompt: 'Collect Artifact',
        position: { x: 22, y: 0, z: -18 },
        radius: 2.6,
        artifactName: 'Astral Codex',
        isMainArtifact: true,
      },
      {
        id: 'm5_shrine_1',
        type: 'healing_shrine',
        label: 'Starlight Font (West)',
        prompt: 'Restore Health',
        position: { x: -14, y: 0, z: 18 },
        radius: 2.8,
      },
      {
        id: 'm5_shrine_2',
        type: 'healing_shrine',
        label: 'Starlight Font (East)',
        prompt: 'Restore Health',
        position: { x: 14, y: 0, z: 18 },
        radius: 2.8,
      },
      {
        id: 'm5_crown_eternity',
        type: 'boss_altar',
        label: 'Altar of the Crown of Eternity',
        prompt: 'Claim Crown of Eternity',
        position: { x: 0, y: 0.9, z: -18 },
        radius: 3.4,
        artifactName: 'Crown of Eternity',
        requiredPuzzleCount: 3,
        isObjective: true,
        isMainArtifact: true,
      },
    ],
    traps: [
      { id: 'm5_sw_1', type: 'shockwave', position: { x: -10, y: 0, z: -2 }, radius: 2.6, damage: 18, cycleDuration: 4.0, phaseOffset: 0 },
      { id: 'm5_sw_2', type: 'shockwave', position: { x: 10, y: 0, z: -2 }, radius: 2.6, damage: 18, cycleDuration: 4.0, phaseOffset: 2.0 },
    ],
    enemies: [
      {
        id: 'm5_boss_king',
        name: 'Eternal King’s Automaton',
        archetype: 'ancient_king_boss',
        position: { x: 0, y: 0.4, z: -4 },
        patrolRadius: 7,
        detectRange: 26,
        attackRange: 3.6,
        maxHp: 280,
        damage: 22,
        speed: 4.3,
        isBoss: true,
      },
    ],
    structures: [
      { id: 'm5_ring_1', kind: 'astrolabe_ring', position: { x: 0, y: 8, z: -4 }, scale: 1.0 },
      { id: 'm5_ring_2', kind: 'astrolabe_ring', position: { x: 0, y: 8, z: -4 }, scale: 0.72 },
      { id: 'm5_p_1', kind: 'ruin_pillar', position: { x: -16, y: 0, z: 10 } },
      { id: 'm5_p_2', kind: 'ruin_pillar', position: { x: 16, y: 0, z: 10 } },
      { id: 'm5_p_3', kind: 'ruin_pillar', position: { x: -16, y: 0, z: -12 } },
      { id: 'm5_p_4', kind: 'ruin_pillar', position: { x: 16, y: 0, z: -12 } },
      { id: 'm5_b1', kind: 'brazier', position: { x: -6, y: 0.9, z: -18 }, glowColor: '#56f0ff' },
      { id: 'm5_b2', kind: 'brazier', position: { x: 6, y: 0.9, z: -18 }, glowColor: '#56f0ff' },
    ],
  },
];

export function getMissionById(id: number): MissionConfig {
  return MISSIONS.find((m) => m.id === id) || MISSIONS[0];
}
