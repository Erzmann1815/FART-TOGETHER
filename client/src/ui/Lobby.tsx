import React, { useState } from 'react';
import { useGameStore } from '../stores/gameStore';
import { startGame, leaveRoom } from '../networking/client';
import { AnimalType, ConnectionStatus } from 'fart-raft-shared/types';
import { MAX_PLAYERS } from 'fart-raft-shared/constants';
import { VoiceControls } from './VoiceControls';

const ANIMAL_INFO: Record<AnimalType, { emoji: string; label: string }> = {
  [AnimalType.FROG]: { emoji: '🐸', label: 'Frog' },
  [AnimalType.PIG]: { emoji: '🐷', label: 'Pig' },
  [AnimalType.DUCK]: { emoji: '🦆', label: 'Duck' },
  [AnimalType.CAT]: { emoji: '🐱', label: 'Cat' },
};

export const Lobby: React.FC = () => {
  const roomCode = useGameStore((s) => s.roomCode);
  const players = useGameStore((s) => s.players);
  const playerId = useGameStore((s) => s.playerId);
  const isHost = useGameStore((s) => s.isHost);
  const connectionStatus = useGameStore((s) => s.connectionStatus);

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const playerList = Object.values(players).sort((a, b) => a.slot - b.slot);
  const canStart = isHost && playerList.length >= 2;

  const copyCode = async () => {
    await navigator.clipboard.writeText(roomCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const copyInviteLink = async () => {
    const url = `${window.location.origin}?room=${roomCode}`;
    await navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #0d47a1 0%, #00897b 50%, #43a047 100%)',
        padding: '16px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '480px',
          background: 'rgba(15, 23, 42, 0.9)',
          backdropFilter: 'blur(12px)',
          borderRadius: '24px',
          padding: '26px 24px',
          color: '#fff',
          boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
          border: '1px solid rgba(255,255,255,0.16)',
        }}
      >
        {/* Header & Connection Status */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px',
          }}
        >
          <span style={{ fontSize: '14px', fontWeight: 700, color: '#94a3b8' }}>
            ROOM LOBBY
          </span>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: '10px',
              background:
                connectionStatus === 'connected'
                  ? 'rgba(0, 230, 118, 0.18)'
                  : 'rgba(255, 193, 7, 0.2)',
              color: connectionStatus === 'connected' ? '#69f0ae' : '#ffe082',
            }}
          >
            ● {connectionStatus.toUpperCase()}
          </span>
        </div>

        {/* Room Code */}
        <div
          style={{
            background: 'rgba(255,255,255,0.08)',
            borderRadius: '16px',
            padding: '16px',
            textAlign: 'center',
            marginBottom: '18px',
          }}
        >
          <div style={{ fontSize: '12px', color: '#cbd5e1', marginBottom: '4px' }}>
            SHARE THIS ROOM CODE
          </div>
          <div
            onClick={copyCode}
            style={{
              fontSize: '36px',
              fontWeight: 900,
              letterSpacing: '6px',
              color: '#ffeb3b',
              cursor: 'pointer',
              userSelect: 'all',
            }}
          >
            {roomCode || '------'}
          </div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
            <button
              onClick={copyCode}
              style={{
                flex: 1,
                padding: '10px',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(255,255,255,0.1)',
                color: '#fff',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              {copiedCode ? '✅ Code Copied!' : '📋 Copy Code'}
            </button>
            <button
              onClick={copyInviteLink}
              style={{
                flex: 1,
                padding: '10px',
                borderRadius: '10px',
                border: 'none',
                background: '#0288d1',
                color: '#fff',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              {copiedLink ? '✅ Link Copied!' : '🔗 Copy Invite Link'}
            </button>
          </div>
        </div>

        {/* Player Slots */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '10px',
          }}
        >
          <span style={{ fontWeight: 700, fontSize: '15px' }}>Players</span>
          <span style={{ fontWeight: 800, color: '#aeea00', fontSize: '14px' }}>
            {playerList.length}/{MAX_PLAYERS} Slots Occupied
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
          {[0, 1, 2, 3].map((slotIdx) => {
            const p = playerList.find((pl) => pl.slot === slotIdx);
            if (!p) {
              return (
                <div
                  key={slotIdx}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: '1px dashed rgba(255,255,255,0.2)',
                    color: '#64748b',
                    fontSize: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>Waiting for player...</span>
                  <span style={{ fontSize: '12px' }}>Slot {slotIdx + 1}</span>
                </div>
              );
            }

            const info = ANIMAL_INFO[p.animal] || { emoji: '🐾', label: 'Animal' };
            const isMe = p.id === playerId;
            return (
              <div
                key={p.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: '12px',
                  background: isMe ? 'rgba(67, 160, 71, 0.25)' : 'rgba(255,255,255,0.08)',
                  border: isMe
                    ? '1px solid rgba(139, 195, 74, 0.6)'
                    : '1px solid rgba(255,255,255,0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '24px' }}>{info.emoji}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '15px' }}>
                      {p.name} {isMe && '(You)'}
                    </div>
                    <div style={{ fontSize: '12px', color: '#cbd5e1' }}>
                      {info.label} •{' '}
                      {p.status === ConnectionStatus.CONNECTED ? 'Ready' : p.status}
                    </div>
                  </div>
                </div>
                {p.isHost && (
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 800,
                      background: '#fbc02d',
                      color: '#111',
                      padding: '3px 8px',
                      borderRadius: '8px',
                    }}
                  >
                    HOST
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Voice Chat */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(255,255,255,0.06)',
            padding: '10px 12px',
            borderRadius: '14px',
            marginBottom: '14px',
          }}
        >
          <span style={{ fontSize: '13px', fontWeight: 700, color: '#cbd5e1' }}>
            Team Voice Chat
          </span>
          <VoiceControls compact />
        </div>

        {/* Actions */}
        {isHost ? (
          <button
            onClick={startGame}
            disabled={!canStart}
            style={{
              width: '100%',
              padding: '14px',
              borderRadius: '14px',
              border: 'none',
              background: canStart
                ? 'linear-gradient(90deg, #43a047, #8bc34a)'
                : 'rgba(255,255,255,0.14)',
              color: canStart ? '#fff' : '#94a3b8',
              fontSize: '17px',
              fontWeight: 800,
              cursor: canStart ? 'pointer' : 'not-allowed',
              marginBottom: '10px',
            }}
          >
            {canStart
              ? '🚀 Start Game!'
              : 'Need at least 2 players to start'}
          </button>
        ) : (
          <div
            style={{
              textAlign: 'center',
              padding: '12px',
              background: 'rgba(255,255,255,0.06)',
              borderRadius: '12px',
              color: '#cbd5e1',
              fontSize: '14px',
              marginBottom: '10px',
            }}
          >
            ⏳ Waiting for host to start the game...
          </div>
        )}

        <button
          onClick={leaveRoom}
          style={{
            width: '100%',
            padding: '11px',
            borderRadius: '12px',
            border: '1px solid rgba(255,255,255,0.2)',
            background: 'transparent',
            color: '#cbd5e1',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Leave Room
        </button>
      </div>
    </div>
  );
};
