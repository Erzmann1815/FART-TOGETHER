import React, { useState, useEffect } from 'react';
import { useGameStore, QualitySetting } from '../stores/gameStore';
import { createRoom, joinRoom } from '../networking/client';
import { soundManager } from '../audio/sounds';

export const HomeScreen: React.FC = () => {
  const playerName = useGameStore((s) => s.playerName);
  const setPlayerName = useGameStore((s) => s.setPlayerName);
  const qualitySetting = useGameStore((s) => s.qualitySetting);
  const setQualitySetting = useGameStore((s) => s.setQualitySetting);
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
        background: 'linear-gradient(135deg, #0d47a1 0%, #00897b 50%, #43a047 100%)',
        padding: '16px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '430px',
          background: 'rgba(15, 23, 42, 0.88)',
          backdropFilter: 'blur(12px)',
          borderRadius: '24px',
          padding: '28px 24px',
          color: '#fff',
          boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
          border: '1px solid rgba(255,255,255,0.16)',
          position: 'relative',
        }}
      >
        {/* Settings Button */}
        <button
          onClick={() => setShowSettings((v) => !v)}
          title="Graphics Settings"
          style={{
            position: 'absolute',
            top: '18px',
            right: '18px',
            background: 'rgba(255,255,255,0.1)',
            border: 'none',
            borderRadius: '10px',
            padding: '8px 10px',
            color: '#fff',
            fontSize: '18px',
            cursor: 'pointer',
          }}
        >
          ⚙️
        </button>

        <div style={{ textAlign: 'center', marginBottom: '22px' }}>
          <div style={{ fontSize: '44px' }}>💨🛶🐸</div>
          <h1
            style={{
              fontSize: '34px',
              fontWeight: 900,
              letterSpacing: '1px',
              background: 'linear-gradient(90deg, #aeea00, #ffeb3b)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              marginTop: '4px',
            }}
          >
            FART RAFT
          </h1>
          <p style={{ color: '#cbd5e1', fontSize: '14px', marginTop: '4px' }}>
            4-Player Online Fart-Powered River Chaos
          </p>
        </div>

        {showSettings && (
          <div
            style={{
              background: 'rgba(255,255,255,0.08)',
              borderRadius: '14px',
              padding: '12px',
              marginBottom: '16px',
            }}
          >
            <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '8px' }}>
              3D Graphics Quality (for mobile optimization)
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              {(['low', 'medium', 'high'] as QualitySetting[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQualitySetting(q)}
                  style={{
                    flex: 1,
                    padding: '8px',
                    borderRadius: '8px',
                    border: 'none',
                    fontWeight: 700,
                    textTransform: 'capitalize',
                    cursor: 'pointer',
                    background: qualitySetting === q ? '#43a047' : 'rgba(255,255,255,0.15)',
                    color: '#fff',
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.2)',
              border: '1px solid #ef4444',
              color: '#fecaca',
              padding: '10px 12px',
              borderRadius: '12px',
              fontSize: '13px',
              marginBottom: '14px',
            }}
          >
            {error}
          </div>
        )}

        {/* Player Name */}
        <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>
          Your Name
        </label>
        <input
          type="text"
          maxLength={16}
          placeholder="Enter player name..."
          value={playerName}
          onChange={(e) => setPlayerName(e.target.value)}
          style={{
            width: '100%',
            padding: '12px 14px',
            borderRadius: '12px',
            border: '1px solid rgba(255,255,255,0.22)',
            background: 'rgba(255,255,255,0.1)',
            color: '#fff',
            fontSize: '16px',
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
            padding: '14px',
            borderRadius: '14px',
            border: 'none',
            background: 'linear-gradient(90deg, #43a047, #7cb342)',
            color: '#fff',
            fontSize: '17px',
            fontWeight: 800,
            cursor: isBusy ? 'wait' : 'pointer',
            marginBottom: '18px',
            boxShadow: '0 6px 18px rgba(67, 160, 71, 0.4)',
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
            color: '#94a3b8',
            fontSize: '12px',
          }}
        >
          <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,0.15)' }} />
          <span>OR JOIN WITH CODE</span>
          <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,0.15)' }} />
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
              borderRadius: '12px',
              border: '1px solid rgba(255,255,255,0.22)',
              background: 'rgba(255,255,255,0.1)',
              color: '#fff',
              fontSize: '16px',
              fontWeight: 800,
              letterSpacing: '2px',
              textTransform: 'uppercase',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            disabled={isBusy}
            style={{
              padding: '12px 18px',
              borderRadius: '12px',
              border: 'none',
              background: '#0288d1',
              color: '#fff',
              fontSize: '15px',
              fontWeight: 800,
              cursor: isBusy ? 'wait' : 'pointer',
            }}
          >
            Join
          </button>
        </form>
      </div>
    </div>
  );
};
