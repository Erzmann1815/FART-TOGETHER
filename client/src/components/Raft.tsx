import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RaftState } from 'fart-raft-shared/types';
import { RAFT_RADIUS, DEFAULT_SLOT_ANGLES, CHARACTER_RAFT_OFFSET } from 'fart-raft-shared/constants';
import { interpolatePosition, interpolateRotation } from '../physics/clientPhysics';

interface RaftProps {
  raft: RaftState;
  isDamaged: boolean;
  children?: React.ReactNode;
}

export const Raft: React.FC<RaftProps> = ({ raft, isDamaged, children }) => {
  const groupRef = useRef<THREE.Group>(null);
  const posRef = useRef(new THREE.Vector3(raft.position.x, raft.position.y, raft.position.z));
  const quatRef = useRef(
    new THREE.Quaternion(raft.rotation.x, raft.rotation.y, raft.rotation.z, raft.rotation.w)
  );

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    interpolatePosition(posRef.current, raft.position);
    interpolateRotation(quatRef.current, raft.rotation);

    const bob = Math.sin(clock.getElapsedTime() * 3.2) * 0.05;
    groupRef.current.position.set(posRef.current.x, posRef.current.y + bob, posRef.current.z);
    groupRef.current.quaternion.copy(quatRef.current);

    if (isDamaged) {
      const shake = Math.sin(clock.getElapsedTime() * 40) * 0.15;
      groupRef.current.rotation.z += shake;
    }
  });

  const seatAngles = [
    DEFAULT_SLOT_ANGLES[0],
    DEFAULT_SLOT_ANGLES[1],
    DEFAULT_SLOT_ANGLES[2],
    DEFAULT_SLOT_ANGLES[3],
  ];

  return (
    <group ref={groupRef}>
      {/* Outer inflatable torus ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <torusGeometry args={[RAFT_RADIUS - 0.45, 0.55, 14, 32]} />
        <meshStandardMaterial
          color={isDamaged ? '#ff5252' : '#43a047'}
          roughness={0.35}
          metalness={0.05}
        />
      </mesh>

      {/* Inner yellow accent ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
        <torusGeometry args={[RAFT_RADIUS - 0.45, 0.25, 10, 28]} />
        <meshStandardMaterial color="#fdd835" roughness={0.4} />
      </mesh>

      {/* Center floor deck */}
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <cylinderGeometry args={[RAFT_RADIUS - 0.5, RAFT_RADIUS - 0.5, 0.25, 24]} />
        <meshStandardMaterial color="#2e7d32" roughness={0.6} />
      </mesh>

      {/* 4 Seat cushions around the rim */}
      {seatAngles.map((angle, idx) => (
        <mesh
          key={`seat-${idx}`}
          position={[
            Math.cos(angle) * CHARACTER_RAFT_OFFSET,
            0.35,
            Math.sin(angle) * CHARACTER_RAFT_OFFSET,
          ]}
          castShadow
        >
          <cylinderGeometry args={[0.42, 0.48, 0.16, 12]} />
          <meshStandardMaterial color="#ffeb3b" roughness={0.5} />
        </mesh>
      ))}

      {/* 4 Red/Orange Quarter-Divider Handles on the rim */}
      {[Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4].map(
        (angle, idx) => (
          <mesh
            key={`div-${idx}`}
            position={[
              Math.cos(angle) * (RAFT_RADIUS - 0.45),
              0.55,
              Math.sin(angle) * (RAFT_RADIUS - 0.45),
            ]}
            castShadow
          >
            <sphereGeometry args={[0.26, 10, 10]} />
            <meshStandardMaterial color="#ff5722" roughness={0.35} />
          </mesh>
        )
      )}

      {/* Characters & effects attached to the raft group */}
      {children}
    </group>
  );
};
