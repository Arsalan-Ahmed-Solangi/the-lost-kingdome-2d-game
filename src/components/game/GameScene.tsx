import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  GamePhase,
  GameSettings,
  HUDState,
  LiveEnemyState,
  LoreModalData,
  MissionConfig,
  ToastNotification,
} from '../../types/game';
import { groundHeightAt } from '../../game/missions';
import { getMissionWorldProps } from '../../game/worldProps';
import { isSoftwareRendererFromGL } from '../../game/textures';
import { soundEngine } from '../../audio/SoundEngine';
import { PlayerAnimState, PlayerCharacter } from './PlayerCharacter';
import { EnemyActor } from './EnemyActor';
import { WorldEnvironment } from './WorldEnvironment';

interface GameSceneProps {
  mission: MissionConfig;
  phase: GamePhase;
  settings: GameSettings;
  runKey: number; // Increments on retry / mission switch to reset state cleanly
  onHudUpdate: (hud: HUDState) => void;
  onToast: (toast: Omit<ToastNotification, 'id'>) => void;
  onOpenLore: (lore: LoreModalData) => void;
  onMissionComplete: (stats: { time: number; artifacts: number; totalArtifacts: number; enemiesDefeated: number }) => void;
  onGameOver: () => void;
  onPauseToggle: () => void;
}

const EnvironmentSetup: React.FC = () => {
  const { gl, scene } = useThree();

  useEffect(() => {
    try {
      gl.outputColorSpace = THREE.SRGBColorSpace;
      gl.toneMapping = THREE.ACESFilmicToneMapping;
      gl.toneMappingExposure = 1.08;

      const pmrem = new THREE.PMREMGenerator(gl);
      const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = env.texture;
      return () => {
        scene.environment = null;
        env.dispose();
        pmrem.dispose();
      };
    } catch {
      return undefined;
    }
  }, [gl, scene]);

  return null;
};

// Reusable math objects (Zero GC in render loop)
const _camDesired = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();

interface InnerWorldProps extends Omit<GameSceneProps, 'settings' | 'runKey'> {
  settings: GameSettings;
  isSoftwareGl: boolean;
}

