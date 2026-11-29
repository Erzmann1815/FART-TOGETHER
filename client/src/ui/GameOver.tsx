import React from 'react';
import { useGameStore } from '../stores/gameStore';
import { leaveRoom, startGame } from '../networking/client';

function formatTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${ms}`;
}

export const GameOver: React.FC = () => {
  const elapsedTime = useGameStore((s) => s.elapsedTime);
  const isHost = useGameStore((s) => s.isHost);

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #1b5e20 0%, #0277bd 100%)',
        padding: '16px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '420px',
          background: 'rgba(15, 23, 42, 0.92)',
          borderRadius: '24px',
          padding: '32px 24px',
          color: '#fff',
          textAlign: 'center',
          boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
          border: '1px solid rgba(255,255,255,0.16)',
        }}
      >
        <div style={{ fontSize: '56px', marginBottom: '8px' }}>🏆💨</div>
        <h1 style={{ fontSize: '32px', fontWeight: 900, color: '#ffeb3b' }}>
          COURSE COMPLETE!
        </h1>
        <p style={{ color: '#cbd5e1', marginTop: '6px', marginBottom: '20px' }}>
          Your crew farted their way to the finish gate!
        </p>

        <div
          style={{
            background: 'rgba(255,255,255,0.08)',
            borderRadius: '16px',
            padding: '16px',
            marginBottom: '24px',
          }}
        >
          <div style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 700 }}>
            FINAL TIME
          </div>
          <div style={{ fontSize: '38px', fontWeight: 900, color: '#69f0ae', marginTop: '4px' }}>
            {formatTime(elapsedTime)}
          </div>
        </div>

        {isHost && (
          <button
            onClick={startGame}
            style={{
              width: '100%',
              padding: '14px',
              borderRadius: '14px',
              border: 'none',
              background: 'linear-gradient(90deg, #43a047, #8bc34a)',
              color: '#fff',
              fontSize: '17px',
              fontWeight: 800,
              cursor: 'pointer',
              marginBottom: '10px',
            }}
          >
            🔄 Play Again
          </button>
        )}

        <button
          onClick={leaveRoom}
          style={{
            width: '100%',
            padding: '12px',
            borderRadius: '12px',
            border: '1px solid rgba(255,255,255,0.2)',
            background: 'transparent',
            color: '#cbd5e1',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Back to Home
        </button>
      </div>
    </div>
  );
};
