import React from 'react';
import { Sky } from '@react-three/drei';
import { useGameStore } from '../stores/gameStore';
import { Raft } from './Raft';
import { Character } from './Character';
import { River } from './River';
import { Obstacles } from './Obstacles';
import { Water } from './Water';
import { Camera } from './Camera';

export const Scene: React.FC = () => {
  const raft = useGameStore((s) => s.raft);
  const players = useGameStore((s) => s.players);
  const obstacles = useGameStore((s) => s.obstacles);
  const checkpoints = useGameStore((s) => s.checkpoints);
  const playerId = useGameStore((s) => s.playerId);
  const isDamaged = useGameStore((s) => s.isDamaged);
  const qualitySetting = useGameStore((s) => s.qualitySetting);

  const playerList = Object.values(players);

  return (
    <>
      <Sky sunPosition={[40, 60, 20]} turbidity={4} rayleigh={1.2} />
      <fog attach="fog" args={['#b3e5fc', 45, 160]} />

      <ambientLight intensity={0.65} />
      <directionalLight
        position={[25, 45, 25]}
        intensity={1.15}
        castShadow={qualitySetting !== 'low'}
        shadow-mapSize-width={qualitySetting === 'high' ? 2048 : 1024}
        shadow-mapSize-height={qualitySetting === 'high' ? 2048 : 1024}
      />

      <Camera raftPosition={raft.position} />
      <Water quality={qualitySetting} />
      <River checkpoints={checkpoints} />
      <Obstacles obstacles={obstacles} />

      <Raft raft={raft} isDamaged={isDamaged}>
        {playerList.map((p) => (
          <Character
            key={p.id}
            animal={p.animal}
            raftAngle={p.raftAngle}
            isFarting={p.isFarting}
            playerName={p.name}
            isLocal={p.id === playerId}
            status={p.status}
          />
        ))}
      </Raft>
    </>
  );
};
