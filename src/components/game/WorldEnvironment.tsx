import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Sky, Stars, Sparkles } from '@react-three/drei';
import { AtmosphereMode, InteractableDef, MissionConfig, StructureDef, TrapDef } from '../../types/game';
import { groundHeightAt } from '../../game/missions';
import { getMissionWorldProps } from '../../game/worldProps';
import { getProceduralTextures } from '../../game/textures';

interface WorldEnvironmentProps {
  mission: MissionConfig;
  atmosphereOverride: AtmosphereMode;
  shadowsEnabled: boolean;
  isSoftwareGl: boolean;
  completedInteractables: Set<string>;
  openedDoors: Set<string>;
  missionClockRef: React.MutableRefObject<number>;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export const WorldEnvironment: React.FC<WorldEnvironmentProps> = ({
  mission,
  atmosphereOverride,
  shadowsEnabled,
  isSoftwareGl,
  completedInteractables,
  openedDoors,
  missionClockRef,
}) => {
  const textures = useMemo(() => getProceduralTextures(), []);

  // Determine effective lighting & sky mood
  const mood = useMemo(() => {
    if (mission.atmosphere === 'cavern_night') return 'cavern';
    if (mission.atmosphere === 'sanctum_void') return 'sanctum';
    if (atmosphereOverride === 'day') return 'day';
    if (atmosphereOverride === 'dusk') return 'dusk';
    if (atmosphereOverride === 'night') return 'night';
    if (mission.atmosphere === 'jungle_day') return 'day';
    if (mission.atmosphere === 'temple_dusk') return 'dusk';
    return 'night';
  }, [mission.atmosphere, atmosphereOverride]);

  const atmosphereConfig = useMemo(() => {
    switch (mood) {
      case 'day':
        return {
          bg: '#6da597',
          fogColor: '#6da597',
          fogDensity: 0.011,
          sunColor: '#ffe7b3',
          sunIntensity: 2.1,
          sunPos: [38, 52, 24] as [number, number, number],
          hemiSky: '#98e0d8',
          hemiGround: '#243a24',
          hemiIntensity: 0.85,
          showSky: true,
          showStars: false,
          sunElevation: 0.35,
        };
      case 'dusk':
        return {
          bg: '#2c1e24',
          fogColor: '#362328',
          fogDensity: 0.0135,
          sunColor: '#ff9654',
          sunIntensity: 1.55,
          sunPos: [-42, 18, -28] as [number, number, number],
          hemiSky: '#96656c',
          hemiGround: '#1a1510',
          hemiIntensity: 0.72,
          showSky: true,
          showStars: true,
          sunElevation: 0.04,
        };
      case 'cavern':
        return {
          bg: '#0b101b',
          fogColor: '#0b101b',
          fogDensity: 0.018,
          sunColor: '#68b8ff',
          sunIntensity: 0.9,
          sunPos: [12, 36, 15] as [number, number, number],
          hemiSky: '#284a70',
          hemiGround: '#10101a',
          hemiIntensity: 0.68,
          showSky: false,
          showStars: false,
          sunElevation: -0.2,
        };
      case 'sanctum':
        return {
          bg: '#080c17',
          fogColor: '#080c17',
          fogDensity: 0.014,
          sunColor: '#82d4ff',
          sunIntensity: 1.05,
          sunPos: [0, 42, -10] as [number, number, number],
          hemiSky: '#3b4e8a',
          hemiGround: '#14111c',
          hemiIntensity: 0.72,
          showSky: false,
          showStars: true,
          sunElevation: -0.3,
        };
      case 'night':
      default:
        return {
          bg: '#0f1924',
          fogColor: '#0f1924',
          fogDensity: 0.014,
          sunColor: '#9ec5ff',
          sunIntensity: 1.05,
          sunPos: [-28, 36, 22] as [number, number, number],
          hemiSky: '#42608a',
          hemiGround: '#151c17',
          hemiIntensity: 0.68,
          showSky: false,
          showStars: true,
          sunElevation: -0.1,
        };
    }
  }, [mood]);

  // Procedural terrain mesh extending well beyond playable zone (150x150)
  const terrainGeo = useMemo(() => {
    const size = 150;
    const segs = 64;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      let y = groundHeightAt(x, z, mission.id);
      // Raise outer perimeter hills smoothly beyond playAreaRadius for natural enclosure
      const dist = Math.hypot(x, z);
      if (dist > mission.playAreaRadius + 2) {
        const rim = (dist - (mission.playAreaRadius + 2)) * 0.42;
        y += Math.min(14, rim + Math.sin(x * 0.2) * Math.cos(z * 0.2) * 1.4);
      }
      pos.setY(i, y);
    }
    geo.computeVertexNormals();
    return geo;
  }, [mission.id, mission.playAreaRadius]);

