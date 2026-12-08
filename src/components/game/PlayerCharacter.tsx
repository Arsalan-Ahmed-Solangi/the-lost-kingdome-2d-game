import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

export interface PlayerAnimState {
  speed: number;
  isSprinting: boolean;
  isGrounded: boolean;
  isClimbing: boolean;
  climbProgress: number;
  attackTimer: number;
  hurtFlash: number;
  facingYaw: number;
}

interface PlayerCharacterProps {
  groupRef: React.RefObject<THREE.Group | null>;
  animStateRef: React.MutableRefObject<PlayerAnimState>;
}

export const PlayerCharacter: React.FC<PlayerCharacterProps> = ({ groupRef, animStateRef }) => {
  const bodyRigRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const scarfTailRef = useRef<THREE.Mesh>(null);
  const headRef = useRef<THREE.Group>(null);

  // Two-segment articulated leg & arm refs for realistic knee/elbow bending
  const leftHipRef = useRef<THREE.Group>(null);
  const leftKneeRef = useRef<THREE.Group>(null);
  const rightHipRef = useRef<THREE.Group>(null);
  const rightKneeRef = useRef<THREE.Group>(null);

  const leftShoulderRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const rightShoulderRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);

  const slashArcRef = useRef<THREE.Mesh>(null);
  const torchLightRef = useRef<THREE.PointLight>(null);

  // Tapered machete blade geometry
  const macheteBladeGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.024, 0);
    shape.lineTo(0.026, 0);
    shape.lineTo(0.036, 0.44);
    shape.lineTo(0.008, 0.6);
    shape.lineTo(-0.022, 0.5);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    geo.center();
    return geo;
  }, []);

  const materials = useMemo(() => {
    return {
      skin: new THREE.MeshStandardMaterial({ color: '#cfa07a', roughness: 0.58, metalness: 0.02 }),
      hair: new THREE.MeshStandardMaterial({ color: '#241a14', roughness: 0.85, metalness: 0.04 }),
      eyes: new THREE.MeshStandardMaterial({ color: '#1b1e23', roughness: 0.2, metalness: 0.1 }),
      shirt: new THREE.MeshStandardMaterial({ color: '#dcd2b8', roughness: 0.88, metalness: 0.02 }),
      jacket: new THREE.MeshStandardMaterial({ color: '#2c4c36', roughness: 0.84, metalness: 0.05 }),
      scarf: new THREE.MeshStandardMaterial({ color: '#8f3426', roughness: 0.86, metalness: 0.03 }),
      trousers: new THREE.MeshStandardMaterial({ color: '#524433', roughness: 0.88, metalness: 0.04 }),
      leather: new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.44, metalness: 0.1 }),
      leatherDark: new THREE.MeshStandardMaterial({ color: '#24160e', roughness: 0.52, metalness: 0.12 }),
      bronze: new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.24, metalness: 0.9 }),
      blade: new THREE.MeshStandardMaterial({ color: '#d6e2ea', roughness: 0.16, metalness: 0.94 }),
      hat: new THREE.MeshStandardMaterial({ color: '#5b3c22', roughness: 0.76, metalness: 0.04 }),
      lanternGlow: new THREE.MeshStandardMaterial({
        color: '#ffe8a8',
        emissive: '#ff9924',
        emissiveIntensity: 2.4,
        roughness: 0.18,
      }),
      slash: new THREE.MeshBasicMaterial({
        color: '#ffd97d',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    };
  }, []);

  const walkPhase = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const anim = animStateRef.current;
    const root = groupRef.current;
    if (!root || !bodyRigRef.current || !torsoRef.current) return;

    // Smooth orientation toward movement yaw
    const currentYaw = root.rotation.y;
    let diff = anim.facingYaw - currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    root.rotation.y += diff * Math.min(1, dt * 14);

    // Locomotion phase
    const strideFreq = anim.isSprinting ? 12.5 : 8.2;
    if (anim.isClimbing) {
      walkPhase.current += dt * 9.5;
    } else if (anim.speed > 0.25 && anim.isGrounded) {
      walkPhase.current += dt * strideFreq * Math.min(1.4, anim.speed / 5.5);
    } else {
      walkPhase.current += dt * 2.0;
    }

    const s = Math.sin(walkPhase.current);
    const c = Math.cos(walkPhase.current);
    const moveBlend = anim.isClimbing ? 0 : Math.min(1, anim.speed / 3.5);

    // Hip vertical bounce, lean, and subtle shoulder/pelvis counter-twist
    if (anim.isClimbing) {
      bodyRigRef.current.position.y = Math.sin(walkPhase.current * 2) * 0.04;
      bodyRigRef.current.rotation.x = 0.08;
      torsoRef.current.rotation.y = Math.sin(walkPhase.current) * 0.1;
    } else if (!anim.isGrounded) {
      bodyRigRef.current.position.y = THREE.MathUtils.damp(bodyRigRef.current.position.y, 0.05, 10, dt);
      bodyRigRef.current.rotation.x = THREE.MathUtils.damp(bodyRigRef.current.rotation.x, 0.12, 8, dt);
      torsoRef.current.rotation.y = THREE.MathUtils.damp(torsoRef.current.rotation.y, 0, 10, dt);
    } else {
      const targetBob = Math.abs(s) * 0.055 * moveBlend + Math.sin(walkPhase.current) * 0.012 * (1 - moveBlend);
      bodyRigRef.current.position.y = THREE.MathUtils.damp(bodyRigRef.current.position.y, targetBob, 14, dt);
      const targetLean = anim.isSprinting ? 0.22 : 0.08 * moveBlend;
      bodyRigRef.current.rotation.x = THREE.MathUtils.damp(bodyRigRef.current.rotation.x, targetLean, 10, dt);
      torsoRef.current.rotation.y = THREE.MathUtils.damp(torsoRef.current.rotation.y, -s * 0.12 * moveBlend, 12, dt);
    }

    // Scarf flutter
    if (scarfTailRef.current) {
      scarfTailRef.current.rotation.x = 0.25 + moveBlend * 0.45 + Math.sin(walkPhase.current * 2) * 0.12;
    }

    // Articulated Legs (Hip + Knee bend)
    if (leftHipRef.current && rightHipRef.current && leftKneeRef.current && rightKneeRef.current) {
      if (anim.isClimbing) {
        leftHipRef.current.rotation.x = -0.85 + s * 0.5;
        rightHipRef.current.rotation.x = -0.85 - s * 0.5;
        leftKneeRef.current.rotation.x = 1.15 - s * 0.35;
        rightKneeRef.current.rotation.x = 1.15 + s * 0.35;
      } else if (!anim.isGrounded) {
        leftHipRef.current.rotation.x = -0.45;
        leftKneeRef.current.rotation.x = 0.85;
        rightHipRef.current.rotation.x = 0.25;
        rightKneeRef.current.rotation.x = 0.35;
      } else {
        const amp = anim.isSprinting ? 0.82 : 0.52;
        leftHipRef.current.rotation.x = s * amp * moveBlend;
        rightHipRef.current.rotation.x = -s * amp * moveBlend;
        // Knee bends naturally during swing-through
        leftKneeRef.current.rotation.x = Math.max(0.05, -c * 0.78 * moveBlend);
        rightKneeRef.current.rotation.x = Math.max(0.05, c * 0.78 * moveBlend);
      }
    }

    // Left Arm (Shoulder + Elbow holding Torch)
    if (leftShoulderRef.current && leftElbowRef.current) {
      if (anim.isClimbing) {
        leftShoulderRef.current.rotation.x = -2.2 + c * 0.55;
        leftShoulderRef.current.rotation.z = 0.15;
        leftElbowRef.current.rotation.x = -0.55;
      } else if (!anim.isGrounded) {
        leftShoulderRef.current.rotation.x = -0.55;
        leftShoulderRef.current.rotation.z = 0.35;
        leftElbowRef.current.rotation.x = -0.65;
      } else {
        leftShoulderRef.current.rotation.x = -0.22 - s * 0.36 * moveBlend;
        leftShoulderRef.current.rotation.z = 0.14;
        leftElbowRef.current.rotation.x = -0.75 + s * 0.12 * moveBlend;
      }
    }

    // Right Arm (Shoulder + Elbow wielding Machete)
    if (rightShoulderRef.current && rightElbowRef.current) {
      if (anim.attackTimer > 0) {
        const t = 1 - anim.attackTimer / 0.32;
        rightShoulderRef.current.rotation.x = -1.65 + Math.sin(t * Math.PI) * 2.15;
        rightShoulderRef.current.rotation.y = -0.85 + t * 1.85;
        rightShoulderRef.current.rotation.z = -0.45;
        rightElbowRef.current.rotation.x = -0.35;
      } else if (anim.isClimbing) {
        rightShoulderRef.current.rotation.x = -2.2 - c * 0.55;
        rightShoulderRef.current.rotation.y = 0;
        rightShoulderRef.current.rotation.z = -0.15;
        rightElbowRef.current.rotation.x = -0.55;
      } else if (!anim.isGrounded) {
        rightShoulderRef.current.rotation.x = -0.45;
        rightShoulderRef.current.rotation.y = 0;
        rightShoulderRef.current.rotation.z = -0.35;
        rightElbowRef.current.rotation.x = -0.6;
      } else {
        rightShoulderRef.current.rotation.x = s * 0.45 * moveBlend;
        rightShoulderRef.current.rotation.y = 0;
        rightShoulderRef.current.rotation.z = -0.14;
        rightElbowRef.current.rotation.x = -0.42 - Math.abs(s) * 0.2 * moveBlend;
      }
    }

    // Head stabilization
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(walkPhase.current * 0.5) * 0.05 * (1 - moveBlend);
      headRef.current.rotation.x = anim.isClimbing ? -0.35 : 0;
    }

    // Slash trail arc
    if (slashArcRef.current) {
      if (anim.attackTimer > 0) {
        const t = anim.attackTimer / 0.32;
        slashArcRef.current.visible = true;
        materials.slash.opacity = Math.sin(t * Math.PI) * 0.72;
        slashArcRef.current.rotation.y = (1 - t) * 1.4 - 0.7;
      } else {
        slashArcRef.current.visible = false;
        materials.slash.opacity = 0;
      }
    }

    // Torch flicker & hurt flash
    if (torchLightRef.current) {
      torchLightRef.current.intensity = 1.7 + Math.sin(walkPhase.current * 3.9) * 0.25;
    }
    if (anim.hurtFlash > 0) {
      materials.jacket.emissive.set('#9e1b1b');
      materials.jacket.emissiveIntensity = anim.hurtFlash * 1.4;
    } else {
      materials.jacket.emissive.set('#000000');
      materials.jacket.emissiveIntensity = 0;
    }
  });

  return (
    <group ref={groupRef} name="PlayerRoot">
      {/* Grounded contact shadow disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.52, 24]} />
        <meshBasicMaterial color="#050806" transparent opacity={0.44} depthWrite={false} />
      </mesh>

      {/* Main articulated explorer rig (bottom-center pivot at y=0) */}
      <group ref={bodyRigRef}>
        {/* Pelvis / Hip block */}
        <mesh position={[0, 0.87, 0]} castShadow material={materials.trousers}>
          <cylinderGeometry args={[0.21, 0.23, 0.18, 12]} />
        </mesh>

        {/* Upper Torso Group */}
        <group ref={torsoRef} position={[0, 0.94, 0]}>
          {/* Tapered Athletic Chest + Explorer Jacket */}
          <mesh position={[0, 0.24, 0]} scale={[1.15, 1, 0.74]} castShadow material={materials.jacket}>
            <cylinderGeometry args={[0.24, 0.19, 0.5, 14]} />
          </mesh>
          {/* Inner Linen Shirt V-Front */}
          <mesh position={[0, 0.26, 0.13]} scale={[0.9, 1, 0.5]} material={materials.shirt}>
            <cylinderGeometry args={[0.11, 0.06, 0.42, 10]} />
          </mesh>
          {/* Jacket Collar & Lapels */}
          <mesh position={[-0.08, 0.34, 0.15]} rotation={[0.1, 0, -0.25]} material={materials.jacket}>
            <boxGeometry args={[0.07, 0.28, 0.04]} />
          </mesh>
          <mesh position={[0.08, 0.34, 0.15]} rotation={[0.1, 0, 0.25]} material={materials.jacket}>
            <boxGeometry args={[0.07, 0.28, 0.04]} />
          </mesh>

          {/* Explorer Scarf around Neck + Flowing Tail */}
          <mesh position={[0, 0.51, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.scarf}>
            <torusGeometry args={[0.125, 0.045, 8, 16]} />
          </mesh>
          <mesh ref={scarfTailRef} position={[-0.08, 0.4, -0.15]} rotation={[0.25, 0, 0.12]} material={materials.scarf}>
            <boxGeometry args={[0.1, 0.28, 0.035]} />
          </mesh>

          {/* Shoulder Deltoid Caps */}
          <mesh position={[-0.27, 0.42, 0]} castShadow material={materials.jacket}>
            <sphereGeometry args={[0.105, 10, 10]} />
          </mesh>
          <mesh position={[0.27, 0.42, 0]} castShadow material={materials.jacket}>
            <sphereGeometry args={[0.105, 10, 10]} />
          </mesh>

          {/* Leather Utility Belt, Brass Buckle & Hip Pouch */}
          <mesh position={[0, -0.02, 0]} scale={[1.15, 1, 0.78]} castShadow material={materials.leather}>
            <cylinderGeometry args={[0.21, 0.215, 0.085, 14]} />
          </mesh>
          <mesh position={[0, -0.02, 0.165]} material={materials.bronze}>
            <boxGeometry args={[0.11, 0.08, 0.035]} />
          </mesh>
          <mesh position={[-0.22, -0.05, 0.05]} castShadow material={materials.leatherDark}>
            <boxGeometry args={[0.09, 0.14, 0.13]} />
          </mesh>

          {/* Diagonal Leather Bandolier */}
          <mesh position={[0, 0.24, 0]} rotation={[0, 0, 0.56]} scale={[1, 1, 0.78]} material={materials.leather}>
            <torusGeometry args={[0.245, 0.028, 6, 18]} />
          </mesh>

          {/* Detailed Expedition Backpack + Bedroll + Canteen */}
          <group position={[0, 0.26, -0.22]}>
            <mesh castShadow material={materials.leather}>
              <boxGeometry args={[0.34, 0.42, 0.17]} />
            </mesh>
            {/* Top Flap */}
            <mesh position={[0, 0.14, -0.02]} material={materials.leatherDark}>
              <boxGeometry args={[0.36, 0.16, 0.19]} />
            </mesh>
            {/* Brass Buckles */}
            <mesh position={[-0.09, 0.08, -0.11]} material={materials.bronze}>
              <boxGeometry args={[0.04, 0.06, 0.02]} />
            </mesh>
            <mesh position={[0.09, 0.08, -0.11]} material={materials.bronze}>
              <boxGeometry args={[0.04, 0.06, 0.02]} />
            </mesh>
            {/* Rolled Bedroll */}
            <mesh position={[0, 0.26, 0]} rotation={[0, 0, Math.PI / 2]} castShadow material={materials.trousers}>
              <cylinderGeometry args={[0.075, 0.075, 0.4, 12]} />
            </mesh>
            {/* Brass Canteen */}
            <mesh position={[0.17, -0.09, -0.06]} material={materials.bronze}>
              <cylinderGeometry args={[0.05, 0.055, 0.13, 10]} />
            </mesh>
          </group>

          {/* Neck + Sculpted Head & Explorer Hat */}
          <group ref={headRef} position={[0, 0.53, 0]}>
            <mesh position={[0, 0.04, 0]} material={materials.skin}>
              <cylinderGeometry args={[0.072, 0.085, 0.14, 10]} />
            </mesh>
            {/* Cranium */}
            <mesh position={[0, 0.16, 0]} scale={[0.92, 1.05, 1.0]} castShadow material={materials.skin}>
              <sphereGeometry args={[0.155, 16, 14]} />
            </mesh>
            {/* Jaw / Chin Contour */}
            <mesh position={[0, 0.09, 0.04]} scale={[0.82, 0.72, 0.85]} material={materials.skin}>
              <sphereGeometry args={[0.12, 12, 10]} />
            </mesh>
            {/* Nose Bridge */}
            <mesh position={[0, 0.15, 0.15]} rotation={[-0.2, 0, 0]} material={materials.skin}>
              <boxGeometry args={[0.035, 0.06, 0.045]} />
            </mesh>
            {/* Eyes & Brows */}
            <mesh position={[-0.052, 0.175, 0.135]} material={materials.eyes}>
              <sphereGeometry args={[0.017, 8, 8]} />
            </mesh>
            <mesh position={[0.052, 0.175, 0.135]} material={materials.eyes}>
              <sphereGeometry args={[0.017, 8, 8]} />
            </mesh>
            <mesh position={[-0.052, 0.2, 0.138]} rotation={[0, 0, 0.08]} material={materials.hair}>
              <boxGeometry args={[0.045, 0.014, 0.02]} />
            </mesh>
            <mesh position={[0.052, 0.2, 0.138]} rotation={[0, 0, -0.08]} material={materials.hair}>
              <boxGeometry args={[0.045, 0.014, 0.02]} />
            </mesh>
            {/* Hair at back & temples */}
            <mesh position={[0, 0.17, -0.04]} scale={[0.96, 0.95, 0.95]} material={materials.hair}>
              <sphereGeometry args={[0.152, 12, 10]} />
            </mesh>

            {/* Contoured Adventurer Fedora Hat */}
            <group position={[0, 0.25, 0]} rotation={[-0.06, 0, 0]}>
              {/* Slightly curved wide brim */}
              <mesh scale={[1.05, 1, 1.12]} castShadow material={materials.hat}>
                <cylinderGeometry args={[0.31, 0.33, 0.026, 22]} />
              </mesh>
              {/* Tapered pinched crown */}
              <mesh position={[0, 0.085, 0]} scale={[0.92, 1, 1.05]} castShadow material={materials.hat}>
                <cylinderGeometry args={[0.14, 0.18, 0.15, 18]} />
              </mesh>
              {/* Leather & brass hatband */}
              <mesh position={[0, 0.028, 0]} scale={[0.93, 1, 1.06]} material={materials.leatherDark}>
                <cylinderGeometry args={[0.182, 0.184, 0.032, 18]} />
              </mesh>
            </group>
          </group>

          {/* Left Arm (Shoulder -> Elbow -> Torch) */}
          <group ref={leftShoulderRef} position={[-0.29, 0.41, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow material={materials.jacket}>
              <capsuleGeometry args={[0.072, 0.18, 6, 10]} />
            </mesh>
            <group ref={leftElbowRef} position={[0, -0.27, 0]}>
              <mesh position={[0, -0.12, 0]} castShadow material={materials.skin}>
                <capsuleGeometry args={[0.056, 0.16, 6, 10]} />
              </mesh>
              {/* Leather Glove */}
              <mesh position={[0, -0.24, 0]} castShadow material={materials.leather}>
                <sphereGeometry args={[0.062, 10, 10]} />
              </mesh>
              {/* Explorer Torch */}
              <group position={[0, -0.25, 0.16]} rotation={[Math.PI / 2.6, 0, 0]}>
                <mesh material={materials.leather}>
                  <cylinderGeometry args={[0.026, 0.022, 0.4, 8]} />
                </mesh>
                <mesh position={[0, 0.18, 0]} material={materials.bronze}>
                  <cylinderGeometry args={[0.048, 0.032, 0.07, 8]} />
                </mesh>
                <mesh position={[0, 0.25, 0]} material={materials.lanternGlow}>
                  <octahedronGeometry args={[0.07, 0]} />
                </mesh>
                <pointLight ref={torchLightRef} position={[0, 0.28, 0]} color="#ffb347" intensity={1.7} distance={9} decay={2} />
              </group>
            </group>
          </group>

          {/* Right Arm (Shoulder -> Elbow -> Forged Machete) */}
          <group ref={rightShoulderRef} position={[0.29, 0.41, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow material={materials.jacket}>
              <capsuleGeometry args={[0.072, 0.18, 6, 10]} />
            </mesh>
            <group ref={rightElbowRef} position={[0, -0.27, 0]}>
              <mesh position={[0, -0.12, 0]} castShadow material={materials.skin}>
                <capsuleGeometry args={[0.056, 0.16, 6, 10]} />
              </mesh>
              {/* Leather Glove */}
              <mesh position={[0, -0.24, 0]} castShadow material={materials.leather}>
                <sphereGeometry args={[0.062, 10, 10]} />
              </mesh>
              {/* Forged Bronze-Hilted Machete */}
              <group position={[0, -0.24, 0.24]} rotation={[Math.PI / 2.15, 0, 0]}>
                <mesh position={[0, -0.1, 0]} material={materials.leatherDark}>
                  <cylinderGeometry args={[0.026, 0.028, 0.16, 8]} />
                </mesh>
                <mesh position={[0, -0.01, 0]} material={materials.bronze}>
                  <boxGeometry args={[0.15, 0.028, 0.045]} />
                </mesh>
                <mesh position={[0, 0.29, 0]} geometry={macheteBladeGeo} material={materials.blade} castShadow />
              </group>
            </group>
          </group>
        </group>

        {/* Left Leg (Hip -> Knee -> Boot) */}
        <group ref={leftHipRef} position={[-0.125, 0.82, 0]}>
          <mesh position={[0, -0.19, 0]} castShadow material={materials.trousers}>
            <capsuleGeometry args={[0.092, 0.26, 6, 12]} />
          </mesh>
          <group ref={leftKneeRef} position={[0, -0.39, 0]}>
            <mesh position={[0, -0.16, 0]} castShadow material={materials.trousers}>
              <capsuleGeometry args={[0.078, 0.2, 6, 12]} />
            </mesh>
            {/* Laced Explorer Leather Boot */}
            <mesh position={[0, -0.31, 0]} castShadow material={materials.leather}>
              <cylinderGeometry args={[0.085, 0.082, 0.18, 12]} />
            </mesh>
            <mesh position={[0, -0.39, 0.045]} castShadow material={materials.leatherDark}>
              <boxGeometry args={[0.16, 0.08, 0.27]} />
            </mesh>
          </group>
        </group>

        {/* Right Leg (Hip -> Knee -> Boot) */}
        <group ref={rightHipRef} position={[0.125, 0.82, 0]}>
          <mesh position={[0, -0.19, 0]} castShadow material={materials.trousers}>
            <capsuleGeometry args={[0.092, 0.26, 6, 12]} />
          </mesh>
          <group ref={rightKneeRef} position={[0, -0.39, 0]}>
            <mesh position={[0, -0.16, 0]} castShadow material={materials.trousers}>
              <capsuleGeometry args={[0.078, 0.2, 6, 12]} />
            </mesh>
            {/* Laced Explorer Leather Boot */}
            <mesh position={[0, -0.31, 0]} castShadow material={materials.leather}>
              <cylinderGeometry args={[0.085, 0.082, 0.18, 12]} />
            </mesh>
            <mesh position={[0, -0.39, 0.045]} castShadow material={materials.leatherDark}>
              <boxGeometry args={[0.16, 0.08, 0.27]} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Combat Slash Arc */}
      <mesh ref={slashArcRef} position={[0, 1.15, 0.35]} rotation={[-Math.PI / 2, 0, 0]} visible={false} material={materials.slash}>
        <ringGeometry args={[0.8, 1.85, 24, 1, -Math.PI * 0.45, Math.PI * 0.9]} />
      </mesh>
    </group>
  );
};
