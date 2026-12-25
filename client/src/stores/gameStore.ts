import { create } from 'zustand';
import {
  GamePhase,
  PlayerState,
  RaftState,
  ObstacleState,
  CheckpointState,
  ConnectionStatus,
} from 'fart-raft-shared/types';
import { RAFT_START_Y } from 'fart-raft-shared/constants';

export type ScreenType = 'home' | 'lobby' | 'game' | 'gameOver';
export type QualitySetting = 'low' | 'medium' | 'high';
export type MobileControlMode = 'wheel' | 'buttons';

interface LocalInputState {
  moveDir: number;
  farting: boolean;
}

interface GameStoreState {
  screen: ScreenType;
  playerName: string;
  roomCode: string;
  roomId: string;
  playerId: string;
  slot: number;
  isHost: boolean;
  players: Record<string, PlayerState>;
  raft: RaftState;
  obstacles: ObstacleState[];
  checkpoints: CheckpointState[];
  phase: GamePhase;
  elapsedTime: number;
  lastCheckpointId: number;
  countdown: number | null;
  isDamaged: boolean;
  connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error';
  error: string | null;
  localInput: LocalInputState;
  qualitySetting: QualitySetting;
  mobileControlMode: MobileControlMode;
  isMutedAudio: boolean;
  isInVoice: boolean;
  isMicMuted: boolean;
  voicePeersCount: number;
  voiceError: string | null;

  setScreen: (screen: ScreenType) => void;
  setPlayerName: (name: string) => void;
  setRoomInfo: (info: {
    roomCode: string;
    roomId: string;
    playerId: string;
    slot: number;
    isHost: boolean;
  }) => void;
  setGameState: (partial: {
    phase?: GamePhase;
    players?: Record<string, PlayerState>;
    raft?: RaftState;
    obstacles?: ObstacleState[];
    checkpoints?: CheckpointState[];
    elapsedTime?: number;
    lastCheckpointId?: number;
    hostId?: string;
    roomCode?: string;
  }) => void;
  setConnectionStatus: (
    status: 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error'
  ) => void;
  setError: (error: string | null) => void;
  setLocalInput: (input: Partial<LocalInputState>) => void;
  setQualitySetting: (quality: QualitySetting) => void;
  setMobileControlMode: (mode: MobileControlMode) => void;
  setCountdown: (count: number | null) => void;
  setIsDamaged: (damaged: boolean) => void;
  setIsMutedAudio: (muted: boolean) => void;
  setVoiceState: (partial: {
    isInVoice?: boolean;
    isMicMuted?: boolean;
    voicePeersCount?: number;
    voiceError?: string | null;
  }) => void;
  resetRoom: () => void;
}

const DEFAULT_RAFT: RaftState = {
  position: { x: 0, y: RAFT_START_Y, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
  velocity: { x: 0, y: 0, z: 0 },
  angularVelocity: { x: 0, y: 0, z: 0 },
};

const isMobileDefault =
  typeof window !== 'undefined' &&
  ('ontouchstart' in window || navigator.maxTouchPoints > 0);

export const useGameStore = create<GameStoreState>((set) => ({
  screen: 'home',
  playerName: localStorage.getItem('fart_raft_name') || '',
  roomCode: '',
  roomId: '',
  playerId: '',
  slot: 0,
  isHost: false,
  players: {},
  raft: { ...DEFAULT_RAFT },
  obstacles: [],
  checkpoints: [],
  phase: GamePhase.LOBBY,
  elapsedTime: 0,
  lastCheckpointId: -1,
  countdown: null,
  isDamaged: false,
  connectionStatus: 'disconnected',
  error: null,
  localInput: { moveDir: 0, farting: false },
  qualitySetting:
    (localStorage.getItem('fart_raft_quality') as QualitySetting) ||
    (isMobileDefault ? 'low' : 'medium'),
  mobileControlMode: (localStorage.getItem('fart_raft_mobile_control') as MobileControlMode) || 'wheel',
  isMutedAudio: false,
  isInVoice: false,
  isMicMuted: false,
  voicePeersCount: 0,
  voiceError: null,

  setScreen: (screen) => set({ screen }),

  setPlayerName: (playerName) => {
    localStorage.setItem('fart_raft_name', playerName);
    set({ playerName });
  },

  setRoomInfo: ({ roomCode, roomId, playerId, slot, isHost }) =>
    set({ roomCode, roomId, playerId, slot, isHost, error: null }),

  setGameState: (partial) =>
    set((state) => {
      const nextPhase = partial.phase ?? state.phase;
      let nextScreen = state.screen;
      if (
        (nextPhase === GamePhase.COUNTDOWN || nextPhase === GamePhase.PLAYING || nextPhase === GamePhase.FAILED) &&
        state.screen === 'lobby'
      ) {
        nextScreen = 'game';
      } else if (nextPhase === GamePhase.FINISHED && state.screen === 'game') {
        nextScreen = 'gameOver';
      } else if (nextPhase === GamePhase.LOBBY && state.screen === 'gameOver') {
        nextScreen = 'lobby';
      }

      const nextIsHost =
        partial.hostId !== undefined ? partial.hostId === state.playerId : state.isHost;

      return {
        ...partial,
        phase: nextPhase,
        screen: nextScreen,
        isHost: nextIsHost,
      };
    }),

  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  setError: (error) => set({ error }),

  setLocalInput: (input) =>
    set((state) => ({
      localInput: { ...state.localInput, ...input },
    })),

  setQualitySetting: (qualitySetting) => {
    localStorage.setItem('fart_raft_quality', qualitySetting);
    set({ qualitySetting });
  },

  setMobileControlMode: (mobileControlMode) => {
    localStorage.setItem('fart_raft_mobile_control', mobileControlMode);
    set({ mobileControlMode });
  },

  setCountdown: (countdown) => set({ countdown }),
  setIsDamaged: (isDamaged) => set({ isDamaged }),
  setIsMutedAudio: (isMutedAudio) => set({ isMutedAudio }),
  setVoiceState: (partial) => set(partial),

  resetRoom: () =>
    set({
      screen: 'home',
      roomCode: '',
      roomId: '',
      playerId: '',
      slot: 0,
      isHost: false,
      players: {},
      raft: { ...DEFAULT_RAFT },
      obstacles: [],
      checkpoints: [],
      phase: GamePhase.LOBBY,
      elapsedTime: 0,
      lastCheckpointId: -1,
      countdown: null,
      isDamaged: false,
      connectionStatus: 'disconnected',
      localInput: { moveDir: 0, farting: false },
    }),
}));
