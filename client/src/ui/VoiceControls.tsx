import React from 'react';
import { useGameStore } from '../stores/gameStore';
import { voiceManager } from '../networking/voice';

export const VoiceControls: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const isInVoice = useGameStore((s) => s.isInVoice);
  const isMicMuted = useGameStore((s) => s.isMicMuted);
  const voicePeersCount = useGameStore((s) => s.voicePeersCount);
  const voiceError = useGameStore((s) => s.voiceError);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        {!isInVoice ? (
          <button
            type="button"
            onClick={() => voiceManager.joinVoice()}
            style={{
              background: 'linear-gradient(90deg, #00c853, #00e676)',
              border: 'none',
              color: '#0f172a',
              borderRadius: '12px',
              padding: compact ? '7px 11px' : '10px 14px',
              fontSize: compact ? '12px' : '14px',
              fontWeight: 800,
              cursor: 'pointer',
              boxShadow: '0 3px 10px rgba(0, 200, 83, 0.35)',
            }}
          >
            🎙️ Join Voice
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => voiceManager.toggleMute()}
              style={{
                background: isMicMuted ? '#ef5350' : '#0288d1',
                border: '1px solid rgba(255,255,255,0.25)',
                color: '#fff',
                borderRadius: '12px',
                padding: compact ? '7px 10px' : '10px 14px',
                fontSize: compact ? '12px' : '13px',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {isMicMuted ? '🔇 Muted' : '🎙️ Live'}
            </button>
            <button
              type="button"
              onClick={() => voiceManager.leaveVoice()}
              style={{
                background: 'rgba(15, 23, 42, 0.78)',
                border: '1px solid rgba(255,255,255,0.25)',
                color: '#fecaca',
                borderRadius: '12px',
                padding: compact ? '7px 10px' : '10px 12px',
                fontSize: compact ? '12px' : '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Leave ({voicePeersCount})
            </button>
          </>
        )}
      </div>

      {voiceError && (
        <div
          style={{
            background: 'rgba(239, 68, 68, 0.9)',
            color: '#fff',
            fontSize: '11px',
            fontWeight: 700,
            padding: '4px 8px',
            borderRadius: '8px',
          }}
        >
          {voiceError}
        </div>
      )}
    </div>
  );
};
