import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { AnimalType, ConnectionStatus } from 'fart-raft-shared/types';
import { CHARACTER_RAFT_OFFSET } from 'fart-raft-shared/constants';
import { FartEffect } from './FartEffect';

interface CharacterProps {
  animal: AnimalType;
  raftAngle: number;
  isFarting: boolean;
  playerName: string;
  isLocal: boolean;
  status: ConnectionStatus;
}

const ANIMAL_COLORS: Record<AnimalType, { body: string; accent: string }> = {
  [AnimalType.FROG]: { body: '#66bb6a', accent: '#a5d6a7' },
  [AnimalType.PIG]: { body: '#f48fb1', accent: '#f8bbd0' },
  [AnimalType.DUCK]: { body: '#ffee58', accent: '#fb8c00' },
  [AnimalType.CAT]: { body: '#ffa726', accent: '#ffe0b2' },
};

export const Character: React.FC<CharacterProps> = ({
  animal,
  raftAngle,
  isFarting,
  playerName,
  isLocal,
  status,
}) => {
  const charRef = useRef<THREE.Group>(null);
  const currentAngle = useRef(raftAngle);

  const colors = ANIMAL_COLORS[animal] || ANIMAL_COLORS[AnimalType.FROG];

  useFrame(({ clock }, delta) => {
    if (!charRef.current) return;

    // Smoothly interpolate angle around rim (frame-rate independent)
    let diff = raftAngle - currentAngle.current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const smoothFactor = 1 - Math.exp(-16 * Math.min(delta, 0.1));
    currentAngle.current += diff * smoothFactor;

    const x = Math.cos(currentAngle.current) * CHARACTER_RAFT_OFFSET;
    const z = Math.sin(currentAngle.current) * CHARACTER_RAFT_OFFSET;
    const bob = Math.sin(clock.getElapsedTime() * 6 + raftAngle) * 0.05;

    charRef.current.position.set(x, 0.7 + bob, z);

    // Face outward from raft center so rear faces inward/outward properly
    // When farting, lean forward and squish slightly
    charRef.current.rotation.y = -currentAngle.current + Math.PI / 2;
    const scaleY = isFarting ? 0.85 : 1.0;
    const scaleXZ = isFarting ? 1.12 : 1.0;
    charRef.current.scale.set(scaleXZ, scaleY, scaleXZ);
  });

  const isDisconnected = status !== ConnectionStatus.CONNECTED;

  return (
    <group ref={charRef}>
      {/* Username label above character */}
      <Html position={[0, 1.5, 0]} center distanceFactor={14}>
        <div
          style={{
            background: isLocal ? 'rgba(255, 193, 7, 0.92)' : 'rgba(15, 23, 42, 0.82)',
            color: isLocal ? '#111' : '#fff',
            padding: '2px 8px',
            borderRadius: '10px',
            fontSize: '12px',
            fontWeight: 700,
            whiteSpace: 'nowrap',
            border: isLocal ? '2px solid #fff' : '1px solid rgba(255,255,255,0.25)',
            opacity: isDisconnected ? 0.5 : 1,
            pointerEvents: 'none',
          }}
        >
          {playerName} {isDisconnected ? '(offline)' : ''}
        </div>
      </Html>

      {/* Body */}
      <mesh position={[0, 0.25, 0]} castShadow>
        <sphereGeometry args={[0.42, 14, 14]} />
        <meshStandardMaterial
          color={colors.body}
          roughness={0.5}
          transparent={isDisconnected}
          opacity={isDisconnected ? 0.5 : 1}
        />
      </mesh>

      {/* Head */}
      <mesh position={[0, 0.72, 0]} castShadow>
        <sphereGeometry args={[0.32, 14, 14]} />
        <meshStandardMaterial color={colors.body} roughness={0.45} />
      </mesh>

      {/* Eyes */}
      <mesh position={[-0.12, 0.84, -0.25]}>
        <sphereGeometry args={[0.08, 10, 10]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0.12, 0.84, -0.25]}>
        <sphereGeometry args={[0.08, 10, 10]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[-0.12, 0.84, -0.31]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshStandardMaterial color="#111111" />
      </mesh>
      <mesh position={[0.12, 0.84, -0.31]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshStandardMaterial color="#111111" />
      </mesh>

      {/* Animal-specific features */}
      {animal === AnimalType.PIG && (
        <>
          <mesh position={[0, 0.7, -0.34]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.1, 0.12, 0.1, 10]} />
            <meshStandardMaterial color={colors.accent} />
          </mesh>
          <mesh position={[-0.22, 0.96, 0]} rotation={[0, 0, 0.4]}>
            <coneGeometry args={[0.09, 0.18, 6]} />
            <meshStandardMaterial color={colors.body} />
          </mesh>
          <mesh position={[0.22, 0.96, 0]} rotation={[0, 0, -0.4]}>
            <coneGeometry args={[0.09, 0.18, 6]} />
            <meshStandardMaterial color={colors.body} />
          </mesh>
        </>
      )}

      {animal === AnimalType.DUCK && (
        <mesh position={[0, 0.68, -0.38]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.11, 0.22, 8]} />
          <meshStandardMaterial color={colors.accent} />
        </mesh>
      )}

      {animal === AnimalType.CAT && (
        <>
          <mesh position={[-0.2, 1.0, 0]}>
            <coneGeometry args={[0.09, 0.2, 4]} />
            <meshStandardMaterial color={colors.body} />
          </mesh>
          <mesh position={[0.2, 1.0, 0]}>
            <coneGeometry args={[0.09, 0.2, 4]} />
            <meshStandardMaterial color={colors.body} />
          </mesh>
        </>
      )}

      {animal === AnimalType.FROG && (
        <>
          <mesh position={[-0.16, 1.02, -0.1]}>
            <sphereGeometry args={[0.1, 10, 10]} />
            <meshStandardMaterial color={colors.body} />
          </mesh>
          <mesh position={[0.16, 1.02, -0.1]}>
            <sphereGeometry args={[0.1, 10, 10]} />
            <meshStandardMaterial color={colors.body} />
          </mesh>
        </>
      )}

      {/* Fart particle cloud behind character */}
      <FartEffect active={isFarting} />
    </group>
  );
};