const InnerGameWorld: React.FC<InnerWorldProps> = ({
  mission,
  phase,
  settings,
  isSoftwareGl,
  onHudUpdate,
  onToast,
  onOpenLore,
  onMissionComplete,
  onGameOver,
  onPauseToggle,
}) => {
  const { camera, gl } = useThree();
  const playerGroupRef = useRef<THREE.Group | null>(null);
  const worldProps = useMemo(() => getMissionWorldProps(mission), [mission]);
  const allBoxColliders = useMemo(
    () => [...mission.colliders, ...worldProps.extraBoxes],
    [mission.colliders, worldProps.extraBoxes]
  );
  const allCylinderColliders = useMemo(
    () => [...mission.cylinders, ...worldProps.extraCylinders],
    [mission.cylinders, worldProps.extraCylinders]
  );

  // Mutable gameplay state refs for 60fps loop without React re-renders
  const playerPos = useRef(new THREE.Vector3(mission.playerSpawn.x, groundHeightAt(mission.playerSpawn.x, mission.playerSpawn.z, mission.id), mission.playerSpawn.z));
  const playerVelY = useRef(0);
  const isGrounded = useRef(true);
  const isClimbing = useRef(false);
  const activeClimbIdx = useRef(-1);
  const cameraYaw = useRef(mission.playerSpawnYaw);
  const cameraPitch = useRef(0.32);

  const animStateRef = useRef<PlayerAnimState>({
    speed: 0,
    isSprinting: false,
    isGrounded: true,
    isClimbing: false,
    climbProgress: 0,
    attackTimer: 0,
    hurtFlash: 0,
    facingYaw: mission.playerSpawnYaw,
  });

  const hpRef = useRef(100);
  const maxHp = 100;
  const staminaRef = useRef(100);
  const maxStamina = 100;
  const invulnTimer = useRef(0);
  const attackCooldown = useRef(0);
  const footstepTimer = useRef(0);
  const missionClockRef = useRef(0);
  const hudThrottleRef = useRef(0);
  const missionFinishTimer = useRef(-1);

  const [completedInteractables, setCompletedInteractables] = useState<Set<string>>(() => new Set());
  const completedRef = useRef<Set<string>>(new Set());
  const [openedDoors, setOpenedDoors] = useState<Set<string>>(() => new Set());
  const openedDoorsRef = useRef<Set<string>>(new Set());

  const keysOwnedRef = useRef<string[]>([]);
  const puzzleProgressRef = useRef(0);
  const artifactsCountRef = useRef(0);
  const treasuresCountRef = useRef(0);
  const enemiesDefeatedRef = useRef(0);

  // Live Enemy States
  const enemiesRef = useRef<LiveEnemyState[]>(
    mission.enemies.map((e) => ({
      id: e.id,
      name: e.name,
      archetype: e.archetype,
      x: e.position.x,
      y: groundHeightAt(e.position.x, e.position.z, mission.id),
      z: e.position.z,
      yaw: 0,
      hp: e.maxHp,
      maxHp: e.maxHp,
      state: 'patrol',
      stateTimer: 0,
      hurtFlash: 0,
      isBoss: Boolean(e.isBoss),
    }))
  );

  // Input Tracking
  const keysDown = useRef<Record<string, boolean>>({});
  const pointerLockedRef = useRef(false);
  const draggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Helper: find current objective text & target coordinates
  const computeObjective = (): { text: string; target: { x: number; y: number; z: number } | null } => {
    if (puzzleProgressRef.current < mission.puzzleTargetCount) {
      const nextPuzzle = mission.interactables.find(
        (i) =>
          (i.type === 'rune_pillar' ||
            i.type === 'glyph_dial' ||
            i.type === 'echo_crystal' ||
            i.type === 'mirror_prism') &&
          !completedRef.current.has(i.id)
      );
      return {
        text: `${mission.puzzleDescription} (${puzzleProgressRef.current}/${mission.puzzleTargetCount})`,
        target: nextPuzzle ? nextPuzzle.position : null,
      };
    }

    if (mission.requiredKeyId && !keysOwnedRef.current.includes(mission.requiredKeyId)) {
      const keyObj = mission.interactables.find((i) => i.type === 'key' && !completedRef.current.has(i.id));
      const cz = mission.climbZones[0];
      if (cz && playerPos.current.y < cz.maxY - 0.5) {
        return {
          text: 'Climb the glowing Eastern Vine Cliff (press Space or E)',
          target: { x: cz.x, y: cz.minY, z: cz.z },
        };
      }
      return {
        text: 'Collect the Ancient Sun Key atop the cliff',
        target: keyObj ? keyObj.position : null,
      };
    }

    // Mission 5: must also defeat the Boss before claiming altar
    if (mission.id === 5) {
      const bossAlive = enemiesRef.current.find((e) => e.isBoss && e.state !== 'dead');
      if (bossAlive) {
        return {
          text: `Defeat ${bossAlive.name}`,
          target: { x: bossAlive.x, y: bossAlive.y, z: bossAlive.z },
        };
      }
    }

    const finalObj = mission.interactables.find((i) => i.id === mission.finalObjectiveId);
    return {
      text: mission.finalObjectiveLabel,
      target: finalObj ? finalObj.position : null,
    };
  };

  // Trigger player melee slash
  const performAttack = () => {
    if (phaseRef.current !== 'playing') return;
    if (attackCooldown.current > 0 || isClimbing.current) return;

    attackCooldown.current = 0.44;
    animStateRef.current.attackTimer = 0.32;
    soundEngine.init();
    soundEngine.playSlash();

    // Facing direction vector
    const dirX = Math.sin(animStateRef.current.facingYaw);
    const dirZ = Math.cos(animStateRef.current.facingYaw);

    let hitAny = false;
    enemiesRef.current.forEach((enemy) => {
      if (enemy.state === 'dead') return;
      const dx = enemy.x - playerPos.current.x;
      const dz = enemy.z - playerPos.current.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 3.35) {
        const dot = dist > 0.01 ? (dx / dist) * dirX + (dz / dist) * dirZ : 1;
        if (dot > -0.15) {
          // Mission 5 boss takes reduced damage until 3 sealing obelisks are activated
          const bossShielded =
            mission.id === 5 && enemy.isBoss && puzzleProgressRef.current < mission.puzzleTargetCount;
          const dmg = bossShielded ? 8 : 30;
          enemy.hp = Math.max(0, enemy.hp - dmg);
          enemy.hurtFlash = 1.0;
          hitAny = true;

          // Knockback
          if (dist > 0.1) {
            enemy.x += (dx / dist) * 0.65;
            enemy.z += (dz / dist) * 0.65;
          }

          if (bossShielded) {
            onToast({
              title: 'Sovereign Shielded!',
              detail: 'Activate all 3 Sealing Obelisks to shatter its armor.',
              kind: 'warning',
            });
          }

          if (enemy.hp <= 0) {
            enemy.state = 'dead';
            enemiesDefeatedRef.current += 1;
            onToast({
              title: `${enemy.name} Defeated`,
              kind: 'discovery',
            });
          }
        }
      }
    });

    if (hitAny) {
      soundEngine.playEnemyHit();
    }
  };

  // Trigger interaction [E]
  const performInteract = () => {
    if (phaseRef.current !== 'playing') return;

    // Find closest valid interactable
    let bestDef = null as (typeof mission.interactables)[number] | null;
    let bestDist = Infinity;

    for (const def of mission.interactables) {
      const done = completedRef.current.has(def.id);
      if (done && def.type !== 'clue') continue;
      if (def.type === 'ancient_door' && def.targetDoorId && openedDoorsRef.current.has(def.targetDoorId)) continue;

      const gy = def.position.y > 0.1 ? def.position.y : groundHeightAt(def.position.x, def.position.z, mission.id);
      const dist = Math.hypot(
        playerPos.current.x - def.position.x,
        playerPos.current.y - gy,
        playerPos.current.z - def.position.z
      );
      if (dist <= def.radius && dist < bestDist) {
        bestDist = dist;
        bestDef = def;
      }
    }

    if (!bestDef) {
      // Allow pressing E at a vine wall to begin climbing
      for (let i = 0; i < mission.climbZones.length; i++) {
        const cz = mission.climbZones[i];
        if (
          Math.abs(playerPos.current.x - cz.x) < 2.6 &&
          Math.abs(playerPos.current.z - cz.z) < cz.width * 0.5 + 1.2 &&
          playerPos.current.y < cz.maxY - 0.35
        ) {
          isClimbing.current = true;
          activeClimbIdx.current = i;
          playerVelY.current = 0;
          soundEngine.init();
          soundEngine.playJump();
          return;
        }
      }
      return;
    }
    soundEngine.init();

    if (bestDef.type === 'clue') {
      completedRef.current.add(bestDef.id);
      setCompletedInteractables(new Set(completedRef.current));
      soundEngine.playPuzzleChime(1);
      if (document.pointerLockElement) document.exitPointerLock?.();
      onOpenLore({
        title: bestDef.clueTitle || bestDef.label,
        text: bestDef.clueText || 'An ancient inscription worn by centuries of jungle rain.',
      });
      return;
    }

    if (bestDef.type === 'healing_shrine') {
      completedRef.current.add(bestDef.id);
      setCompletedInteractables(new Set(completedRef.current));
      hpRef.current = Math.min(maxHp, hpRef.current + 55);
      soundEngine.playPuzzleChime(3);
      onToast({ title: 'Health Restored', detail: '+55 HP from the Ancient Font', kind: 'discovery' });
      return;
    }

    if (bestDef.type === 'key') {
      completedRef.current.add(bestDef.id);
      setCompletedInteractables(new Set(completedRef.current));
      if (bestDef.keyName) keysOwnedRef.current.push(bestDef.keyName);
      soundEngine.playArtifactFanfare();
      onToast({ title: 'Acquired: Ancient Sun Key', detail: 'Use it to unseal the Temple Entrance', kind: 'artifact' });
      return;
    }

    if (
      bestDef.type === 'rune_pillar' ||
      bestDef.type === 'glyph_dial' ||
      bestDef.type === 'echo_crystal' ||
      bestDef.type === 'mirror_prism'
    ) {
      completedRef.current.add(bestDef.id);
      setCompletedInteractables(new Set(completedRef.current));
      puzzleProgressRef.current += 1;
      soundEngine.playPuzzleChime(puzzleProgressRef.current);

      const remaining = mission.puzzleTargetCount - puzzleProgressRef.current;
      onToast({
        title: `${bestDef.label} Activated`,
        detail: remaining > 0 ? `${remaining} remaining` : 'All ancient mechanisms aligned!',
        kind: 'objective',
      });

      if (puzzleProgressRef.current >= mission.puzzleTargetCount && bestDef.targetDoorId) {
        openedDoorsRef.current.add(bestDef.targetDoorId);
        setOpenedDoors(new Set(openedDoorsRef.current));
        soundEngine.playDoorOpen();
        onToast({
          title: 'Secret Passage Unsealed!',
          detail: 'The way forward is now open.',
          kind: 'artifact',
        });
      }
      return;
    }

    if (bestDef.type === 'ancient_door') {
      const needsPuzzle = (bestDef.requiredPuzzleCount || 0) > puzzleProgressRef.current;
      const needsKey = bestDef.requiredKey && !keysOwnedRef.current.includes(bestDef.requiredKey);
      if (needsPuzzle || needsKey) {
        soundEngine.playPlayerHurt();
        onToast({
          title: 'The Temple Gate is Sealed',
          detail: needsPuzzle
            ? `Awaken all ${bestDef.requiredPuzzleCount} Sun Rune Pillars first.`
            : 'Requires the Sun Key from the eastern vine cliff.',
          kind: 'warning',
        });
        return;
      }

      if (bestDef.targetDoorId) {
        openedDoorsRef.current.add(bestDef.targetDoorId);
        setOpenedDoors(new Set(openedDoorsRef.current));
      }
      completedRef.current.add(bestDef.id);
      setCompletedInteractables(new Set(completedRef.current));
      soundEngine.playDoorOpen();
      onToast({
        title: 'Lost Kingdom Gate Opened!',
        detail: 'Stepping into the ancient sanctuary...',
        kind: 'artifact',
      });
      if (bestDef.id === mission.finalObjectiveId) {
        missionFinishTimer.current = 1.5;
      }
      return;
    }

    if (bestDef.type === 'boss_altar') {
      if (puzzleProgressRef.current < (bestDef.requiredPuzzleCount || 0)) {
        onToast({
          title: 'Altar Sealed',
          detail: 'Activate all 3 Sealing Obelisks first.',
          kind: 'warning',
        });
        return;
      }
      const bossAlive = enemiesRef.current.some((e) => e.isBoss && e.state !== 'dead');
      if (bossAlive) {
        onToast({
          title: 'Guarded by the Sovereign',
          detail: 'Defeat the Eternal King’s Automaton before claiming the Crown!',
          kind: 'warning',
        });
        return;
      }
      completedRef.current.add(bestDef.id);
      setCompletedInteractables(new Set(completedRef.current));
      artifactsCountRef.current += 1;
      soundEngine.playArtifactFanfare();
      onToast({
        title: 'Claimed: Crown of Eternity!',
        detail: 'You uncovered the ultimate secret of the Lost Kingdom!',
        kind: 'artifact',
      });
      missionFinishTimer.current = 1.4;
      return;
    }

    if (bestDef.type === 'artifact' || bestDef.type === 'treasure_chest') {
      completedRef.current.add(bestDef.id);
      setCompletedInteractables(new Set(completedRef.current));
      if (bestDef.isMainArtifact) artifactsCountRef.current += 1;
      treasuresCountRef.current += 1;
      soundEngine.playArtifactFanfare();
      onToast({
        title: `Discovered: ${bestDef.artifactName || bestDef.label}`,
        detail: bestDef.id === mission.finalObjectiveId ? 'Mission Objective Complete!' : 'Added to Explorer Satchel',
        kind: 'artifact',
      });

      if (bestDef.id === mission.finalObjectiveId) {
        missionFinishTimer.current = 1.4;
      }
    }
  };

  // Keyboard & Mouse Listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysDown.current[e.code] = true;
      if (e.code === 'Escape' && phaseRef.current === 'playing') {
        if (document.pointerLockElement) document.exitPointerLock?.();
        onPauseToggle();
      }
      if (e.code === 'KeyE' && phaseRef.current === 'playing') {
        performInteract();
      }
      if (e.code === 'KeyF' && phaseRef.current === 'playing') {
        performAttack();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.current[e.code] = false;
    };

    const onPointerLockChange = () => {
      pointerLockedRef.current = document.pointerLockElement === gl.domElement;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (phaseRef.current !== 'playing') return;
      if (e.target !== gl.domElement) return;
      soundEngine.init();
      draggingRef.current = true;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };

      if (!pointerLockedRef.current && gl.domElement.requestPointerLock) {
        try {
          gl.domElement.requestPointerLock();
        } catch {
          // Fallback to drag camera if pointer lock is blocked
        }
      }
      if (e.button === 0) {
        performAttack();
      }
    };

    const onMouseUp = () => {
      draggingRef.current = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (phaseRef.current !== 'playing') return;
      const sens = 0.0026 * settingsRef.current.mouseSensitivity;
      if (pointerLockedRef.current) {
        cameraYaw.current -= e.movementX * sens;
        cameraPitch.current = THREE.MathUtils.clamp(cameraPitch.current + e.movementY * sens, -0.15, 1.05);
      } else if (draggingRef.current) {
        const dx = e.clientX - lastMouseRef.current.x;
        const dy = e.clientY - lastMouseRef.current.y;
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
        cameraYaw.current -= dx * sens * 1.4;
        cameraPitch.current = THREE.MathUtils.clamp(cameraPitch.current + dy * sens * 1.4, -0.15, 1.05);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
    };
  }, [gl]);

  // Collision Helper (2-pass iterative resolution across all boxes, rocks, trees, structures & cliffs)
  const resolveCollisions = (nx: number, nz: number, py: number, bodyRadius = 0.45) => {
    let x = nx;
    let z = nz;

    // Boundary radius
    const distFromCenter = Math.hypot(x, z);
    if (distFromCenter > mission.playAreaRadius) {
      const s = mission.playAreaRadius / distFromCenter;
      x *= s;
      z *= s;
    }

    for (let pass = 0; pass < 2; pass++) {
      // AABB colliders (skip if standing on top of plateau or door opened)
      for (const box of allBoxColliders) {
        if (box.doorId && openedDoorsRef.current.has(box.doorId)) continue;
        const topY = box.y + box.halfH;
        if (py >= topY - 0.25) continue;

        const minX = box.x - box.halfW - bodyRadius;
        const maxX = box.x + box.halfW + bodyRadius;
        const minZ = box.z - box.halfD - bodyRadius;
        const maxZ = box.z + box.halfD + bodyRadius;

        if (x > minX && x < maxX && z > minZ && z < maxZ) {
          const dxLeft = Math.abs(x - minX);
          const dxRight = Math.abs(maxX - x);
          const dzFront = Math.abs(z - minZ);
          const dzBack = Math.abs(maxZ - z);
          const m = Math.min(dxLeft, dxRight, dzFront, dzBack);
          if (m === dxLeft) x = minX;
          else if (m === dxRight) x = maxX;
          else if (m === dzFront) z = minZ;
          else z = maxZ;
        }
      }

      // Cylinder colliders (rocks, trees, crystals, pillars, statues, braziers, tablets, chests)
      for (const cyl of allCylinderColliders) {
        if (cyl.maxY !== undefined && py >= cyl.maxY - 0.2) continue;
        const dx = x - cyl.x;
        const dz = z - cyl.z;
        const dist = Math.hypot(dx, dz);
        const minD = cyl.radius + bodyRadius;
        if (dist < minD) {
          if (dist > 0.0001) {
            x = cyl.x + (dx / dist) * minD;
            z = cyl.z + (dz / dist) * minD;
          } else {
            x = cyl.x + minD;
          }
        }
      }
    }

    return { x, z };
  };

  // Main Frame Simulation Loop
  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    // Title Screen Cinematic Flyby Camera
    if (phase === 'title') {
      missionClockRef.current += dt;
      const t = missionClockRef.current * 0.16;
      camera.position.set(Math.sin(t) * 26, 11 + Math.sin(t * 1.5) * 2, Math.cos(t) * 28 - 4);
      camera.lookAt(0, 3.2, -14);
      return;
    }

    if (phase !== 'playing') return;

    missionClockRef.current += dt;

    // Delayed mission completion celebration
    if (missionFinishTimer.current > 0) {
      missionFinishTimer.current -= dt;
      if (missionFinishTimer.current <= 0) {
        missionFinishTimer.current = -1;
        if (document.pointerLockElement) document.exitPointerLock?.();
        onMissionComplete({
          time: missionClockRef.current,
          artifacts: artifactsCountRef.current,
          totalArtifacts: mission.totalArtifacts,
          enemiesDefeated: enemiesDefeatedRef.current,
        });
        return;
      }
    }

    // Timers
    if (invulnTimer.current > 0) invulnTimer.current = Math.max(0, invulnTimer.current - dt);
    if (attackCooldown.current > 0) attackCooldown.current = Math.max(0, attackCooldown.current - dt);
    if (animStateRef.current.attackTimer > 0) {
      animStateRef.current.attackTimer = Math.max(0, animStateRef.current.attackTimer - dt);
    }
    animStateRef.current.hurtFlash = invulnTimer.current > 0.55 ? (invulnTimer.current - 0.55) / 0.35 : 0;

    // Arrow keys also rotate camera gently if desired
    if (keysDown.current['ArrowLeft']) cameraYaw.current += dt * 2.1;
    if (keysDown.current['ArrowRight']) cameraYaw.current -= dt * 2.1;

    // Movement Input
    const forwardIn = (keysDown.current['KeyW'] ? 1 : 0) - (keysDown.current['KeyS'] ? 1 : 0);
    const strafeIn = (keysDown.current['KeyD'] ? 1 : 0) - (keysDown.current['KeyA'] ? 1 : 0);
    const wantsJump = Boolean(keysDown.current['Space']);
    const wantsSprint = Boolean(keysDown.current['ShiftLeft'] || keysDown.current['ShiftRight']);

    // Check Climbable Ledges (generous zone along the vine wall)
    let nearClimbIdx = -1;
    for (let i = 0; i < mission.climbZones.length; i++) {
      const cz = mission.climbZones[i];
      const nearX = Math.abs(playerPos.current.x - cz.x) < 2.6;
      const nearZ = Math.abs(playerPos.current.z - cz.z) < cz.width * 0.5 + 1.2;
      if (nearX && nearZ && playerPos.current.y >= cz.minY - 0.8 && playerPos.current.y <= cz.maxY + 0.35) {
        nearClimbIdx = i;
        break;
      }
    }

    if (isClimbing.current) {
      const cz = mission.climbZones[activeClimbIdx.current];
      if (!cz) {
        isClimbing.current = false;
      } else {
        const wantsUp = wantsJump || forwardIn > 0 || strafeIn !== 0 || Boolean(keysDown.current['KeyE']);
        const climbDir = wantsUp ? 1 : forwardIn < 0 ? -1 : 0;
        playerPos.current.x = THREE.MathUtils.lerp(playerPos.current.x, cz.x, 0.25);
        playerPos.current.z = THREE.MathUtils.lerp(playerPos.current.z, cz.z, 0.2);
        playerPos.current.y += climbDir * 3.5 * dt;
        animStateRef.current.facingYaw = cz.facingYaw;

        if (playerPos.current.y >= cz.maxY) {
          playerPos.current.set(cz.topLanding.x, cz.topLanding.y, cz.topLanding.z);
          playerVelY.current = 0;
          isGrounded.current = true;
          isClimbing.current = false;
        } else if (playerPos.current.y <= cz.minY && climbDir < 0) {
          playerPos.current.y = groundHeightAt(playerPos.current.x, playerPos.current.z, mission.id);
          isClimbing.current = false;
        }
      }
    } else {
      // Enter climb mode if next to vine wall & pressing Space, W, A/D into wall, or E
      const tryingToClimb = wantsJump || forwardIn > 0 || strafeIn !== 0 || Boolean(keysDown.current['KeyE']);
      if (nearClimbIdx >= 0 && tryingToClimb && playerPos.current.y < mission.climbZones[nearClimbIdx].maxY - 0.35) {
        isClimbing.current = true;
        activeClimbIdx.current = nearClimbIdx;
        playerVelY.current = 0;
      } else {
        // Normal horizontal movement
        const isMoving = forwardIn !== 0 || strafeIn !== 0;
        const canSprint = wantsSprint && isMoving && staminaRef.current > 2;
        if (canSprint) {
          staminaRef.current = Math.max(0, staminaRef.current - 26 * dt);
        } else {
          staminaRef.current = Math.min(maxStamina, staminaRef.current + 18 * dt);
        }

        const moveSpeed = canSprint ? 10.2 : 6.2;

        // Forward is -Z rotated by cameraYaw
        _forward.set(-Math.sin(cameraYaw.current), 0, -Math.cos(cameraYaw.current));
        _right.set(Math.cos(cameraYaw.current), 0, -Math.sin(cameraYaw.current));

        let moveX = _forward.x * forwardIn + _right.x * strafeIn;
        let moveZ = _forward.z * forwardIn + _right.z * strafeIn;
        const moveLen = Math.hypot(moveX, moveZ);

        if (moveLen > 0.001) {
          moveX /= moveLen;
          moveZ /= moveLen;
          const nextX = playerPos.current.x + moveX * moveSpeed * dt;
          const nextZ = playerPos.current.z + moveZ * moveSpeed * dt;
          const resolved = resolveCollisions(nextX, nextZ, playerPos.current.y);
          playerPos.current.x = resolved.x;
          playerPos.current.z = resolved.z;

          animStateRef.current.facingYaw = Math.atan2(moveX, moveZ);
          animStateRef.current.speed = moveSpeed;
          animStateRef.current.isSprinting = canSprint;

          // Footstep audio
          if (isGrounded.current) {
            footstepTimer.current -= dt;
            if (footstepTimer.current <= 0) {
              footstepTimer.current = canSprint ? 0.28 : 0.42;
              soundEngine.playFootstep(canSprint, mission.id === 1 ? 'grass' : 'stone');
            }
          }
        } else {
          animStateRef.current.speed = 0;
          animStateRef.current.isSprinting = false;
        }

        // Jumping & Gravity
        if (wantsJump && isGrounded.current) {
          playerVelY.current = 8.4;
          isGrounded.current = false;
          soundEngine.playJump();
        }

        playerVelY.current -= 21 * dt;
        playerPos.current.y += playerVelY.current * dt;

        const floorY = groundHeightAt(playerPos.current.x, playerPos.current.z, mission.id);
        if (playerPos.current.y <= floorY) {
          playerPos.current.y = floorY;
          playerVelY.current = 0;
          isGrounded.current = true;
        } else if (playerPos.current.y > floorY + 0.15) {
          isGrounded.current = false;
        }
      }
    }

    animStateRef.current.isGrounded = isGrounded.current;
    animStateRef.current.isClimbing = isClimbing.current;

    // Sync player Three.js group transform
    if (playerGroupRef.current) {
      playerGroupRef.current.position.copy(playerPos.current);
    }

    // Third-person smooth camera follow with wall-clip pull-in
    let camDist = 6.2;
    for (let step = 1; step <= 4; step++) {
      const testDist = (camDist * step) / 4;
      const tx = playerPos.current.x + Math.sin(cameraYaw.current) * Math.cos(cameraPitch.current) * testDist;
      const tz = playerPos.current.z + Math.cos(cameraYaw.current) * Math.cos(cameraPitch.current) * testDist;
      const ty = playerPos.current.y + 1.85 + Math.sin(cameraPitch.current) * testDist;
      let blocked = false;
      for (const box of allBoxColliders) {
        if (box.doorId && openedDoorsRef.current.has(box.doorId)) continue;
        if (
          tx > box.x - box.halfW - 0.3 &&
          tx < box.x + box.halfW + 0.3 &&
          tz > box.z - box.halfD - 0.3 &&
          tz < box.z + box.halfD + 0.3 &&
          ty < box.y + box.halfH + 0.3
        ) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        camDist = Math.max(1.8, testDist - 0.5);
        break;
      }
    }
    const targetCamX = playerPos.current.x + Math.sin(cameraYaw.current) * Math.cos(cameraPitch.current) * camDist;
    const targetCamZ = playerPos.current.z + Math.cos(cameraYaw.current) * Math.cos(cameraPitch.current) * camDist;
    const desiredCamY = Math.max(
      groundHeightAt(targetCamX, targetCamZ, mission.id) + 0.9,
      playerPos.current.y + 1.85 + Math.sin(cameraPitch.current) * camDist
    );

    _camDesired.set(targetCamX, desiredCamY, targetCamZ);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesired.x, 12, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, _camDesired.y, 12, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesired.z, 12, dt);

    _camLook.set(playerPos.current.x, playerPos.current.y + 1.45, playerPos.current.z);
    camera.lookAt(_camLook);

    // Dynamic FOV subtly widens while sprinting
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = animStateRef.current.isSprinting ? 65 : 58;
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
        camera.updateProjectionMatrix();
      }
    }

    // Waterfall spatial audio proximity
    let wfProx = 0;
    if (mission.hasWaterfall) {
      const dWf = Math.hypot(
        playerPos.current.x - mission.hasWaterfall.x,
        playerPos.current.z - mission.hasWaterfall.z
      );
      wfProx = Math.max(0, 1 - dWf / 34);
    }
    soundEngine.setWaterfallProximity(wfProx);

    // Trap hazard check
    for (const trap of mission.traps) {
      const phaseVal = ((missionClockRef.current + trap.phaseOffset) % trap.cycleDuration) / trap.cycleDuration;
      const isDangerous =
        trap.type === 'pendulum'
          ? Math.abs(Math.sin(((missionClockRef.current + trap.phaseOffset) / trap.cycleDuration) * Math.PI * 2)) < 0.25
          : phaseVal >= 0.55 && phaseVal <= 0.85;
      if (isDangerous) {
        const distT = Math.hypot(playerPos.current.x - trap.position.x, playerPos.current.z - trap.position.z);
        if (distT < trap.radius && Math.abs(playerPos.current.y - trap.position.y) < 1.5 && invulnTimer.current <= 0) {
          hpRef.current = Math.max(0, hpRef.current - trap.damage);
          invulnTimer.current = 0.9;
          soundEngine.playPlayerHurt();
          onToast({ title: 'Trap Triggered!', detail: `-${trap.damage} HP`, kind: 'warning' });
          if (hpRef.current <= 0) {
            if (document.pointerLockElement) document.exitPointerLock?.();
            onGameOver();
            return;
          }
        }
      }
    }

    // Enemy AI Update
    let anyChasing = false;
    let activeBoss: { name: string; hp: number; maxHp: number } | null = null;

    for (let i = 0; i < enemiesRef.current.length; i++) {
      const e = enemiesRef.current[i];
      const def = mission.enemies[i];
      if (e.state === 'dead') continue;

      if (e.hurtFlash > 0) e.hurtFlash = Math.max(0, e.hurtFlash - dt * 4);

      const dx = playerPos.current.x - e.x;
      const dz = playerPos.current.z - e.z;
      const dist = Math.hypot(dx, dz);

      if (e.isBoss && dist < 32) {
        activeBoss = { name: e.name, hp: e.hp, maxHp: e.maxHp };
      }

      if (e.state === 'patrol') {
        const angle = missionClockRef.current * 0.55 + i * 2.1;
        const tx = def.position.x + Math.cos(angle) * def.patrolRadius * 0.6;
        const tz = def.position.z + Math.sin(angle) * def.patrolRadius * 0.6;
        const pdx = tx - e.x;
        const pdz = tz - e.z;
        const pdist = Math.hypot(pdx, pdz);
        if (pdist > 0.2) {
          e.x += (pdx / pdist) * (def.speed * 0.45) * dt;
          e.z += (pdz / pdist) * (def.speed * 0.45) * dt;
          e.yaw = Math.atan2(pdx, pdz);
        }
        if (dist < def.detectRange) {
          e.state = 'chase';
        }
      } else if (e.state === 'chase') {
        anyChasing = true;
        if (dist > def.detectRange * 1.45) {
          e.state = 'patrol';
        } else if (dist <= def.attackRange) {
          e.state = 'windup';
          e.stateTimer = 0.45;
          e.yaw = Math.atan2(dx, dz);
        } else if (dist > 0.1) {
          const nextEX = e.x + (dx / dist) * def.speed * dt;
          const nextEZ = e.z + (dz / dist) * def.speed * dt;
          const res = resolveCollisions(nextEX, nextEZ, e.y, 0.55);
          e.x = res.x;
          e.z = res.z;
          e.yaw = Math.atan2(dx, dz);
        }
      } else if (e.state === 'windup') {
        anyChasing = true;
        e.yaw = Math.atan2(dx, dz);
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = 0.22;
          if (dist <= def.attackRange + 0.75 && Math.abs(playerPos.current.y - e.y) < 1.8 && invulnTimer.current <= 0) {
            hpRef.current = Math.max(0, hpRef.current - def.damage);
            invulnTimer.current = 0.85;
            soundEngine.playPlayerHurt();
            if (hpRef.current <= 0) {
              if (document.pointerLockElement) document.exitPointerLock?.();
              onGameOver();
              return;
            }
          }
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.7;
        }
      } else if (e.state === 'recover') {
        anyChasing = true;
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'chase';
        }
      }

      // Soft body separation so enemies & player never overlap through each other
      const sepDx = playerPos.current.x - e.x;
      const sepDz = playerPos.current.z - e.z;
      const sepDist = Math.hypot(sepDx, sepDz);
      const minBodyDist = e.isBoss ? 1.4 : 0.95;
      if (sepDist < minBodyDist && Math.abs(playerPos.current.y - e.y) < 1.8 && sepDist > 0.001) {
        const push = (minBodyDist - sepDist) * 0.5;
        const pRes = resolveCollisions(
          playerPos.current.x + (sepDx / sepDist) * push,
          playerPos.current.z + (sepDz / sepDist) * push,
          playerPos.current.y
        );
        playerPos.current.x = pRes.x;
        playerPos.current.z = pRes.z;
      }

      e.y = groundHeightAt(e.x, e.z, mission.id);
    }

    soundEngine.setCombatIntensity(anyChasing);

    // Throttled HUD State Sync (~15Hz for crisp bars without excessive React churn)
    hudThrottleRef.current += dt;
    if (hudThrottleRef.current >= 0.065) {
      hudThrottleRef.current = 0;

      // Nearest interaction prompt
      let activePrompt: HUDState['activePrompt'] = null;
      let bestDist = Infinity;

      for (const def of mission.interactables) {
        const done = completedRef.current.has(def.id);
        if (done && def.type !== 'clue') continue;
        if (def.type === 'ancient_door' && def.targetDoorId && openedDoorsRef.current.has(def.targetDoorId)) continue;

        const gy = def.position.y > 0.1 ? def.position.y : groundHeightAt(def.position.x, def.position.z, mission.id);
        const dist = Math.hypot(
          playerPos.current.x - def.position.x,
          playerPos.current.y - gy,
          playerPos.current.z - def.position.z
        );
        if (dist <= def.radius && dist < bestDist) {
          bestDist = dist;
          activePrompt = { id: def.id, label: def.prompt, actionKey: 'E' };
        }
      }

      if (!activePrompt && nearClimbIdx >= 0 && !isClimbing.current) {
        activePrompt = {
          id: mission.climbZones[nearClimbIdx].id,
          label: 'Climb Vine Cliff (Hold W / Space)',
          actionKey: 'Space / E',
        };
      }

      const obj = computeObjective();

      onHudUpdate({
        hp: hpRef.current,
        maxHp,
        stamina: staminaRef.current,
        maxStamina,
        artifactsCollected: artifactsCountRef.current,
        totalArtifacts: mission.totalArtifacts,
        treasuresFound: treasuresCountRef.current,
        enemiesDefeated: enemiesDefeatedRef.current,
        keysOwned: [...keysOwnedRef.current],
        puzzleProgress: puzzleProgressRef.current,
        puzzleTarget: mission.puzzleTargetCount,
        doorUnlocked: openedDoorsRef.current.size > 0,
        objectiveText: obj.text,
        objectiveTarget: obj.target,
        playerPos: { x: playerPos.current.x, y: playerPos.current.y, z: playerPos.current.z },
        cameraYaw: cameraYaw.current,
        activePrompt,
        activeBoss,
        isClimbing: isClimbing.current,
        isNearWaterfall: wfProx > 0.35,
        elapsedTime: missionClockRef.current,
        pointerLocked: pointerLockedRef.current,
      });
    }
  });

  return (
    <>
      <EnvironmentSetup />
      <WorldEnvironment
        mission={mission}
        atmosphereOverride={settings.atmosphereOverride}
        shadowsEnabled={settings.shadowsEnabled}
        isSoftwareGl={isSoftwareGl}
        completedInteractables={completedInteractables}
        openedDoors={openedDoors}
        missionClockRef={missionClockRef}
      />

      {phase !== 'title' && (
        <PlayerCharacter groupRef={playerGroupRef} animStateRef={animStateRef} />
      )}

      {enemiesRef.current.map((enemy) => (
        <EnemyActor key={enemy.id} enemyState={enemy} />
      ))}
    </>
  );
};

