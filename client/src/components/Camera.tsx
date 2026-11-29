import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Vec3 } from 'fart-raft-shared/types';

interface CameraProps {
  raftPosition: Vec3;
}

export const Camera: React.FC<CameraProps> = ({ raftPosition }) => {
  const { camera } = useThree();
  const targetLookAt = useRef(new THREE.Vector3(0, 0, 0));
  const desiredPos = useRef(new THREE.Vector3(0, 9, 12));

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const lerpFactor = 1 - Math.exp(-5 * dt);

    // Follow behind (+Z) and above (+Y) as the raft travels toward -Z
    desiredPos.current.set(
      raftPosition.x * 0.7,
      raftPosition.y + 8.5,
      raftPosition.z + 11.5
    );
    camera.position.lerp(desiredPos.current, lerpFactor);

    targetLookAt.current.lerp(
      new THREE.Vector3(raftPosition.x, raftPosition.y + 0.8, raftPosition.z - 4),
      lerpFactor * 1.2
    );
    camera.lookAt(targetLookAt.current);
  });

  return null;
};
