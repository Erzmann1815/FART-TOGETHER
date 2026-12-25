import React, { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../stores/gameStore';
import { sendInput } from '../networking/client';
import { soundManager } from '../audio/sounds';

export const Controls: React.FC = () => {
  const playerId = useGameStore((s) => s.playerId);
  const players = useGameStore((s) => s.players);
  const localInput = useGameStore((s) => s.localInput);
  const setLocalInput = useGameStore((s) => s.setLocalInput);
  const mobileControlMode = useGameStore((s) => s.mobileControlMode);
  const setMobileControlMode = useGameStore((s) => s.setMobileControlMode);

  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [leftPressed, setLeftPressed] = useState(false);
  const [rightPressed, setRightPressed] = useState(false);

  const wheelRef = useRef<HTMLDivElement>(null);
  const wheelTouchId = useRef<number | null>(null);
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
      if (!keysPressed.current.has(e.code)) {
        keysPressed.current.add(e.code);
        updateFromKeys();
      }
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

  // Send immediately whenever input changes for zero-lag response
  useEffect(() => {
    sendInput(localInput.moveDir, localInput.farting);
  }, [localInput.moveDir, localInput.farting]);

  // 20Hz heartbeat & fart sound trigger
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

  // Sync left/right button state -> moveDir
  useEffect(() => {
    if (!isTouchDevice || mobileControlMode !== 'buttons') return;
    const dir = (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);
    setLocalInput({ moveDir: dir });
  }, [leftPressed, rightPressed, isTouchDevice, mobileControlMode, setLocalInput]);

  // Mobile Steering Wheel handler
  const updateWheelFromTouch = (clientX: number) => {
    if (!wheelRef.current) return;
    const rect = wheelRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const maxDrag = rect.width * 0.55;
    const raw = (clientX - cx) / maxDrag;
    const clamped = Math.max(-1, Math.min(1, raw));
    const smoothDir = Math.abs(clamped) < 0.06 ? 0 : clamped;

    setWheelAngle(smoothDir * 90);
    setLocalInput({ moveDir: smoothDir });
  };

  const resetWheel = () => {
    wheelTouchId.current = null;
    setWheelAngle(0);
    setLocalInput({ moveDir: 0 });
  };

  const findTouchById = (touches: React.TouchList, id: number | null) => {
    if (id === null) return null;
    for (let i = 0; i < touches.length; i++) {
      if (touches[i].identifier === id) return touches[i];
    }
    return null;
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
          {/* Mode Toggle Pill (Wheel vs Left/Right Buttons) */}
          <div
            style={{
              position: 'absolute',
              bottom: 'calc(154px + env(safe-area-inset-bottom, 0px))',
              left: '16px',
              display: 'flex',
              gap: '4px',
              background: 'rgba(15, 23, 42, 0.78)',
              padding: '4px',
              borderRadius: '14px',
              border: '1px solid rgba(255,255,255,0.2)',
              pointerEvents: 'auto',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setLeftPressed(false);
                setRightPressed(false);
                resetWheel();
                setMobileControlMode('wheel');
              }}
              style={{
                padding: '5px 10px',
                borderRadius: '10px',
                border: 'none',
                fontSize: '11px',
                fontWeight: 800,
                cursor: 'pointer',
                background: mobileControlMode === 'wheel' ? '#29b6f6' : 'transparent',
                color: '#fff',
              }}
            >
              🎡 Wheel
            </button>
            <button
              type="button"
              onClick={() => {
                resetWheel();
                setMobileControlMode('buttons');
              }}
              style={{
                padding: '5px 10px',
                borderRadius: '10px',
                border: 'none',
                fontSize: '11px',
                fontWeight: 800,
                cursor: 'pointer',
                background: mobileControlMode === 'buttons' ? '#29b6f6' : 'transparent',
                color: '#fff',
              }}
            >
              ◀▶ Buttons
            </button>
          </div>

          {/* Left Control: Steering Wheel OR Left/Right Buttons */}
          {mobileControlMode === 'wheel' ? (
            <div
              ref={wheelRef}
              onTouchStart={(e) => {
                e.preventDefault();
                soundManager.unlock();
                const t = e.changedTouches[0];
                if (t) {
                  wheelTouchId.current = t.identifier;
                  updateWheelFromTouch(t.clientX);
                }
              }}
              onTouchMove={(e) => {
                e.preventDefault();
                const t = findTouchById(e.touches, wheelTouchId.current) || e.changedTouches[0];
                if (t) updateWheelFromTouch(t.clientX);
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                if (!findTouchById(e.touches, wheelTouchId.current)) {
                  resetWheel();
                }
              }}
              onTouchCancel={(e) => {
                e.preventDefault();
                resetWheel();
              }}
              onContextMenu={(e) => e.preventDefault()}
              style={{
                position: 'absolute',
                bottom: 'calc(18px + env(safe-area-inset-bottom, 0px))',
                left: '16px',
                width: '122px',
                height: '122px',
                borderRadius: '50%',
                border: '11px solid #ffb300',
                background: 'rgba(15, 23, 42, 0.35)',
                boxShadow: '0 6px 20px rgba(0,0,0,0.4), inset 0 0 12px rgba(255,255,255,0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transform: `rotate(${wheelAngle}deg)`,
                transition: wheelTouchId.current === null ? 'transform 0.14s ease-out' : 'none',
                pointerEvents: 'auto',
                touchAction: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                WebkitTouchCallout: 'none',
              }}
            >
              {/* Steering wheel spokes */}
              <div
                style={{
                  position: 'absolute',
                  width: '100%',
                  height: '12px',
                  background: '#ff8f00',
                  borderRadius: '6px',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  width: '12px',
                  height: '50%',
                  bottom: 0,
                  background: '#ff8f00',
                  borderRadius: '6px',
                }}
              />
              {/* Top red center marker */}
              <div
                style={{
                  position: 'absolute',
                  top: '-12px',
                  width: '18px',
                  height: '12px',
                  background: '#ff3d00',
                  borderRadius: '4px',
                }}
              />
              {/* Hub */}
              <div
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  background: '#fff8e1',
                  border: '4px solid #ff6f00',
                  zIndex: 2,
                }}
              />
            </div>
          ) : (
            <div
              style={{
                position: 'absolute',
                bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
                left: '16px',
                display: 'flex',
                gap: '12px',
                pointerEvents: 'auto',
              }}
            >
              <button
                type="button"
                onTouchStart={(e) => {
                  e.preventDefault();
                  soundManager.unlock();
                  setLeftPressed(true);
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  setLeftPressed(false);
                }}
                onTouchCancel={() => setLeftPressed(false)}
                style={{
                  width: '74px',
                  height: '74px',
                  borderRadius: '20px',
                  border: '3px solid #fff',
                  background: leftPressed
                    ? 'linear-gradient(135deg, #0288d1, #29b6f6)'
                    : 'rgba(15, 23, 42, 0.72)',
                  color: '#fff',
                  fontSize: '30px',
                  fontWeight: 900,
                  boxShadow: '0 6px 16px rgba(0,0,0,0.35)',
                  touchAction: 'none',
                  userSelect: 'none',
                }}
              >
                ◀
              </button>
              <button
                type="button"
                onTouchStart={(e) => {
                  e.preventDefault();
                  soundManager.unlock();
                  setRightPressed(true);
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  setRightPressed(false);
                }}
                onTouchCancel={() => setRightPressed(false)}
                style={{
                  width: '74px',
                  height: '74px',
                  borderRadius: '20px',
                  border: '3px solid #fff',
                  background: rightPressed
                    ? 'linear-gradient(135deg, #0288d1, #29b6f6)'
                    : 'rgba(15, 23, 42, 0.72)',
                  color: '#fff',
                  fontSize: '30px',
                  fontWeight: 900,
                  boxShadow: '0 6px 16px rgba(0,0,0,0.35)',
                  touchAction: 'none',
                  userSelect: 'none',
                }}
              >
                ▶
              </button>
            </div>
          )}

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
            onContextMenu={(e) => e.preventDefault()}
            style={{
              position: 'absolute',
              bottom: 'calc(20px + env(safe-area-inset-bottom, 0px))',
              right: '16px',
              width: '104px',
              height: '104px',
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
              fontSize: '17px',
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
              WebkitUserSelect: 'none',
              WebkitTouchCallout: 'none',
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
