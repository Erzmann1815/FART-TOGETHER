import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RIVER_WIDTH } from 'fart-raft-shared/constants';

export const Water: React.FC<{ quality?: 'low' | 'medium' | 'high' }> = ({
  quality = 'medium',
}) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const segs = quality === 'low' ? 16 : quality === 'medium' ? 32 : 64;

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const t = clock.getElapsedTime();
    // Subtle bobbing to give life to the water surface
    meshRef.current.position.y = Math.sin(t * 1.5) * 0.04 - 0.05;
  });

  return (
    <mesh
      ref={meshRef}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, -0.05, -250]}
      receiveShadow
    >
      <planeGeometry args={[RIVER_WIDTH + 56, 560, segs, segs * 4]} />
      <meshStandardMaterial
        color="#29b6f6"
        roughness={0.2}
        metalness={0.08}
        transparent
        opacity={0.9}
      />
    </mesh>
  );
};