  const groundMaterial = useMemo(() => {
    if (mission.id === 1) {
      return new THREE.MeshStandardMaterial({
        map: textures.jungleGround,
        roughness: 0.92,
        metalness: 0.02,
      });
    }
    if (mission.id === 3 || mission.id === 5) {
      return new THREE.MeshStandardMaterial({
        map: textures.cavernRock,
        roughness: 0.85,
        metalness: 0.12,
      });
    }
    return new THREE.MeshStandardMaterial({
      map: textures.ancientStone,
      color: mission.id === 4 ? '#787e84' : '#857d6e',
      roughness: 0.88,
      metalness: 0.06,
    });
  }, [mission.id, textures]);

  const stoneMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.ancientStone,
        color: mission.id === 3 ? '#4c5468' : mission.id === 5 ? '#3e4257' : '#968f7e',
        roughness: 0.84,
        metalness: 0.08,
      }),
    [mission.id, textures]
  );

  const bronzeMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.carvedGold,
        color: '#d4a644',
        roughness: 0.28,
        metalness: 0.88,
      }),
    [textures]
  );

  const waterMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.waterRipple,
        color: mission.id === 3 ? '#1e90b8' : '#268e89',
        roughness: 0.15,
        metalness: 0.35,
        transparent: true,
        opacity: 0.84,
      }),
    [mission.id, textures]
  );

  // Instanced foliage / rocks / crystals around the world
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const crystalRef = useRef<THREE.InstancedMesh>(null);

  const foliageData = useMemo(() => getMissionWorldProps(mission), [mission]);

  useEffect(() => {
    if (trunkRef.current && canopyRef.current && foliageData.trees.length > 0) {
      foliageData.trees.forEach((t, i) => {
        _dummy.position.set(t.x, t.y + 2.1 * t.s, t.z);
        _dummy.rotation.set(0, t.rot, 0);
        _dummy.scale.set(t.s, t.s, t.s);
        _dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(t.x, t.y + 4.4 * t.s, t.z);
        _dummy.scale.set(t.s * 1.15, t.s * 0.9, t.s * 1.15);
        _dummy.updateMatrix();
        canopyRef.current!.setMatrixAt(i, _dummy.matrix);
        _color.set(t.tint);
        canopyRef.current!.setColorAt(i, _color);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      canopyRef.current.instanceMatrix.needsUpdate = true;
      if (canopyRef.current.instanceColor) canopyRef.current.instanceColor.needsUpdate = true;
      trunkRef.current.computeBoundingSphere();
      canopyRef.current.computeBoundingSphere();
    }

    if (rockRef.current && foliageData.rocks.length > 0) {
      foliageData.rocks.forEach((r, i) => {
        _dummy.position.set(r.x, r.y + 0.35 * r.s, r.z);
        _dummy.rotation.set(0.2, r.rot, 0.15);
        _dummy.scale.set(r.s * 1.2, r.s * 0.75, r.s);
        _dummy.updateMatrix();
        rockRef.current!.setMatrixAt(i, _dummy.matrix);
        _color.set(r.tint);
        rockRef.current!.setColorAt(i, _color);
      });
      rockRef.current.instanceMatrix.needsUpdate = true;
      if (rockRef.current.instanceColor) rockRef.current.instanceColor.needsUpdate = true;
      rockRef.current.computeBoundingSphere();
    }

    if (crystalRef.current && foliageData.crystals.length > 0) {
      foliageData.crystals.forEach((c, i) => {
        _dummy.position.set(c.x, c.y + 0.8 * c.s, c.z);
        _dummy.rotation.set(0.15, c.rot, -0.1);
        _dummy.scale.set(c.s * 0.55, c.s * 1.6, c.s * 0.55);
        _dummy.updateMatrix();
        crystalRef.current!.setMatrixAt(i, _dummy.matrix);
        _color.set(c.tint);
        crystalRef.current!.setColorAt(i, _color);
      });
      crystalRef.current.instanceMatrix.needsUpdate = true;
      if (crystalRef.current.instanceColor) crystalRef.current.instanceColor.needsUpdate = true;
      crystalRef.current.computeBoundingSphere();
    }
  }, [foliageData]);

  // Animate flowing water UVs
  useFrame((_, delta) => {
    textures.waterRipple.offset.y -= delta * 0.45;
  });

  return (
    <>
      <color attach="background" args={[atmosphereConfig.bg]} />
      <fogExp2 attach="fog" args={[atmosphereConfig.fogColor, atmosphereConfig.fogDensity]} />

      {atmosphereConfig.showSky && (
        <Sky
          distance={4500}
          sunPosition={atmosphereConfig.sunPos}
          inclination={0.48}
          azimuth={0.25}
          turbidity={mood === 'dusk' ? 10 : 4}
          rayleigh={mood === 'dusk' ? 3 : 1.5}
        />
      )}

      {atmosphereConfig.showStars && (
        <Stars radius={120} depth={50} count={1800} factor={3.2} saturation={0.4} fade speed={0.4} />
      )}

      {/* Balanced 3-Point Warm/Cool Lighting Rig */}
      <hemisphereLight
        args={[atmosphereConfig.hemiSky, atmosphereConfig.hemiGround, atmosphereConfig.hemiIntensity]}
      />
      <directionalLight
        position={atmosphereConfig.sunPos}
        color={atmosphereConfig.sunColor}
        intensity={atmosphereConfig.sunIntensity}
        castShadow={!isSoftwareGl && shadowsEnabled}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={2}
        shadow-camera-far={130}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[-30, 20, -30]} color="#68a8d8" intensity={0.4} />

      {/* Terrain Ground Mesh */}
      <mesh geometry={terrainGeo} material={groundMaterial} receiveShadow />

      {/* Subterranean Cavern Ceiling Arch (Mission 3 & 5) */}
      {(mission.id === 3 || mission.id === 5) && (
        <mesh position={[0, 18, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <sphereGeometry args={[62, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
          <meshStandardMaterial color="#121520" roughness={0.95} side={THREE.BackSide} />
        </mesh>
      )}

      {/* River & Lake */}
      {mission.hasRiver && (
        <mesh
          position={[mission.hasRiver.xCenter, -0.35, (mission.hasRiver.zStart + mission.hasRiver.zEnd) / 2]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={waterMaterial}
          receiveShadow
        >
          <planeGeometry
            args={[mission.hasRiver.width, mission.hasRiver.zEnd - mission.hasRiver.zStart]}
          />
        </mesh>
      )}
      {mission.hasLake && (
        <mesh
          position={[mission.hasLake.x, -0.32, mission.hasLake.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={waterMaterial}
          receiveShadow
        >
          <circleGeometry args={[mission.hasLake.radius, 32]} />
        </mesh>
      )}

      {/* Cascading Waterfall + Lagoon Mist */}
      {mission.hasWaterfall && (
        <WaterfallAssembly wf={mission.hasWaterfall} waterMaterial={waterMaterial} />
      )}

      {/* Instanced Jungle Trees */}
      {foliageData.trees.length > 0 && (
        <>
          <instancedMesh
            ref={trunkRef}
            args={[undefined, undefined, foliageData.trees.length]}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[0.26, 0.44, 4.4, 7]} />
            <meshStandardMaterial map={textures.bark} color="#5e432c" roughness={0.92} />
          </instancedMesh>
          <instancedMesh
            ref={canopyRef}
            args={[undefined, undefined, foliageData.trees.length]}
            castShadow
            receiveShadow
          >
            <dodecahedronGeometry args={[2.3, 1]} />
            <meshStandardMaterial roughness={0.85} metalness={0.02} />
          </instancedMesh>
        </>
      )}

      {/* Instanced Boulders */}
      {foliageData.rocks.length > 0 && (
        <instancedMesh
          ref={rockRef}
          args={[undefined, undefined, foliageData.rocks.length]}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[0.9, 0]} />
          <meshStandardMaterial roughness={0.9} metalness={0.05} />
        </instancedMesh>
      )}

      {/* Instanced Glowing Crystals (Cavern / Sanctum) */}
      {foliageData.crystals.length > 0 && (
        <instancedMesh ref={crystalRef} args={[undefined, undefined, foliageData.crystals.length]}>
          <octahedronGeometry args={[0.85, 0]} />
          <meshStandardMaterial
            roughness={0.18}
            metalness={0.2}
            emissive="#25b8d9"
            emissiveIntensity={0.85}
          />
        </instancedMesh>
      )}

      {/* Ancient Structures, Bridges, Doors & Braziers */}
      {mission.structures.map((st) => (
        <StructureMesh
          key={st.id}
          structure={st}
          stoneMaterial={stoneMaterial}
          bronzeMaterial={bronzeMaterial}
          isDoorOpen={st.doorId ? openedDoors.has(st.doorId) : false}
        />
      ))}

      {/* Climbable Vine Walls */}
      {mission.climbZones.map((cz) => {
        const halfW = cz.width * 0.42;
        const height = cz.maxY - cz.minY;
        const rungCount = Math.max(5, Math.floor(height * 2.2));
        return (
          <group key={cz.id} position={[cz.x, cz.minY, cz.z]} rotation={[0, cz.facingYaw, 0]}>
            {/* Lush Hanging Vines */}
            {[-halfW, -halfW * 0.35, halfW * 0.35, halfW].map((vx, i) => (
              <mesh key={i} position={[vx, height / 2 + 0.15, 0]} castShadow>
                <cylinderGeometry args={[0.09, 0.12, height + 0.5, 8]} />
                <meshStandardMaterial color="#3c7a30" roughness={0.85} />
              </mesh>
            ))}
            {/* Bronze / Timber Climb Rungs */}
            {Array.from({ length: rungCount }).map((_, idx) => (
              <mesh key={idx} position={[0, 0.42 + idx * (height / rungCount), -0.06]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.055, 0.055, cz.width * 0.85, 8]} />
                <meshStandardMaterial color="#c99b42" roughness={0.45} metalness={0.55} />
              </mesh>
            ))}
            {/* Glowing Base Guide Marker */}
            <mesh position={[0, 0.65, -0.35]}>
              <octahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial color="#5ef28f" emissive="#22c55e" emissiveIntensity={2.0} />
            </mesh>
            <Sparkles position={[0, height * 0.5, -0.3]} count={14} scale={[cz.width * 0.7, height, 0.8]} size={2.8} color="#86efac" />
          </group>
        );
      })}

      {/* Animated Traps */}
      {mission.traps.map((trap) => (
        <TrapMesh key={trap.id} trap={trap} missionClockRef={missionClockRef} />
      ))}

      {/* Interactive Clues, Puzzles, Keys, Chests, Shrines & Artifacts */}
      {mission.interactables.map((inter) => (
        <InteractableMesh
          key={inter.id}
          def={inter}
          missionId={mission.id}
          isCompleted={completedInteractables.has(inter.id)}
          isDoorOpen={inter.targetDoorId ? openedDoors.has(inter.targetDoorId) : false}
          stoneMaterial={stoneMaterial}
          bronzeMaterial={bronzeMaterial}
        />
      ))}
    </>
  );
};

// ----------------------------------------------------------------------------
// Sub-components
// ----------------------------------------------------------------------------

const WaterfallAssembly: React.FC<{
  wf: { x: number; y: number; z: number; width: number; height: number };
  waterMaterial: THREE.Material;
}> = ({ wf, waterMaterial }) => {
  const mistRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (mistRef.current) {
      const t = clock.getElapsedTime();
      mistRef.current.scale.setScalar(1 + Math.sin(t * 2.5) * 0.08);
    }
  });

  return (
    <group position={[wf.x, wf.y, wf.z]}>
      {/* Cliff Backdrop */}
      <mesh position={[0, wf.height / 2, -2.5]} castShadow receiveShadow>
        <boxGeometry args={[wf.width + 8, wf.height + 4, 5]} />
        <meshStandardMaterial color="#42473e" roughness={0.94} />
      </mesh>
      <mesh position={[-(wf.width / 2 + 2.5), wf.height / 2, 0]} castShadow>
        <dodecahedronGeometry args={[3.6, 0]} />
        <meshStandardMaterial color="#3c4438" roughness={0.92} />
      </mesh>
      <mesh position={[wf.width / 2 + 2.5, wf.height / 2, 0]} castShadow>
        <dodecahedronGeometry args={[3.6, 0]} />
        <meshStandardMaterial color="#3c4438" roughness={0.92} />
      </mesh>

      {/* Cascading Waterfall Curtain */}
      <mesh position={[0, wf.height / 2, 0.2]} material={waterMaterial}>
        <planeGeometry args={[wf.width, wf.height]} />
      </mesh>

      {/* Foam Splash & Mist */}
      <group ref={mistRef} position={[0, 0.4, 1.5]}>
        <Sparkles count={45} scale={[wf.width, 2.5, 4]} size={4} speed={1.5} color="#d8faff" />
      </group>
    </group>
  );
};

const StructureMesh: React.FC<{
  structure: StructureDef;
  stoneMaterial: THREE.Material;
  bronzeMaterial: THREE.Material;
  isDoorOpen: boolean;
}> = ({ structure, stoneMaterial, bronzeMaterial, isDoorOpen }) => {
  const doorLeftRef = useRef<THREE.Mesh>(null);
  const doorRightRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const flameRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    if ((structure.kind === 'ancient_door' || structure.kind === 'secret_wall') && doorLeftRef.current) {
      const targetOffset = isDoorOpen ? 4.4 : 0;
      if (structure.kind === 'ancient_door' && doorRightRef.current) {
        doorLeftRef.current.position.x = THREE.MathUtils.damp(doorLeftRef.current.position.x, -2.0 - targetOffset, 3.5, dt);
        doorRightRef.current.position.x = THREE.MathUtils.damp(doorRightRef.current.position.x, 2.0 + targetOffset, 3.5, dt);
      } else {
        // Secret wall sinks into the floor
        const targetY = isDoorOpen ? -6.2 : 0;
        doorLeftRef.current.position.y = THREE.MathUtils.damp(doorLeftRef.current.position.y, targetY, 3.2, dt);
      }
    }

    if (structure.kind === 'astrolabe_ring' && ringRef.current) {
      ringRef.current.rotation.x += dt * 0.25;
      ringRef.current.rotation.y += dt * 0.35;
    }

    if (structure.kind === 'brazier' && flameRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 11 + structure.position.x) * 0.16;
      flameRef.current.scale.set(s, s * 1.25, s);
    }
  });

  const pos: [number, number, number] = [structure.position.x, structure.position.y, structure.position.z];
  const rotY = structure.rotationY || 0;
  const sc = structure.scale || 1;

  if (structure.kind === 'temple_pyramid') {
    return (
      <group position={pos} rotation={[0, rotY, 0]} scale={sc}>
        {/* Stepped Temple Pyramid (composite 6-part structure) */}
        <mesh position={[0, 1.5, 0]} castShadow receiveShadow material={stoneMaterial}>
          <boxGeometry args={[22, 3, 14]} />
        </mesh>
        <mesh position={[0, 4.2, -0.5]} castShadow receiveShadow material={stoneMaterial}>
          <boxGeometry args={[17, 2.6, 11]} />
        </mesh>
        <mesh position={[0, 6.8, -1]} castShadow receiveShadow material={stoneMaterial}>
          <boxGeometry args={[12, 2.6, 8]} />
        </mesh>
        {/* Sanctum Apex Crown */}
        <mesh position={[0, 9.2, -1]} castShadow material={bronzeMaterial}>
          <boxGeometry args={[6.5, 2.2, 5.5]} />
        </mesh>
        {/* Entrance Arch Flank Columns */}
        <mesh position={[-4.5, 3.5, 4.5]} castShadow material={stoneMaterial}>
          <boxGeometry args={[2.2, 7, 2.2]} />
        </mesh>
        <mesh position={[4.5, 3.5, 4.5]} castShadow material={stoneMaterial}>
          <boxGeometry args={[2.2, 7, 2.2]} />
        </mesh>
        <mesh position={[0, 7.2, 4.5]} castShadow material={bronzeMaterial}>
          <boxGeometry args={[11.6, 1.3, 2.5]} />
        </mesh>
      </group>
    );
  }

  if (structure.kind === 'ancient_door') {
    return (
      <group position={pos} rotation={[0, rotY, 0]}>
        <mesh ref={doorLeftRef} position={[-2.0, 2.2, 0]} castShadow receiveShadow material={bronzeMaterial}>
          <boxGeometry args={[3.9, 5.5, 1.2]} />
        </mesh>
        <mesh ref={doorRightRef} position={[2.0, 2.2, 0]} castShadow receiveShadow material={bronzeMaterial}>
          <boxGeometry args={[3.9, 5.5, 1.2]} />
        </mesh>
      </group>
    );
  }

  if (structure.kind === 'secret_wall') {
    return (
      <group position={pos} rotation={[0, rotY, 0]}>
        <mesh ref={doorLeftRef} position={[0, 0, 0]} castShadow receiveShadow material={stoneMaterial}>
          <boxGeometry args={[14.5, 6.4, 2.0]} />
        </mesh>
      </group>
    );
  }

  if (structure.kind === 'bridge') {
    const sx = structure.size?.x || 13;
    const sz = structure.size?.z || 4.8;
    return (
      <group position={pos}>
        {/* Main Deck */}
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow material={stoneMaterial}>
          <boxGeometry args={[sx, 0.5, sz]} />
        </mesh>
        {/* Bronze Railings */}
        <mesh position={[0, 0.85, sz / 2 - 0.15]} castShadow material={bronzeMaterial}>
          <boxGeometry args={[sx, 0.22, 0.22]} />
        </mesh>
        <mesh position={[0, 0.85, -sz / 2 + 0.15]} castShadow material={bronzeMaterial}>
          <boxGeometry args={[sx, 0.22, 0.22]} />
        </mesh>
      </group>
    );
  }

  if (structure.kind === 'pedestal_platform') {
    const sx = structure.size?.x || 10;
    const sy = structure.size?.y || 3;
    const sz = structure.size?.z || 10;
    return (
      <group position={pos}>
        <mesh castShadow receiveShadow material={stoneMaterial}>
          <boxGeometry args={[sx, sy, sz]} />
        </mesh>
        <mesh position={[0, sy / 2 - 0.12, 0]} material={bronzeMaterial}>
          <boxGeometry args={[sx + 0.2, 0.24, sz + 0.2]} />
        </mesh>
      </group>
    );
  }

  if (structure.kind === 'statue') {
    return (
      <group position={pos} rotation={[0, rotY, 0]}>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow material={stoneMaterial}>
          <boxGeometry args={[2.2, 0.9, 2.2]} />
        </mesh>
        <mesh position={[0, 2.0, 0]} castShadow material={stoneMaterial}>
          <boxGeometry args={[1.35, 2.2, 1.1]} />
        </mesh>
        <mesh position={[0, 3.55, 0]} castShadow material={bronzeMaterial}>
          <boxGeometry args={[0.9, 0.95, 0.9]} />
        </mesh>
        <mesh position={[0, 4.3, 0]} castShadow material={bronzeMaterial}>
          <coneGeometry args={[0.62, 0.75, 4]} />
        </mesh>
      </group>
    );
  }

  if (structure.kind === 'ruin_pillar') {
    return (
      <group position={pos}>
        <mesh position={[0, 0.35, 0]} castShadow receiveShadow material={stoneMaterial}>
          <boxGeometry args={[2.0, 0.7, 2.0]} />
        </mesh>
        <mesh position={[0, 3.0, 0]} castShadow receiveShadow material={stoneMaterial}>
          <cylinderGeometry args={[0.72, 0.84, 4.8, 10]} />
        </mesh>
        <mesh position={[0, 5.6, 0]} castShadow material={bronzeMaterial}>
          <boxGeometry args={[1.9, 0.55, 1.9]} />
        </mesh>
      </group>
    );
  }

  if (structure.kind === 'stone_arch') {
    return (
      <group position={pos} rotation={[0, rotY, 0]}>
        <mesh position={[-3.2, 2.5, 0]} castShadow material={stoneMaterial}>
          <boxGeometry args={[1.2, 5, 1.2]} />
        </mesh>
        <mesh position={[3.2, 2.5, 0]} castShadow material={stoneMaterial}>
          <boxGeometry args={[1.2, 5, 1.2]} />
        </mesh>
        <mesh position={[0, 5.4, 0]} castShadow material={bronzeMaterial}>
          <boxGeometry args={[8.2, 1.1, 1.4]} />
        </mesh>
      </group>
    );
  }

  if (structure.kind === 'aqueduct') {
    return (
      <group position={pos} rotation={[0, rotY, 0]}>
        {[-8, 0, 8].map((ox, i) => (
          <mesh key={i} position={[ox, 3.2, 0]} castShadow material={stoneMaterial}>
            <boxGeometry args={[1.8, 6.4, 2.2]} />
          </mesh>
        ))}
        <mesh position={[0, 6.8, 0]} castShadow material={stoneMaterial}>
          <boxGeometry args={[22, 1.4, 2.5]} />
        </mesh>
      </group>
    );
  }

  if (structure.kind === 'astrolabe_ring') {
    return (
      <mesh ref={ringRef} position={pos} scale={sc} material={bronzeMaterial}>
        <torusGeometry args={[14, 0.42, 12, 64]} />
      </mesh>
    );
  }

  if (structure.kind === 'brazier') {
    const glow = structure.glowColor || '#ff9d2e';
    return (
      <group position={pos}>
        <mesh position={[0, 0.65, 0]} castShadow material={bronzeMaterial}>
          <cylinderGeometry args={[0.52, 0.34, 1.3, 8]} />
        </mesh>
        <mesh ref={flameRef} position={[0, 1.55, 0]}>
          <octahedronGeometry args={[0.36, 0]} />
          <meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={2.8} roughness={0.2} />
        </mesh>
        <mesh position={[0, 1.6, 0]}>
          <sphereGeometry args={[0.72, 10, 10]} />
          <meshBasicMaterial color={glow} transparent opacity={0.18} depthWrite={false} />
        </mesh>
      </group>
    );
  }

  return null;
};

