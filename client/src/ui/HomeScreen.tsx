import React, { useState, useEffect } from 'react';
import { useGameStore, QualitySetting, MobileControlMode } from '../stores/gameStore';
import { createRoom, joinRoom } from '../networking/client';
import { soundManager } from '../audio/sounds';

export const HomeScreen: React.FC = () => {
  const playerName = useGameStore((s) => s.playerName);
  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const qualitySetting = useGameStore((s) => s.qualitySetting);
  const setQualitySetting = useGameStore((s) => s.setQualitySetting);
  const mobileControlMode = useGameStore((s) => s.mobileControlMode);
  const setMobileControlMode = useGameStore((s) => s.setMobileControlMode);
  const error = useGameStore((s) => s.error);
  const setError = useGameStore((s) => s.setError);
  const connectionStatus = useGameStore((s) => s.connectionStatus);

  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [showSettings, setShowSettings] = useState(false);

  // Pre-fill room code from ?room=XXXXXX invite link
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code) {
      setRoomCodeInput(code.toUpperCase().slice(0, 6));
    }
  }, []);

  const isBusy = connectionStatus === 'connecting';

  const handleCreate = async () => {
    soundManager.unlock();
    if (!playerName.trim()) {
      setError('Please enter your player name first!');
      return;
    }
    try {
      await createRoom(playerName);
    } catch {
      // error already set in store
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    soundManager.unlock();
    if (!playerName.trim()) {
      setError('Please enter your player name first!');
      return;
    }
    try {
      await joinRoom(roomCodeInput, playerName);
    } catch {
      // error already set in store
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(155deg, #29b6f6 0%, #26c6da 35%, #66bb6a 72%, #ffee58 100%)',
        padding: '16px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Decorative colorful floating blobs */}
      <div
        style={{
          position: 'absolute',
          top: '-60px',
          left: '-60px',
          width: '220px',
          height: '220px',
          borderRadius: '50%',
          background: 'rgba(255, 235, 59, 0.45)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-70px',
          right: '-50px',
          width: '260px',
          height: '260px',
          borderRadius: '50%',
          background: 'rgba(255, 112, 67, 0.35)',
          pointerEvents: 'none',
        }}
      />

      <div
        style={{
          width: '100%',
          maxWidth: '440px',
          background: 'rgba(255, 255, 255, 0.95)',
          borderRadius: '28px',
          padding: '28px 24px',
          color: '#1e293b',
          boxShadow: '0 18px 45px rgba(14, 116, 144, 0.35), 0 0 0 5px #ffca28',
          position: 'relative',
          zIndex: 2,
        }}
      >
        {/* Settings Button */}
        <button
          onClick={() => setShowSettings((v) => !v)}
          title="Settings"
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            background: '#fff3e0',
            border: '2px solid #ffb74d',
            borderRadius: '12px',
            padding: '7px 10px',
            fontSize: '18px',
            cursor: 'pointer',
          }}
        >
          ⚙️
        </button>

        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div style={{ fontSize: '46px', lineHeight: 1.1 }}>🐸🐷🦆🐱</div>
          <h1
            style={{
              fontSize: '38px',
              fontWeight: 900,
              letterSpacing: '1px',
              background: 'linear-gradient(90deg, #ff6f00, #ff4081, #00b0ff)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              marginTop: '6px',
            }}
          >
            FART RAFT
          </h1>
          <p style={{ color: '#0277bd', fontSize: '14px', fontWeight: 700, marginTop: '4px' }}>
            💨 4-Player Fart-Powered River Adventure!
          </p>
        </div>

        {showSettings && (
          <div
            style={{
              background: '#e0f7fa',
              border: '2px solid #4dd0e1',
              borderRadius: '16px',
              padding: '12px',
              marginBottom: '16px',
            }}
          >
            <div style={{ fontSize: '13px', fontWeight: 800, color: '#006064', marginBottom: '8px' }}>
              3D Graphics Quality
            </div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              {(['low', 'medium', 'high'] as QualitySetting[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQualitySetting(q)}
                  style={{
                    flex: 1,
                    padding: '8px',
                    borderRadius: '10px',
                    border: 'none',
                    fontWeight: 800,
                    textTransform: 'capitalize',
                    cursor: 'pointer',
                    background: qualitySetting === q ? '#00bfa5' : '#ffffff',
                    color: qualitySetting === q ? '#ffffff' : '#006064',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
                  }}
                >
                  {q}
                </button>
              ))}
            </div>

            <div style={{ fontSize: '13px', fontWeight: 800, color: '#006064', marginBottom: '8px' }}>
              Mobile Controls
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              {(
                [
                  { id: 'wheel', label: '🎡 Steering Wheel' },
                  { id: 'buttons', label: '◀▶ Left / Right' },
                ] as Array<{ id: MobileControlMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMobileControlMode(m.id)}
                  style={{
                    flex: 1,
                    padding: '8px',
                    borderRadius: '10px',
                    border: 'none',
                    fontWeight: 800,
                    fontSize: '12px',
                    cursor: 'pointer',
                    background: mobileControlMode === m.id ? '#ff7043' : '#ffffff',
                    color: mobileControlMode === m.id ? '#ffffff' : '#006064',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div
            style={{
              background: '#ffebee',
              border: '2px solid #ef5350',
              color: '#c62828',
              padding: '10px 12px',
              borderRadius: '12px',
              fontSize: '13px',
              fontWeight: 700,
              marginBottom: '14px',
            }}
          >
            {error}
          </div>
        )}

        {/* Player Name */}
        <label
          style={{
            display: 'block',
            fontSize: '13px',
            fontWeight: 800,
            color: '#334155',
            marginBottom: '6px',
          }}
        >
          Your Player Name
        </label>
        <input
          type="text"
          maxLength={16}
          placeholder="Enter your name..."
          value={playerName}
          onChange={(e) => setPlayerName(e.target.value)}
          style={{
            width: '100%',
            padding: '13px 14px',
            borderRadius: '14px',
            border: '2px solid #81d4fa',
            background: '#f0f9ff',
            color: '#0f172a',
            fontSize: '16px',
            fontWeight: 700,
            marginBottom: '16px',
            outline: 'none',
          }}
        />

        {/* Create Room */}
        <button
          onClick={handleCreate}
          disabled={isBusy}
          style={{
            width: '100%',
            padding: '15px',
            borderRadius: '16px',
            border: 'none',
            background: 'linear-gradient(90deg, #43a047, #7cb342)',
            color: '#fff',
            fontSize: '18px',
            fontWeight: 900,
            cursor: isBusy ? 'wait' : 'pointer',
            marginBottom: '18px',
            boxShadow: '0 6px 0 #2e7d32, 0 10px 20px rgba(67, 160, 71, 0.35)',
          }}
        >
          {isBusy ? 'Connecting...' : '🚀 Create Room'}
        </button>

        {/* Divider */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            marginBottom: '18px',
            color: '#64748b',
            fontSize: '12px',
            fontWeight: 800,
          }}
        >
          <div style={{ flex: 1, height: '2px', background: '#e2e8f0' }} />
          <span>OR JOIN WITH CODE</span>
          <div style={{ flex: 1, height: '2px', background: '#e2e8f0' }} />
        </div>

        {/* Join Room */}
        <form onSubmit={handleJoin} style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            maxLength={6}
            placeholder="6-CHAR CODE"
            value={roomCodeInput}
            onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
            style={{
              flex: 1,
              padding: '12px 14px',
              borderRadius: '14px',
              border: '2px solid #ffd54f',
              background: '#fffde7',
              color: '#0f172a',
              fontSize: '16px',
              fontWeight: 900,
              letterSpacing: '2px',
              textTransform: 'uppercase',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            disabled={isBusy}
            style={{
              padding: '12px 20px',
              borderRadius: '14px',
              border: 'none',
              background: 'linear-gradient(90deg, #ff7043, #ff9800)',
              color: '#fff',
              fontSize: '16px',
              fontWeight: 900,
              cursor: isBusy ? 'wait' : 'pointer',
              boxShadow: '0 4px 0 #e65100',
            }}
          >
            Join!
          </button>
        </form>
      </div>
    </div>
  );
};
