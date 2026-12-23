import React from 'react';
import { useGameStore } from '../stores/gameStore';
import { AnimalType, ConnectionStatus } from 'fart-raft-shared/types';
import { soundManager } from '../audio/sounds';
import { VoiceControls } from '../ui/VoiceControls';

const ANIMAL_EMOJIS: Record<AnimalType, string> = {
  [AnimalType.FROG]: '🐸',
  [AnimalType.PIG]: '🐷',
  [AnimalType.DUCK]: '🦆',
  [AnimalType.CAT]: '🐱',
};

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${ms}`;
}

export const HUD: React.FC = () => {
  const elapsedTime = useGameStore((s) => s.elapsedTime);
  const checkpoints = useGameStore((s) => s.checkpoints);
  const players = useGameStore((s) => s.players);
  const playerId = useGameStore((s) => s.playerId);
  const connectionStatus = useGameStore((s) => s.connectionStatus);
  const isMutedAudio = useGameStore((s) => s.isMutedAudio);
  const setIsMutedAudio = useGameStore((s) => s.setIsMutedAudio);

  const reachedCount = checkpoints.filter((c) => c.reached).length;
  const totalCount = checkpoints.length;
  const playerList = Object.values(players).sort((a, b) => a.slot - b.slot);

  const toggleMute = () => {
    const next = !isMutedAudio;
    soundManager.setMuted(next);
    setIsMutedAudio(next);
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        padding: '12px 16px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        pointerEvents: 'none',
        zIndex: 20,
      }}
    >
      {/* Player Status List (Top Left) */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          background: 'rgba(15, 23, 42, 0.72)',
          backdropFilter: 'blur(6px)',
          padding: '8px 12px',
          borderRadius: '12px',
          border: '1px solid rgba(255,255,255,0.15)',
          minWidth: '170px',
        }}
      >
        {playerList.map((p) => {
          const heatColor =
            p.fartHeat > 80 ? '#ef5350' : p.fartHeat > 50 ? '#ffca28' : '#66bb6a';
          const isMe = p.id === playerId;
          return (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background:
                    p.status === ConnectionStatus.CONNECTED ? '#00e676' : '#ff5252',
                }}
              />
              <span style={{ fontSize: '16px' }}>{ANIMAL_EMOJIS[p.animal] || '🐾'}</span>
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    color: isMe ? '#ffd54f' : '#ffffff',
                    fontSize: '12px',
                    fontWeight: isMe ? 700 : 500,
                    maxWidth: '95px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {p.name}
                </div>
                <div
                  style={{
                    height: '4px',
                    width: '100%',
                    background: 'rgba(255,255,255,0.2)',
                    borderRadius: '2px',
                    marginTop: '2px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(0, p.fartHeat))}%`,
                      height: '100%',
                      background: heatColor,
                      transition: 'width 0.08s linear',
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Timer (Top Center) */}
      <div
        style={{
          background: 'rgba(15, 23, 42, 0.78)',
          backdropFilter: 'blur(6px)',
          padding: '8px 18px',
          borderRadius: '14px',
          border: '1px solid rgba(255,255,255,0.18)',
          color: '#ffffff',
          fontSize: '20px',
          fontWeight: 800,
          fontVariantNumeric: 'tabular-nums',
          letterSpacing: '0.5px',
        }}
      >
        ⏱️ {formatTime(elapsedTime)}
      </div>

      {/* Checkpoint & Audio Toggle (Top Right) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          pointerEvents: 'auto',
        }}
      >
        <div
          style={{
            background: 'rgba(15, 23, 42, 0.72)',
            backdropFilter: 'blur(6px)',
            padding: '8px 12px',
            borderRadius: '12px',
            border: '1px solid rgba(255,255,255,0.15)',
            color: '#fff',
            fontSize: '13px',
            fontWeight: 700,
          }}
        >
          🚩 {reachedCount}/{totalCount}
        </div>
        <VoiceControls compact />
        <button
          onClick={toggleMute}
          title={isMutedAudio ? 'Unmute Sound' : 'Mute Sound'}
          style={{
            background: 'rgba(15, 23, 42, 0.72)',
            border: '1px solid rgba(255,255,255,0.2)',
            color: '#fff',
            borderRadius: '12px',
            padding: '8px 10px',
            fontSize: '16px',
            cursor: 'pointer',
          }}
        >
          {isMutedAudio ? '🔇' : '🔊'}
        </button>
        {connectionStatus === 'reconnecting' && (
          <div
            style={{
              background: '#ef6c00',
              color: '#fff',
              padding: '6px 10px',
              borderRadius: '10px',
              fontSize: '12px',
              fontWeight: 700,
            }}
          >
            Reconnecting...
          </div>
        )}
      </div>
    </div>
  );
};
