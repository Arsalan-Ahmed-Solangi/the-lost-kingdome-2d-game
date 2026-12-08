export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'mission_complete'
  | 'game_over'
  | 'victory';

export type AtmosphereMode = 'auto' | 'day' | 'dusk' | 'night';

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  mouseSensitivity: number;
  atmosphereOverride: AtmosphereMode;
  shadowsEnabled: boolean;
}

export interface SaveProgress {
  unlockedMission: number;
  completedMissions: number[];
  totalArtifactsCollected: number;
  bestTimes: Record<number, number>;
}

export type MissionAtmosphere = 'jungle_day' | 'temple_dusk' | 'cavern_night' | 'ruins_twilight' | 'sanctum_void';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ColliderBox {
  id: string;
  x: number;
  y: number;
  z: number;
  halfW: number;
  halfH: number;
  halfD: number;
  doorId?: string; // If linked to an ancient door/secret wall, disappears when opened
}

export interface ColliderCylinder {
  id: string;
  x: number;
  z: number;
  radius: number;
  maxY?: number;
}

export interface ClimbZone {
  id: string;
  x: number;
  z: number;
  minY: number;
  maxY: number;
  width: number;
  facingYaw: number; // Direction player faces while climbing
  topLanding: Vec3;
}

export type InteractableType =
  | 'clue'
  | 'rune_pillar'
  | 'glyph_dial'
  | 'echo_crystal'
  | 'mirror_prism'
  | 'artifact'
  | 'treasure_chest'
  | 'key'
  | 'ancient_door'
  | 'healing_shrine'
  | 'boss_altar';

export interface InteractableDef {
  id: string;
  type: InteractableType;
  label: string;
  prompt: string;
  position: Vec3;
  radius: number;
  clueTitle?: string;
  clueText?: string;
  artifactName?: string;
  keyName?: string;
  requiredKey?: string;
  requiredPuzzleCount?: number;
  targetDoorId?: string;
  isObjective?: boolean;
  isMainArtifact?: boolean;
}

export type TrapType = 'spikes' | 'pendulum' | 'geyser' | 'shockwave';

export interface TrapDef {
  id: string;
  type: TrapType;
  position: Vec3;
  radius: number;
  damage: number;
  cycleDuration: number;
  phaseOffset: number;
}

export type EnemyArchetype =
  | 'jungle_stalker'
  | 'temple_guardian'
  | 'crystal_crawler'
  | 'astral_sentinel'
  | 'cavern_leviathan'
  | 'ancient_king_boss';

export interface EnemyDef {
  id: string;
  name: string;
  archetype: EnemyArchetype;
  position: Vec3;
  patrolRadius: number;
  detectRange: number;
  attackRange: number;
  maxHp: number;
  damage: number;
  speed: number;
  isBoss?: boolean;
}

export interface StructureDef {
  id: string;
  kind:
    | 'temple_pyramid'
    | 'stone_arch'
    | 'statue'
    | 'ruin_pillar'
    | 'bridge'
    | 'pedestal_platform'
    | 'brazier'
    | 'ancient_door'
    | 'secret_wall'
    | 'astrolabe_ring'
    | 'aqueduct';
  position: Vec3;
  rotationY?: number;
  scale?: number;
  size?: Vec3;
  doorId?: string;
  glowColor?: string;
}

export interface MissionConfig {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  atmosphere: MissionAtmosphere;
  ambientSoundMode: 'jungle' | 'temple' | 'cavern' | 'ruins' | 'sanctum';
  playerSpawn: Vec3;
  playerSpawnYaw: number;
  hasWaterfall?: { x: number; y: number; z: number; width: number; height: number };
  hasRiver?: { zStart: number; zEnd: number; xCenter: number; width: number };
  hasLake?: { x: number; z: number; radius: number };
  playAreaRadius: number;
  puzzleTargetCount: number;
  puzzleDescription: string;
  requiredKeyId?: string;
  finalObjectiveId: string;
  finalObjectiveLabel: string;
  colliders: ColliderBox[];
  cylinders: ColliderCylinder[];
  climbZones: ClimbZone[];
  interactables: InteractableDef[];
  traps: TrapDef[];
  enemies: EnemyDef[];
  structures: StructureDef[];
  totalArtifacts: number;
}

export interface LiveEnemyState {
  id: string;
  name: string;
  archetype: EnemyArchetype;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  state: 'patrol' | 'chase' | 'windup' | 'attack' | 'recover' | 'dead';
  stateTimer: number;
  hurtFlash: number;
  isBoss: boolean;
}

export interface HUDState {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  artifactsCollected: number;
  totalArtifacts: number;
  treasuresFound: number;
  enemiesDefeated: number;
  keysOwned: string[];
  puzzleProgress: number;
  puzzleTarget: number;
  doorUnlocked: boolean;
  objectiveText: string;
  objectiveTarget: Vec3 | null;
  playerPos: Vec3;
  cameraYaw: number;
  activePrompt: {
    id: string;
    label: string;
    actionKey: string;
  } | null;
  activeBoss: {
    name: string;
    hp: number;
    maxHp: number;
  } | null;
  isClimbing: boolean;
  isNearWaterfall: boolean;
  elapsedTime: number;
  pointerLocked: boolean;
}

export interface ToastNotification {
  id: number;
  title: string;
  detail?: string;
  kind: 'discovery' | 'objective' | 'warning' | 'artifact';
}

export interface LoreModalData {
  title: string;
  text: string;
}
