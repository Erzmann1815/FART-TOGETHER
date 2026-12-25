import React, { useEffect, useState } from 'react';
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

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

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
        padding: isMobile ? '8px 10px' : '12px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        pointerEvents: 'none',
        zIndex: 20,
      }}
    >
      {/* Top Row: Timer + Checkpoints + Voice + Mute */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '6px',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            background: 'rgba(15, 23, 42, 0.82)',
            padding: isMobile ? '5px 10px' : '8px 16px',
            borderRadius: '12px',
            border: '1px solid rgba(255,255,255,0.18)',
            color: '#ffffff',
            fontSize: isMobile ? '14px' : '19px',
            fontWeight: 800,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          ⏱️ {formatTime(elapsedTime)}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            pointerEvents: 'auto',
          }}
        >
          <div
            style={{
              background: 'rgba(15, 23, 42, 0.82)',
              padding: isMobile ? '5px 8px' : '8px 12px',
              borderRadius: '12px',
              border: '1px solid rgba(255,255,255,0.15)',
              color: '#fff',
              fontSize: isMobile ? '12px' : '13px',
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
              background: 'rgba(15, 23, 42, 0.82)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: '#fff',
              borderRadius: '12px',
              padding: isMobile ? '5px 8px' : '8px 10px',
              fontSize: isMobile ? '14px' : '16px',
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
                padding: '5px 8px',
                borderRadius: '10px',
                fontSize: '11px',
                fontWeight: 700,
              }}
            >
              Reconnecting...
            </div>
          )}
        </div>
      </div>

      {/* Player Status Strip (compact horizontal pills on mobile, vertical panel on desktop) */}
      <div
        style={{
          display: 'flex',
          flexDirection: isMobile ? 'row' : 'column',
          flexWrap: 'wrap',
          gap: isMobile ? '6px' : '6px',
          background: isMobile ? 'transparent' : 'rgba(15, 23, 42, 0.78)',
          padding: isMobile ? '0' : '8px 12px',
          borderRadius: '12px',
          border: isMobile ? 'none' : '1px solid rgba(255,255,255,0.15)',
          width: isMobile ? '100%' : '185px',
        }}
      >
        {playerList.map((p) => {
          const heatColor =
            p.fartHeat > 80 ? '#ef5350' : p.fartHeat > 50 ? '#ffca28' : '#66bb6a';
          const isMe = p.id === playerId;
          return (
            <div
              key={p.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                background: isMobile ? 'rgba(15, 23, 42, 0.78)' : 'transparent',
                padding: isMobile ? '4px 8px' : '0',
                borderRadius: isMobile ? '10px' : '0',
                border: isMobile ? '1px solid rgba(255,255,255,0.15)' : 'none',
                minWidth: isMobile ? '84px' : 'auto',
              }}
            >
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background:
                    p.status === ConnectionStatus.CONNECTED ? '#00e676' : '#ff5252',
                }}
              />
              <span style={{ fontSize: isMobile ? '13px' : '16px' }}>
                {ANIMAL_EMOJIS[p.animal] || '🐾'}
              </span>
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    color: isMe ? '#ffd54f' : '#ffffff',
                    fontSize: isMobile ? '11px' : '12px',
                    fontWeight: isMe ? 700 : 500,
                    maxWidth: isMobile ? '58px' : '95px',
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
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
