// ============================================================
// Shared Types for Fart Raft Game
// ============================================================

/** Unique six-character room code */
export type RoomCode = string;

/** Player slot index (0-3) */
export type SlotIndex = 0 | 1 | 2 | 3;

/** Game phases */
export enum GamePhase {
  LOBBY = 'lobby',
  COUNTDOWN = 'countdown',
  PLAYING = 'playing',
  FINISHED = 'finished',
  FAILED = 'failed',
}

/** Player connection status */
export enum ConnectionStatus {
  CONNECTED = 'connected',
  DISCONNECTED = 'disconnected',
  RECONNECTING = 'reconnecting',
}

/** Animal character types */
export enum AnimalType {
  FROG = 'frog',
  PIG = 'pig',
  DUCK = 'duck',
  CAT = 'cat',
}

/** 3D Vector */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Quaternion rotation */
export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

/** Player input sent from client to server */
export interface PlayerInput {
  /** Movement direction around the raft rim (-1 to 1, left/right) */
  moveDir: number;
  /** Whether the fart button is pressed */
  farting: boolean;
  /** Timestamp for lag compensation */
  timestamp: number;
  /** Sequence number for client-side prediction */
  seq: number;
}

/** Serialized player state */
export interface PlayerState {
  id: string;
  name: string;
  slot: SlotIndex;
  animal: AnimalType;
  /** Angle around the raft rim (radians, 0 = front) */
  raftAngle: number;
  /** Whether currently farting */
  isFarting: boolean;
  /** Fart heat level 0-100 (overheats at 100) */
  fartHeat: number;
  /** Connection status */
  status: ConnectionStatus;
  /** Whether this player is the room host */
  isHost: boolean;
}

/** Serialized raft state */
export interface RaftState {
  position: Vec3;
  rotation: Quat;
  velocity: Vec3;
  angularVelocity: Vec3;
}

/** Checkpoint data */
export interface CheckpointState {
  id: number;
  position: Vec3;
  reached: boolean;
}

/** Moving obstacle state */
export interface ObstacleState {
  id: string;
  position: Vec3;
  rotation: Quat;
  /** Type of obstacle for rendering */
  type: ObstacleType;
}

export enum ObstacleType {
  ROCK = 'rock',
  SPIKED_WALL = 'spiked_wall',
  MOVING_GATE = 'moving_gate',
  SWINGING_LOG = 'swinging_log',
  ROTATING_BLADE = 'rotating_blade',
}

/** Full game state sent over network */
export interface GameState {
  phase: GamePhase;
  players: Record<string, PlayerState>;
  raft: RaftState;
  checkpoints: CheckpointState[];
  obstacles: ObstacleState[];
  elapsedTime: number;
  lastCheckpointId: number;
  roomCode: string;
  hostId: string;
}

/** Room creation response */
export interface CreateRoomResponse {
  roomCode: string;
  roomId: string;
}

/** Room join response */
export interface JoinRoomResponse {
  roomId: string;
  playerId: string;
  slot: SlotIndex;
}

/** Server message types */
export enum ServerMessage {
  GAME_START = 'game_start',
  GAME_OVER = 'game_over',
  CHECKPOINT_REACHED = 'checkpoint_reached',
  RAFT_DAMAGED = 'raft_damaged',
  PLAYER_JOINED = 'player_joined',
  PLAYER_LEFT = 'player_left',
  RESPAWN = 'respawn',
  COUNTDOWN = 'countdown',
  VOICE_PEERS = 'voice_peers',
  VOICE_SIGNAL = 'voice_signal',
  VOICE_LEFT = 'voice_left',
}

/** Client message types */
export enum ClientMessage {
  PLAYER_INPUT = 'player_input',
  START_GAME = 'start_game',
  VOICE_JOIN = 'voice_join',
  VOICE_LEAVE = 'voice_leave',
  VOICE_SIGNAL = 'voice_signal',
}

export interface VoiceSignalPayload {
  targetId: string;
  signal: {
    type: 'offer' | 'answer' | 'candidate';
    sdp?: string;
    candidate?: any;
  };
}

/** Voice chat state */
export interface VoiceChatState {
  isInVoice: boolean;
  isMuted: boolean;
  peerId: string;
}

/** Error codes */
export enum ErrorCode {
  ROOM_FULL = 'room_full',
  ROOM_NOT_FOUND = 'room_not_found',
  INVALID_CODE = 'invalid_code',
  GAME_IN_PROGRESS = 'game_in_progress',
  NOT_HOST = 'not_host',
  MIN_PLAYERS = 'min_players',
}
