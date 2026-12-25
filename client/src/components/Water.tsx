import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RIVER_WIDTH } from 'fart-raft-shared/constants';

export const Water: React.FC<{ quality?: 'low' | 'medium' | 'high' }> = React.memo(
  () => {
    const meshRef = useRef<THREE.Mesh>(null);

    useFrame(({ clock }) => {
      if (!meshRef.current) return;
      const t = clock.getElapsedTime();
      meshRef.current.position.y = Math.sin(t * 1.5) * 0.04 - 0.05;
    });

    return (
      <mesh
        ref={meshRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.05, -250]}
      >
        <planeGeometry args={[RIVER_WIDTH + 56, 560, 1, 1]} />
        <meshStandardMaterial
          color="#29b6f6"
          roughness={0.25}
          metalness={0.05}
        />
      </mesh>
    );
  }
);
