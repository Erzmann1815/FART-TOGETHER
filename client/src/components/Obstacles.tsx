import React from 'react';
import { ObstacleState, ObstacleType } from 'fart-raft-shared/types';
import { getRiverCenterX } from 'fart-raft-shared/constants';

interface ObstaclesProps {
  obstacles: ObstacleState[];
}

export const Obstacles: React.FC<ObstaclesProps> = ({ obstacles }) => {
  return (
    <group>
      {obstacles.map((obs) => {
        const pos: [number, number, number] = [obs.position.x, obs.position.y, obs.position.z];
        const quat: [number, number, number, number] = [
          obs.rotation.x,
          obs.rotation.y,
          obs.rotation.z,
          obs.rotation.w,
        ];

        switch (obs.type) {
          case ObstacleType.ROCK:
            return (
              <mesh key={obs.id} position={pos} quaternion={quat} castShadow receiveShadow>
                <dodecahedronGeometry args={[1.6, 1]} />
                <meshStandardMaterial color="#78909c" roughness={0.9} flatShading />
              </mesh>
            );

          case ObstacleType.SPIKED_WALL: {
            const isLeftSide = obs.position.x < getRiverCenterX(obs.position.z);
            return (
              <group key={obs.id} position={pos} quaternion={quat}>
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[1.8, 2.0, 4.4]} />
                  <meshStandardMaterial color="#ab47bc" roughness={0.45} />
                </mesh>
                {/* Colorful side thorns pointing inward */}
                {[-1.5, -0.5, 0.5, 1.5].map((sz, idx) => (
                  <mesh
                    key={idx}
                    position={[isLeftSide ? 1.25 : -1.25, 0.35, sz]}
                    rotation={[0, 0, isLeftSide ? -Math.PI / 2 : Math.PI / 2]}
                    castShadow
                  >
                    <coneGeometry args={[0.36, 1.0, 6]} />
                    <meshStandardMaterial color="#ffffff" roughness={0.3} />
                  </mesh>
                ))}
              </group>
            );
          }

          case ObstacleType.MOVING_GATE:
            return (
              <group key={obs.id} position={pos} quaternion={quat}>
                <mesh position={[0, 0.5, 0]} castShadow>
                  <boxGeometry args={[4.4, 1.8, 0.9]} />
                  <meshStandardMaterial
                    color="#ef5350"
                    emissive="#b71c1c"
                    emissiveIntensity={0.25}
                  />
                </mesh>
                <mesh position={[-1.8, 1.4, 0]}>
                  <cylinderGeometry args={[0.25, 0.25, 2.2, 8]} />
                  <meshStandardMaterial color="#ffd54f" />
                </mesh>
                <mesh position={[1.8, 1.4, 0]}>
                  <cylinderGeometry args={[0.25, 0.25, 2.2, 8]} />
                  <meshStandardMaterial color="#ffd54f" />
                </mesh>
              </group>
            );

          case ObstacleType.SWINGING_LOG:
            return (
              <group key={obs.id} position={pos} quaternion={quat}>
                <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.65, 0.65, 4.6, 10]} />
                  <meshStandardMaterial color="#6d4c41" roughness={0.85} />
                </mesh>
                {[-1.5, -0.5, 0.5, 1.5].map((sx, idx) => (
                  <mesh key={idx} position={[sx, 0, 0.75]} rotation={[Math.PI / 2, 0, 0]}>
                    <coneGeometry args={[0.22, 0.65, 6]} />
                    <meshStandardMaterial color="#ff5252" />
                  </mesh>
                ))}
              </group>
            );

          case ObstacleType.ROTATING_BLADE:
            return (
              <group key={obs.id} position={pos} quaternion={quat}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.55, 0.55, 1.8, 10]} />
                  <meshStandardMaterial color="#37474f" />
                </mesh>
                <mesh position={[0, 0.2, 0]} castShadow>
                  <boxGeometry args={[6.0, 0.45, 0.65]} />
                  <meshStandardMaterial
                    color="#ff7043"
                    emissive="#d84315"
                    emissiveIntensity={0.3}
                  />
                </mesh>
                <mesh position={[0, 0.2, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
                  <boxGeometry args={[6.0, 0.45, 0.65]} />
                  <meshStandardMaterial
                    color="#ff7043"
                    emissive="#d84315"
                    emissiveIntensity={0.3}
                  />
                </mesh>
              </group>
            );

          default:
            return null;
        }
      })}
    </group>
  );
};