const TrapMesh: React.FC<{
  trap: TrapDef;
  missionClockRef: React.MutableRefObject<number>;
}> = ({ trap, missionClockRef }) => {
  const movingRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const t = missionClockRef.current + trap.phaseOffset;
    const phase = (t % trap.cycleDuration) / trap.cycleDuration; // 0..1

    if (trap.type === 'spikes' && movingRef.current) {
      // Active spikes during 0.55..0.85
      const active = phase >= 0.55 && phase <= 0.85;
      const targetY = active ? 0.65 : -0.45;
      movingRef.current.position.y = THREE.MathUtils.lerp(movingRef.current.position.y, targetY, 0.25);
    }

    if (trap.type === 'pendulum' && movingRef.current) {
      const swing = Math.sin((t / trap.cycleDuration) * Math.PI * 2) * 1.05;
      movingRef.current.rotation.z = swing;
    }

    if (trap.type === 'geyser' && movingRef.current) {
      const active = phase >= 0.55 && phase <= 0.88;
      const targetScaleY = active ? 3.8 : 0.15;
      movingRef.current.scale.y = THREE.MathUtils.lerp(movingRef.current.scale.y, targetScaleY, 0.22);
    }

    if (trap.type === 'shockwave' && ringRef.current) {
      const active = phase >= 0.5 && phase <= 0.9;
      if (active) {
        const p = (phase - 0.5) / 0.4;
        ringRef.current.visible = true;
        ringRef.current.scale.setScalar(0.4 + p * 2.4);
      } else {
        ringRef.current.visible = false;
      }
    }
  });

  const pos: [number, number, number] = [trap.position.x, trap.position.y, trap.position.z];

  if (trap.type === 'spikes') {
    return (
      <group position={pos}>
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <cylinderGeometry args={[trap.radius, trap.radius, 0.08, 12]} />
          <meshStandardMaterial color="#3c2824" roughness={0.6} metalness={0.5} />
        </mesh>
        <group ref={movingRef} position={[0, -0.4, 0]}>
          {[-0.6, 0, 0.6].map((ox) =>
            [-0.6, 0, 0.6].map((oz) => (
              <mesh key={`${ox}_${oz}`} position={[ox, 0.25, oz]}>
                <coneGeometry args={[0.14, 0.85, 6]} />
                <meshStandardMaterial color="#b5bdc4" roughness={0.25} metalness={0.9} />
              </mesh>
            ))
          )}
        </group>
      </group>
    );
  }

  if (trap.type === 'pendulum') {
    return (
      <group position={pos}>
        {/* Support frame */}
        <mesh position={[0, 5.2, 0]} castShadow>
          <boxGeometry args={[5.5, 0.5, 0.6]} />
          <meshStandardMaterial color="#5b5446" roughness={0.85} />
        </mesh>
        <group ref={movingRef} position={[0, 5.0, 0]}>
          <mesh position={[0, -2.2, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 4.4, 8]} />
            <meshStandardMaterial color="#8f6b32" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, -4.2, 0]}>
            <boxGeometry args={[2.1, 0.65, 0.16]} />
            <meshStandardMaterial color="#d9e2e8" metalness={0.92} roughness={0.18} />
          </mesh>
        </group>
      </group>
    );
  }

  if (trap.type === 'geyser') {
    return (
      <group position={pos}>
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[trap.radius * 0.75, trap.radius, 0.18, 14]} />
          <meshStandardMaterial color="#2a2d40" roughness={0.75} />
        </mesh>
        <group ref={movingRef} position={[0, 0.1, 0]} scale={[1, 0.15, 1]}>
          <mesh position={[0, 0.6, 0]}>
            <cylinderGeometry args={[0.65, 1.0, 1.2, 12]} />
            <meshStandardMaterial
              color="#ff5a2b"
              emissive="#ff451a"
              emissiveIntensity={2.6}
              transparent
              opacity={0.82}
            />
          </mesh>
        </group>
      </group>
    );
  }

  // Shockwave trap
  return (
    <group position={pos}>
      <mesh position={[0, 0.15, 0]}>
        <octahedronGeometry args={[0.45, 0]} />
        <meshStandardMaterial color="#a45cff" emissive="#8c3dff" emissiveIntensity={2.2} />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.85, 1.15, 24]} />
        <meshBasicMaterial color="#c97aff" side={THREE.DoubleSide} transparent opacity={0.85} />
      </mesh>
    </group>
  );
};