export const GameScene: React.FC<GameSceneProps> = (props) => {
  const [isSoftwareGl, setIsSoftwareGl] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  return (
    <div className="relative w-full h-full">
      <Canvas
        key={`${props.mission.id}_${props.runKey}`}
        shadows={!isSoftwareGl && props.settings.shadowsEnabled}
        dpr={isSoftwareGl ? 1 : [1, 1.5]}
        camera={{ fov: 58, near: 0.2, far: 260, position: [0, 8, 36] }}
        gl={{
          antialias: true,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        }}
        onCreated={({ gl }) => {
          const rawCtx = gl.getContext();
          if (rawCtx && isSoftwareRendererFromGL(rawCtx)) {
            gl.shadowMap.enabled = false;
            setIsSoftwareGl(true);
          }
          const canvas = gl.domElement;
          canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          canvas.addEventListener('webglcontextrestored', () => {
            setContextLost(false);
          });
        }}
      >
        <InnerGameWorld {...props} isSoftwareGl={isSoftwareGl} />
      </Canvas>

      {contextLost && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0b120e]/92 text-[#f2ead3] p-8 text-center">
          <h2 className="font-display text-2xl text-[#d4af37] mb-2">Restoring 3D Viewport</h2>
          <p className="text-sm text-[#c8bfa6] max-w-md">
            Your browser temporarily suspended WebGL graphics. Waiting for graphics context recovery, or click below to continue.
          </p>
          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setContextLost(false)}
              className="px-6 py-2.5 bg-[#d4af37] text-[#090f0b] font-semibold rounded cursor-pointer"
            >
              Resume 3D View
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#16241b] border border-[#8c6b2f]/60 text-[#f2ead3] font-medium rounded cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
