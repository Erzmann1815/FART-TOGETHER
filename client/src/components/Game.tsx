import React from 'react';
import { Canvas } from '@react-three/fiber';
import { useGameStore } from '../stores/gameStore';
import { Scene } from './Scene';
import { HUD } from './HUD';
import { Controls } from '../ui/Controls';

export const Game: React.FC = () => {
  const qualitySetting = useGameStore((s) => s.qualitySetting);
  const countdown = useGameStore((s) => s.countdown);
  const isDamaged = useGameStore((s) => s.isDamaged);

  const dpr: [number, number] =
    qualitySetting === 'low' ? [0.85, 1] : qualitySetting === 'medium' ? [1, 1.25] : [1, 1.75];

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100dvh', overflow: 'hidden' }}>
      <Canvas
        shadows={qualitySetting === 'high'}
        dpr={dpr}
        gl={{ antialias: qualitySetting !== 'low', powerPreference: 'high-performance' }}
        camera={{ position: [0, 9, 12], fov: 58, near: 0.1, far: 260 }}
      >
        <Scene />
      </Canvas>

      <HUD />
      <Controls />

      {/* Countdown Overlay */}
      {countdown !== null && countdown > 0 && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0,0,0,0.35)',
            pointerEvents: 'none',
            zIndex: 40,
          }}
        >
          <div
            style={{
              fontSize: '96px',
              fontWeight: 900,
              color: '#ffeb3b',
              textShadow: '0 6px 24px rgba(0,0,0,0.6)',
            }}
          >
            {countdown}
          </div>
        </div>
      )}

      {/* Respawn / Failure Overlay */}
      {isDamaged && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(183, 28, 28, 0.35)',
            pointerEvents: 'none',
            zIndex: 40,
          }}
        >
          <div
            style={{
              fontSize: '42px',
              fontWeight: 900,
              color: '#ffffff',
              textShadow: '0 4px 16px rgba(0,0,0,0.7)',
            }}
          >
            💥 RAFT POPPED!
          </div>
          <div style={{ fontSize: '18px', color: '#ffe082', fontWeight: 700, marginTop: '8px' }}>
            Respawning at latest checkpoint...
          </div>
        </div>
      )}
    </div>
  );
};