const InteractableMesh: React.FC<{
  def: InteractableDef;
  missionId: number;
  isCompleted: boolean;
  isDoorOpen: boolean;
  stoneMaterial: THREE.Material;
  bronzeMaterial: THREE.Material;
}> = ({ def, missionId, isCompleted, isDoorOpen, stoneMaterial, bronzeMaterial }) => {
  const floatRef = useRef<THREE.Group>(null);
  const groundY = def.position.y > 0.1 ? def.position.y : groundHeightAt(def.position.x, def.position.z, missionId);

  useFrame(({ clock }) => {
    if (floatRef.current) {
      const t = clock.getElapsedTime();
      floatRef.current.rotation.y = t * 1.3;
      floatRef.current.position.y = Math.sin(t * 2.4) * 0.16;
    }
  });

  if (def.type === 'ancient_door') {
    // Subtle glowing seal emblem above the gate
    return (
      <group position={[def.position.x, groundY + 4.4, def.position.z]}>
        <mesh>
          <octahedronGeometry args={[0.55, 0]} />
          <meshStandardMaterial
            color={isDoorOpen ? '#4ade80' : '#ffbf3f'}
            emissive={isDoorOpen ? '#22c55e' : '#ff9f1c'}
            emissiveIntensity={isDoorOpen ? 2.8 : 1.6}
          />
        </mesh>
      </group>
    );
  }

  if (def.type === 'clue') {
    return (
      <group position={[def.position.x, groundY, def.position.z]}>
        <mesh position={[0, 1.0, 0]} castShadow receiveShadow material={stoneMaterial}>
          <boxGeometry args={[1.15, 2.0, 0.45]} />
        </mesh>
        <mesh position={[0, 1.25, 0.24]}>
          <planeGeometry args={[0.78, 0.95]} />
          <meshStandardMaterial
            color="#d4af37"
            emissive="#f59e0b"
            emissiveIntensity={isCompleted ? 0.35 : 1.25}
          />
        </mesh>
      </group>
    );
  }

  if (def.type === 'rune_pillar' || def.type === 'glyph_dial' || def.type === 'echo_crystal' || def.type === 'mirror_prism') {
    const activeColor =
      def.type === 'echo_crystal' ? '#3ef2ff' : def.type === 'mirror_prism' ? '#f9e27d' : '#ffbe3b';
    return (
      <group position={[def.position.x, groundY, def.position.z]}>
        <mesh position={[0, 0.95, 0]} castShadow receiveShadow material={stoneMaterial}>
          <cylinderGeometry args={[0.68, 0.85, 1.9, 8]} />
        </mesh>
        <group ref={floatRef} position={[0, 2.35, 0]}>
          {def.type === 'glyph_dial' ? (
            <mesh rotation={[0, isCompleted ? Math.PI / 2 : 0, 0]} material={bronzeMaterial}>
              <torusGeometry args={[0.52, 0.14, 8, 16]} />
            </mesh>
          ) : (
            <mesh>
              <octahedronGeometry args={[0.48, 0]} />
              <meshStandardMaterial
                color={isCompleted ? activeColor : '#5e6661'}
                emissive={isCompleted ? activeColor : '#242926'}
                emissiveIntensity={isCompleted ? 2.6 : 0.4}
                roughness={0.2}
                metalness={0.35}
              />
            </mesh>
          )}
        </group>
        {isCompleted && (
          <mesh position={[0, 2.4, 0]}>
            <sphereGeometry args={[0.85, 10, 10]} />
            <meshBasicMaterial color={activeColor} transparent opacity={0.22} depthWrite={false} />
          </mesh>
        )}
      </group>
    );
  }

  if (def.type === 'healing_shrine') {
    return (
      <group position={[def.position.x, groundY, def.position.z]}>
        <mesh position={[0, 0.45, 0]} castShadow material={stoneMaterial}>
          <cylinderGeometry args={[1.1, 1.3, 0.9, 12]} />
        </mesh>
        <mesh position={[0, 0.92, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.92, 16]} />
          <meshStandardMaterial
            color="#34d399"
            emissive="#10b981"
            emissiveIntensity={isCompleted ? 0.3 : 2.0}
          />
        </mesh>
        {!isCompleted && (
          <Sparkles position={[0, 1.3, 0]} count={18} scale={[1.8, 1.4, 1.8]} size={3} color="#6ee7b7" />
        )}
      </group>
    );
  }

  if (def.type === 'treasure_chest') {
    return (
      <group position={[def.position.x, groundY, def.position.z]}>
        <mesh position={[0, 0.4, 0]} castShadow material={bronzeMaterial}>
          <boxGeometry args={[1.35, 0.72, 0.92]} />
        </mesh>
        <mesh
          position={[0, isCompleted ? 0.92 : 0.82, isCompleted ? -0.35 : 0]}
          rotation={[isCompleted ? -0.95 : 0, 0, 0]}
          castShadow
          material={bronzeMaterial}
        >
          <boxGeometry args={[1.4, 0.28, 0.96]} />
        </mesh>
        {!isCompleted && (
          <Sparkles position={[0, 1.1, 0]} count={16} scale={[1.5, 1.2, 1.5]} size={3} color="#fde047" />
        )}
      </group>
    );
  }

  // Keys, Artifacts, Boss Altar
  if (isCompleted && def.type !== 'boss_altar') return null;

  const relicColor =
    def.type === 'key' ? '#ffd700' : def.type === 'boss_altar' ? '#ffdf6b' : '#45e5b8';

  return (
    <group position={[def.position.x, groundY, def.position.z]}>
      <mesh position={[0, 0.45, 0]} castShadow material={stoneMaterial}>
        <cylinderGeometry args={[0.75, 0.95, 0.9, 8]} />
      </mesh>
      {!isCompleted && (
        <group ref={floatRef} position={[0, 1.55, 0]}>
          <mesh>
            {def.type === 'key' ? (
              <torusKnotGeometry args={[0.26, 0.08, 32, 8]} />
            ) : (
              <dodecahedronGeometry args={[0.4, 0]} />
            )}
            <meshStandardMaterial
              color={relicColor}
              emissive={relicColor}
              emissiveIntensity={1.6}
              metalness={0.75}
              roughness={0.2}
            />
          </mesh>
          <Sparkles count={16} scale={[1.6, 1.6, 1.6]} size={3.2} color={relicColor} />
          <mesh>
            <sphereGeometry args={[0.78, 10, 10]} />
            <meshBasicMaterial color={relicColor} transparent opacity={0.2} depthWrite={false} />
          </mesh>
        </group>
      )}
    </group>
  );
};
