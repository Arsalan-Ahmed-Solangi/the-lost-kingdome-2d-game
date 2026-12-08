import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { LiveEnemyState } from '../../types/game';

interface EnemyActorProps {
  enemyState: LiveEnemyState;
}

export const EnemyActor: React.FC<EnemyActorProps> = ({ enemyState }) => {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const weaponRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const hpFillRef = useRef<THREE.Mesh>(null);

  const isBoss = enemyState.isBoss;
  const scale =
    enemyState.archetype === 'ancient_king_boss'
      ? 1.75
      : enemyState.archetype === 'cavern_leviathan'
      ? 1.45
      : enemyState.archetype === 'temple_guardian' || enemyState.archetype === 'astral_sentinel'
      ? 1.15
      : 1.0;

  const mats = useMemo(() => {
    const primaryColors: Record<string, string> = {
      jungle_stalker: '#252c2b',
      temple_guardian: '#615d52',
      crystal_crawler: '#20263c',
      astral_sentinel: '#333b4f',
      cavern_leviathan: '#1d2d3d',
      ancient_king_boss: '#29221d',
    };
    const accentColors: Record<string, string> = {
      jungle_stalker: '#d4af37',
      temple_guardian: '#c88d32',
      crystal_crawler: '#3ef2ff',
      astral_sentinel: '#f2c94c',
      cavern_leviathan: '#68f7ff',
      ancient_king_boss: '#ffaa2b',
    };
    const pColor = primaryColors[enemyState.archetype] || '#444444';
    const aColor = accentColors[enemyState.archetype] || '#ffcc44';

    return {
      body: new THREE.MeshStandardMaterial({ color: pColor, roughness: 0.68, metalness: 0.25 }),
      armor: new THREE.MeshStandardMaterial({ color: '#9c7834', roughness: 0.28, metalness: 0.85 }),
      glow: new THREE.MeshStandardMaterial({
        color: aColor,
        emissive: aColor,
        emissiveIntensity: 2.0,
        roughness: 0.2,
      }),
      hpBg: new THREE.MeshBasicMaterial({ color: '#1a1a1a' }),
      hpFill: new THREE.MeshBasicMaterial({ color: '#e63946' }),
    };
  }, [enemyState.archetype]);

  useFrame(({ camera, clock }) => {
    const root = rootRef.current;
    if (!root) return;

    if (enemyState.state === 'dead') {
      root.visible = false;
      return;
    }
    root.visible = true;
    root.position.set(enemyState.x, enemyState.y, enemyState.z);

    // Smooth yaw interpolation
    if (bodyRef.current) {
      let diff = enemyState.yaw - bodyRef.current.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      bodyRef.current.rotation.y += diff * 0.18;

      const t = clock.getElapsedTime();
      if (enemyState.state === 'windup') {
        bodyRef.current.position.y = Math.sin(t * 24) * 0.05;
        mats.glow.emissiveIntensity = 3.6;
      } else {
        bodyRef.current.position.y = Math.sin(t * 3.5) * 0.04;
        mats.glow.emissiveIntensity = 1.8;
      }

      if (enemyState.hurtFlash > 0) {
        mats.body.emissive.set('#ffffff');
        mats.body.emissiveIntensity = enemyState.hurtFlash * 1.2;
      } else {
        mats.body.emissive.set('#000000');
        mats.body.emissiveIntensity = 0;
      }
    }

    if (weaponRef.current) {
      if (enemyState.state === 'windup') {
        weaponRef.current.rotation.x = -0.9;
      } else if (enemyState.state === 'attack') {
        weaponRef.current.rotation.x = 1.1;
      } else {
        weaponRef.current.rotation.x = Math.sin(clock.getElapsedTime() * 3) * 0.1;
      }
    }

    if (ringRef.current) {
      ringRef.current.rotation.z += 0.02;
    }

    if (hpFillRef.current && hpFillRef.current.parent) {
      const barGroup = hpFillRef.current.parent;
      barGroup.lookAt(camera.position);
      const ratio = Math.max(0.01, enemyState.hp / enemyState.maxHp);
      hpFillRef.current.scale.x = ratio;
      hpFillRef.current.position.x = -(1 - ratio) * 0.55;
    }
  });

  return (
    <group ref={rootRef} scale={scale}>
      {/* Grounded shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.68, 16]} />
        <meshBasicMaterial color="#050705" transparent opacity={0.45} depthWrite={false} />
      </mesh>

      {/* Enemy HP Bar above head (for non-bosses or all enemies) */}
      {!isBoss && (
        <group position={[0, 2.35, 0]}>
          <mesh material={mats.hpBg}>
            <planeGeometry args={[1.18, 0.14]} />
          </mesh>
          <mesh ref={hpFillRef} position={[0, 0, 0.01]} material={mats.hpFill}>
            <planeGeometry args={[1.1, 0.09]} />
          </mesh>
        </group>
      )}

      <group ref={bodyRef}>
        {enemyState.archetype === 'jungle_stalker' && (
          <>
            {/* Quadruped Jungle Predator */}
            <mesh position={[0, 0.65, 0]} castShadow material={mats.body}>
              <boxGeometry args={[0.56, 0.48, 1.15]} />
            </mesh>
            <mesh position={[0, 0.85, 0.65]} castShadow material={mats.body}>
              <boxGeometry args={[0.42, 0.36, 0.42]} />
            </mesh>
            {/* Glowing eyes */}
            <mesh position={[-0.12, 0.9, 0.86]} material={mats.glow}>
              <sphereGeometry args={[0.045, 8, 8]} />
            </mesh>
            <mesh position={[0.12, 0.9, 0.86]} material={mats.glow}>
              <sphereGeometry args={[0.045, 8, 8]} />
            </mesh>
            {/* Bronze collar & spine spikes */}
            <mesh position={[0, 0.92, 0.1]} material={mats.armor}>
              <boxGeometry args={[0.2, 0.16, 0.8]} />
            </mesh>
            {/* 4 legs */}
            {[
              [-0.22, 0.32, 0.42],
              [0.22, 0.32, 0.42],
              [-0.22, 0.32, -0.42],
              [0.22, 0.32, -0.42],
            ].map((p, idx) => (
              <mesh key={idx} position={p as [number, number, number]} castShadow material={mats.body}>
                <boxGeometry args={[0.16, 0.62, 0.18]} />
              </mesh>
            ))}
          </>
        )}

        {(enemyState.archetype === 'crystal_crawler' || enemyState.archetype === 'cavern_leviathan') && (
          <>
            {/* Subterranean Crystal Creature */}
            <mesh position={[0, 0.72, 0]} castShadow material={mats.body}>
              <dodecahedronGeometry args={[0.58, 0]} />
            </mesh>
            {/* Dorsal glowing crystal spines */}
            <mesh position={[0, 1.32, -0.1]} rotation={[-0.2, 0, 0]} material={mats.glow}>
              <coneGeometry args={[0.18, 0.65, 5]} />
            </mesh>
            <mesh position={[-0.28, 1.15, 0.1]} rotation={[0.1, 0, 0.4]} material={mats.glow}>
              <coneGeometry args={[0.12, 0.5, 5]} />
            </mesh>
            <mesh position={[0.28, 1.15, 0.1]} rotation={[0.1, 0, -0.4]} material={mats.glow}>
              <coneGeometry args={[0.12, 0.5, 5]} />
            </mesh>
            {/* Glowing visor */}
            <mesh position={[0, 0.78, 0.52]} material={mats.glow}>
              <boxGeometry args={[0.38, 0.1, 0.12]} />
            </mesh>
            {/* Articulated claws */}
            <group ref={weaponRef} position={[0.56, 0.7, 0.2]}>
              <mesh castShadow material={mats.armor}>
                <boxGeometry args={[0.22, 0.22, 0.68]} />
              </mesh>
            </group>
            {/* Spider-like stone legs */}
            {[-0.52, 0.52].map((lx, i) =>
              [-0.35, 0.35].map((lz, j) => (
                <mesh
                  key={`${i}_${j}`}
                  position={[lx, 0.38, lz]}
                  rotation={[0, 0, lx > 0 ? -0.35 : 0.35]}
                  castShadow
                  material={mats.body}
                >
                  <boxGeometry args={[0.16, 0.78, 0.16]} />
                </mesh>
              ))
            )}
          </>
        )}

        {(enemyState.archetype === 'temple_guardian' ||
          enemyState.archetype === 'astral_sentinel' ||
          enemyState.archetype === 'ancient_king_boss') && (
          <>
            {/* Humanoid Armored Construct / Boss */}
            <mesh position={[0, 1.15, 0]} castShadow material={mats.body}>
              <boxGeometry args={[0.72, 0.85, 0.44]} />
            </mesh>
            {/* Bronze Shoulder Pauldrons */}
            <mesh position={[-0.48, 1.48, 0]} castShadow material={mats.armor}>
              <boxGeometry args={[0.28, 0.28, 0.44]} />
            </mesh>
            <mesh position={[0.48, 1.48, 0]} castShadow material={mats.armor}>
              <boxGeometry args={[0.28, 0.28, 0.44]} />
            </mesh>
            {/* Glowing Core */}
            <mesh position={[0, 1.18, 0.23]} material={mats.glow}>
              <octahedronGeometry args={[0.16, 0]} />
            </mesh>
            {/* Helmeted Head + Crown */}
            <mesh position={[0, 1.78, 0]} castShadow material={mats.armor}>
              <boxGeometry args={[0.38, 0.4, 0.38]} />
            </mesh>
            <mesh position={[0, 1.8, 0.2]} material={mats.glow}>
              <boxGeometry args={[0.26, 0.08, 0.04]} />
            </mesh>
            {enemyState.archetype === 'ancient_king_boss' && (
              <>
                <mesh position={[0, 2.08, 0]} material={mats.glow}>
                  <coneGeometry args={[0.24, 0.35, 6]} />
                </mesh>
                <mesh ref={ringRef} position={[0, 1.25, -0.35]} material={mats.armor}>
                  <torusGeometry args={[0.92, 0.06, 8, 24]} />
                </mesh>
              </>
            )}
            {/* Legs */}
            <mesh position={[-0.2, 0.42, 0]} castShadow material={mats.body}>
              <boxGeometry args={[0.24, 0.82, 0.26]} />
            </mesh>
            <mesh position={[0.2, 0.42, 0]} castShadow material={mats.body}>
              <boxGeometry args={[0.24, 0.82, 0.26]} />
            </mesh>
            {/* Left Arm Shield */}
            <mesh position={[-0.5, 1.05, 0.15]} castShadow material={mats.armor}>
              <boxGeometry args={[0.14, 0.72, 0.46]} />
            </mesh>
            {/* Right Arm + Halberd / Greatsword */}
            <group ref={weaponRef} position={[0.5, 1.3, 0.05]}>
              <mesh position={[0, -0.25, 0]} castShadow material={mats.body}>
                <boxGeometry args={[0.2, 0.5, 0.2]} />
              </mesh>
              <mesh position={[0, -0.2, 0.45]} rotation={[Math.PI / 2.3, 0, 0]} castShadow material={mats.armor}>
                <cylinderGeometry args={[0.04, 0.04, 1.45, 8]} />
              </mesh>
              <mesh position={[0, 0.1, 0.95]} rotation={[Math.PI / 2.3, 0, 0]} material={mats.glow}>
                <boxGeometry args={[0.14, 0.46, 0.06]} />
              </mesh>
            </group>
          </>
        )}
      </group>
    </group>
  );
};
