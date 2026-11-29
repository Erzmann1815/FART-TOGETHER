import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface FartEffectProps {
  active: boolean;
}

const PARTICLE_COUNT = 24;

export const FartEffect: React.FC<FartEffectProps> = ({ active }) => {
  const groupRef = useRef<THREE.Group>(null);
  const meshRefs = useRef<THREE.Mesh[]>([]);

  const seeds = useMemo(
    () =>
      Array.from({ length: PARTICLE_COUNT }, () => ({
        offset: Math.random(),
        vx: (Math.random() - 0.5) * 1.4,
        vy: Math.random() * 0.8 + 0.1,
        vz: 1.5 + Math.random() * 2.5, // shoot outward behind character (+Z local)
        size: 0.14 + Math.random() * 0.22,
        color: Math.random() > 0.35 ? '#9ccc65' : '#cddc39',
      })),
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    meshRefs.current.forEach((mesh, i) => {
      if (!mesh) return;
      if (!active) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      const s = seeds[i];
      const life = ((t * 2.4 + s.offset) % 1);
      mesh.position.set(
        s.vx * life,
        0.2 + s.vy * life,
        0.4 + s.vz * life
      );
      const scale = s.size * (0.5 + life * 2.0) * (1 - life * 0.4);
      mesh.scale.setScalar(Math.max(0.01, scale));
    });
  });

  return (
    <group ref={groupRef}>
      {seeds.map((s, i) => (
        <mesh
          key={i}
          ref={(el) => {
            if (el) meshRefs.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[1, 8, 8]} />
          <meshStandardMaterial
            color={s.color}
            transparent
            opacity={0.75}
            roughness={0.8}
          />
        </mesh>
      ))}
    </group>
  );
};
