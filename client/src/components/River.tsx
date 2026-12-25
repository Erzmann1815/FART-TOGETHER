import React, { useMemo } from 'react';
import { Text } from '@react-three/drei';
import { CheckpointState } from 'fart-raft-shared/types';
import {
  RIVER_WIDTH,
  RIVER_BANK_HEIGHT,
  getRiverCenterX,
} from 'fart-raft-shared/constants';

interface RiverProps {
  checkpoints: CheckpointState[];
}

export const River: React.FC<RiverProps> = React.memo(({ checkpoints }) => {
  const halfWidth = RIVER_WIDTH / 2;
  const bankWidth = 18;
  const finishX = getRiverCenterX(-500);

  // Build curved river segments from z = 12 to z = -528 (every 8m)
  const segments = useMemo(() => {
    const segs: Array<{
      zMid: number;
      xMid: number;
      angle: number;
      length: number;
      hasTreeLeft: boolean;
      hasTreeRight: boolean;
    }> = [];
    const step = 8;
    for (let z = 12; z > -528; z -= step) {
      const zNext = z - step;
      const x1 = getRiverCenterX(z);
      const x2 = getRiverCenterX(zNext);
      const dx = x2 - x1;
      const dz = zNext - z; // -step
      const length = Math.hypot(dx, dz) + 0.8;
      // Rotate local -Z (0, 0, -1) to align with (dx, 0, dz):
      // Y-rotation by theta sends (0, 0, -1) -> (-sin(theta), 0, -cos(theta))
      const angle = Math.atan2(-dx, -dz);
      segs.push({
        zMid: (z + zNext) / 2,
        xMid: (x1 + x2) / 2,
        angle,
        length,
        hasTreeLeft: Math.abs(z) % 24 === 4,
        hasTreeRight: Math.abs(z) % 24 === 12,
      });
    }
    return segs;
  }, []);

  return (
    <group>
      {/* Warm Terracotta/Orange Outer Terrain */}
      <mesh position={[0, -0.35, -250]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[180, 600]} />
        <meshStandardMaterial color="#e67e22" roughness={0.95} />
      </mesh>

      {/* Curved River Banks + Grass Trim + Trees */}
      {segments.map((seg, i) => (
        <group
          key={i}
          position={[seg.xMid, 0, seg.zMid]}
          rotation={[0, seg.angle, 0]}
        >
          {/* Left Bank (Terracotta base + Green grass top) */}
          <mesh
            position={[-(halfWidth + bankWidth / 2), RIVER_BANK_HEIGHT / 2 - 0.6, 0]}
            receiveShadow
            castShadow
          >
            <boxGeometry args={[bankWidth, RIVER_BANK_HEIGHT, seg.length]} />
            <meshStandardMaterial color="#d35400" roughness={0.9} />
          </mesh>
          <mesh
            position={[-(halfWidth + 1.1), RIVER_BANK_HEIGHT - 0.55, 0]}
            receiveShadow
          >
            <boxGeometry args={[2.4, 0.35, seg.length]} />
            <meshStandardMaterial color="#66bb6a" roughness={0.75} />
          </mesh>

          {/* Right Bank (Terracotta base + Green grass top) */}
          <mesh
            position={[halfWidth + bankWidth / 2, RIVER_BANK_HEIGHT / 2 - 0.6, 0]}
            receiveShadow
            castShadow
          >
            <boxGeometry args={[bankWidth, RIVER_BANK_HEIGHT, seg.length]} />
            <meshStandardMaterial color="#d35400" roughness={0.9} />
          </mesh>
          <mesh
            position={[halfWidth + 1.1, RIVER_BANK_HEIGHT - 0.55, 0]}
            receiveShadow
          >
            <boxGeometry args={[2.4, 0.35, seg.length]} />
            <meshStandardMaterial color="#66bb6a" roughness={0.75} />
          </mesh>

          {/* Colorful Low-Poly Trees */}
          {seg.hasTreeLeft && (
            <group position={[-(halfWidth + 4.5), RIVER_BANK_HEIGHT - 0.6, 0]}>
              <mesh position={[0, 1.2, 0]} castShadow>
                <cylinderGeometry args={[0.3, 0.4, 2.4, 7]} />
                <meshStandardMaterial color="#8d6e63" />
              </mesh>
              <mesh position={[0, 3.0, 0]} castShadow>
                <dodecahedronGeometry args={[1.6, 0]} />
                <meshStandardMaterial color="#43a047" flatShading />
              </mesh>
            </group>
          )}
          {seg.hasTreeRight && (
            <group position={[halfWidth + 4.5, RIVER_BANK_HEIGHT - 0.6, 0]}>
              <mesh position={[0, 1.2, 0]} castShadow>
                <cylinderGeometry args={[0.3, 0.4, 2.4, 7]} />
                <meshStandardMaterial color="#8d6e63" />
              </mesh>
              <mesh position={[0, 3.0, 0]} castShadow>
                <dodecahedronGeometry args={[1.6, 0]} />
                <meshStandardMaterial color="#7cb342" flatShading />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* START Arch at z = -8 */}
      <group position={[0, 0, -8]}>
        <mesh position={[-halfWidth + 0.8, 3.2, 0]} castShadow>
          <cylinderGeometry args={[0.45, 0.55, 6.4, 10]} />
          <meshStandardMaterial color="#ffb300" />
        </mesh>
        <mesh position={[halfWidth - 0.8, 3.2, 0]} castShadow>
          <cylinderGeometry args={[0.45, 0.55, 6.4, 10]} />
          <meshStandardMaterial color="#ffb300" />
        </mesh>
        <mesh position={[0, 6.2, 0]} castShadow>
          <boxGeometry args={[RIVER_WIDTH, 1.4, 1.0]} />
          <meshStandardMaterial color="#29b6f6" />
        </mesh>
        <Text
          position={[0, 6.2, 0.6]}
          fontSize={1.1}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
        >
          START
        </Text>
      </group>

      {/* Checkpoints */}
      {checkpoints.map((cp) => (
        <group key={cp.id} position={[cp.position.x, 0.4, cp.position.z]}>
          <mesh position={[-halfWidth + 1.2, 0.8, 0]}>
            <cylinderGeometry args={[0.32, 0.38, 1.8, 10]} />
            <meshStandardMaterial
              color={cp.reached ? '#00e676' : '#ffd600'}
              emissive={cp.reached ? '#00c853' : '#ffab00'}
              emissiveIntensity={0.45}
            />
          </mesh>
          <mesh position={[halfWidth - 1.2, 0.8, 0]}>
            <cylinderGeometry args={[0.32, 0.38, 1.8, 10]} />
            <meshStandardMaterial
              color={cp.reached ? '#00e676' : '#ffd600'}
              emissive={cp.reached ? '#00c853' : '#ffab00'}
              emissiveIntensity={0.45}
            />
          </mesh>
          <mesh position={[0, -0.25, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[RIVER_WIDTH - 1, 0.8]} />
            <meshStandardMaterial
              color={cp.reached ? '#00e676' : '#ffeb3b'}
              emissive={cp.reached ? '#00e676' : '#ffd600'}
              emissiveIntensity={0.6}
              transparent
              opacity={0.55}
            />
          </mesh>
        </group>
      ))}

      {/* Finish Gate Arch at z = -500 */}
      <group position={[finishX, 0, -500]}>
        <mesh position={[-halfWidth + 1, 3.5, 0]} castShadow>
          <cylinderGeometry args={[0.5, 0.6, 7, 12]} />
          <meshStandardMaterial color="#ffca28" />
        </mesh>
        <mesh position={[halfWidth - 1, 3.5, 0]} castShadow>
          <cylinderGeometry args={[0.5, 0.6, 7, 12]} />
          <meshStandardMaterial color="#ffca28" />
        </mesh>
        <mesh position={[0, 6.8, 0]} castShadow>
          <boxGeometry args={[RIVER_WIDTH, 1.4, 1.2]} />
          <meshStandardMaterial color="#e53935" />
        </mesh>
        <Text
          position={[0, 6.8, 0.7]}
          fontSize={1.1}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
        >
          FINISH!
        </Text>
      </group>
    </group>
  );
});
