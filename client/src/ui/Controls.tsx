import React, { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../stores/gameStore';
import { sendInput } from '../networking/client';
import { soundManager } from '../audio/sounds';

export const Controls: React.FC = () => {
  const playerId = useGameStore((s) => s.playerId);
  const players = useGameStore((s) => s.players);
  const localInput = useGameStore((s) => s.localInput);
  const setLocalInput = useGameStore((s) => s.setLocalInput);

  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const joystickRef = useRef<HTMLDivElement>(null);
  const keysPressed = useRef<Set<string>>(new Set());

  const localPlayer = players[playerId];
  const heat = localPlayer?.fartHeat ?? 0;
  const isOverheated = heat >= 99;

  useEffect(() => {
    const touchCapable =
      'ontouchstart' in window || navigator.maxTouchPoints > 0;
    setIsTouchDevice(touchCapable);
  }, []);

  // Desktop keyboard controls
  useEffect(() => {
    const updateFromKeys = () => {
      const keys = keysPressed.current;
      let moveDir = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) moveDir -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) moveDir += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) moveDir += 0.5;
      if (keys.has('KeyS') || keys.has('ArrowDown')) moveDir -= 0.5;
      moveDir = Math.max(-1, Math.min(1, moveDir));

      const farting = keys.has('Space');
      setLocalInput({ moveDir, farting });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      soundManager.unlock();
      keysPressed.current.add(e.code);
      updateFromKeys();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.code);
      updateFromKeys();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [setLocalInput]);

  // Send input to server at 20Hz while playing & play fart sound locally when active
  useEffect(() => {
    const interval = setInterval(() => {
      const state = useGameStore.getState();
      sendInput(state.localInput.moveDir, state.localInput.farting);
      const me = state.players[state.playerId];
      if (me?.isFarting) {
        soundManager.play('fart', { heat: me.fartHeat });
      }
    }, 50);

    return () => clearInterval(interval);
  }, []);

  // Mobile Virtual Joystick handlers
  const handleJoystickMove = (clientX: number, clientY: number) => {
    if (!joystickRef.current) return;
    const rect = joystickRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = rect.width / 2 - 16;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    setKnobOffset({ x: dx, y: dy });
    const normalizedX = Math.max(-1, Math.min(1, dx / maxRadius));
    setLocalInput({ moveDir: Math.abs(normalizedX) < 0.12 ? 0 : normalizedX });
  };

  const resetJoystick = () => {
    setKnobOffset({ x: 0, y: 0 });
    setLocalInput({ moveDir: 0 });
  };

  return (
    <>
      {/* Desktop key hints */}
      {!isTouchDevice && (
        <div
          style={{
            position: 'fixed',
            bottom: '16px',
            left: '16px',
            background: 'rgba(15, 23, 42, 0.72)',
            color: '#e2e8f0',
            padding: '10px 14px',
            borderRadius: '12px',
            fontSize: '12px',
            pointerEvents: 'none',
            zIndex: 25,
            border: '1px solid rgba(255,255,255,0.14)',
          }}
        >
          <div>
            <strong>A / D</strong> or <strong>← / →</strong>: Move around raft
          </div>
          <div>
            <strong>SPACE</strong>: Hold to Fart! 💨 (Heat: {Math.round(heat)}%)
          </div>
        </div>
      )}

      {/* Mobile Touch Controls */}
      {isTouchDevice && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 30,
          }}
        >
          {/* Left Virtual Joystick */}
          <div
            ref={joystickRef}
            onTouchStart={(e) => {
              e.preventDefault();
              soundManager.unlock();
              const t = e.touches[0];
              if (t) handleJoystickMove(t.clientX, t.clientY);
            }}
            onTouchMove={(e) => {
              e.preventDefault();
              const t = e.touches[0];
              if (t) handleJoystickMove(t.clientX, t.clientY);
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              resetJoystick();
            }}
            style={{
              position: 'absolute',
              bottom: '24px',
              left: '24px',
              width: '128px',
              height: '128px',
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.16)',
              border: '2px solid rgba(255, 255, 255, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'auto',
              touchAction: 'none',
            }}
          >
            <div
              style={{
                width: '50px',
                height: '50px',
                borderRadius: '50%',
                background: 'rgba(255, 255, 255, 0.78)',
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
              }}
            />
          </div>

          {/* Right FART Button */}
          <button
            onTouchStart={(e) => {
              e.preventDefault();
              soundManager.unlock();
              setLocalInput({ farting: true });
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              setLocalInput({ farting: false });
            }}
            onTouchCancel={() => setLocalInput({ farting: false })}
            style={{
              position: 'absolute',
              bottom: '28px',
              right: '24px',
              width: '110px',
              height: '110px',
              borderRadius: '50%',
              border: `5px solid ${
                isOverheated ? '#ff1744' : localInput.farting ? '#cddc39' : '#8bc34a'
              }`,
              background: isOverheated
                ? 'linear-gradient(135deg, #c62828, #e53935)'
                : localInput.farting
                ? 'linear-gradient(135deg, #7cb342, #afb42b)'
                : 'linear-gradient(135deg, #558b2f, #8bc34a)',
              color: '#fff',
              fontSize: '18px',
              fontWeight: 900,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: localInput.farting
                ? '0 0 24px rgba(205, 220, 57, 0.8)'
                : '0 6px 18px rgba(0,0,0,0.4)',
              pointerEvents: 'auto',
              touchAction: 'none',
              userSelect: 'none',
            }}
          >
            <span style={{ fontSize: '26px' }}>{isOverheated ? '🔥' : '💨'}</span>
            <span>{isOverheated ? 'HOT!' : 'FART!'}</span>
          </button>
        </div>
      )}
    </>
  );
};
