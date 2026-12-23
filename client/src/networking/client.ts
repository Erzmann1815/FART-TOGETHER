import * as Colyseus from 'colyseus.js';
import {
  GamePhase,
  PlayerInput,
  PlayerState,
  RaftState,
  ObstacleState,
  CheckpointState,
  ClientMessage,
  ServerMessage,
  ConnectionStatus,
  AnimalType,
  ObstacleType,
  SlotIndex,
} from 'fart-raft-shared/types';
import { useGameStore } from '../stores/gameStore';
import { soundManager } from '../audio/sounds';
import { voiceManager } from './voice';

const SERVER_HTTP_URL =
  import.meta.env.VITE_SERVER_URL ||
  (window.location.hostname === 'localhost'
    ? 'http://localhost:2567'
    : window.location.origin);

const SERVER_WS_URL =
  import.meta.env.VITE_SERVER_WS_URL ||
  SERVER_HTTP_URL.replace(/^http/, 'ws');

let client: Colyseus.Client | null = null;
let currentRoom: Colyseus.Room<any> | null = null;
let inputSeq = 0;

function getClient(): Colyseus.Client {
  if (!client) {
    client = new Colyseus.Client(SERVER_WS_URL);
  }
  return client;
}

function syncRoomState(state: any): void {
  const store = useGameStore.getState();

  const players: Record<string, PlayerState> = {};
  if (state.players) {
    state.players.forEach((p: any, key: string) => {
      players[key] = {
        id: p.id,
        name: p.name,
        slot: p.slot as SlotIndex,
        animal: p.animal as AnimalType,
        raftAngle: p.raftAngle,
        isFarting: p.isFarting,
        fartHeat: p.fartHeat,
        status: p.status as ConnectionStatus,
        isHost: p.isHost,
      };
    });
  }

  const raft: RaftState = state.raft
    ? {
        position: {
          x: state.raft.position?.x ?? 0,
          y: state.raft.position?.y ?? 0.3,
          z: state.raft.position?.z ?? 0,
        },
        rotation: {
          x: state.raft.rotation?.x ?? 0,
          y: state.raft.rotation?.y ?? 0,
          z: state.raft.rotation?.z ?? 0,
          w: state.raft.rotation?.w ?? 1,
        },
        velocity: {
          x: state.raft.velocity?.x ?? 0,
          y: state.raft.velocity?.y ?? 0,
          z: state.raft.velocity?.z ?? 0,
        },
        angularVelocity: {
          x: state.raft.angularVelocity?.x ?? 0,
          y: state.raft.angularVelocity?.y ?? 0,
          z: state.raft.angularVelocity?.z ?? 0,
        },
      }
    : store.raft;

  const obstacles: ObstacleState[] = [];
  if (state.obstacles) {
    state.obstacles.forEach((o: any) => {
      obstacles.push({
        id: o.id,
        position: {
          x: o.position?.x ?? 0,
          y: o.position?.y ?? 0,
          z: o.position?.z ?? 0,
        },
        rotation: {
          x: o.rotation?.x ?? 0,
          y: o.rotation?.y ?? 0,
          z: o.rotation?.z ?? 0,
          w: o.rotation?.w ?? 1,
        },
        type: o.type as ObstacleType,
      });
    });
  }

  const checkpoints: CheckpointState[] = [];
  if (state.checkpoints) {
    state.checkpoints.forEach((cp: any) => {
      checkpoints.push({
        id: cp.id,
        position: {
          x: cp.position?.x ?? 0,
          y: cp.position?.y ?? 0,
          z: cp.position?.z ?? 0,
        },
        reached: Boolean(cp.reached),
      });
    });
  }

  store.setGameState({
    phase: state.phase as GamePhase,
    players,
    raft,
    obstacles,
    checkpoints,
    elapsedTime: state.elapsedTime ?? 0,
    lastCheckpointId: state.lastCheckpointId ?? -1,
    hostId: state.hostId ?? '',
    roomCode: state.roomCode ?? store.roomCode,
  });
}

function attachRoomListeners(room: Colyseus.Room<any>): void {
  const store = useGameStore.getState();
  currentRoom = room;
  voiceManager.bindRoom(room);

  if (room.reconnectionToken) {
    sessionStorage.setItem('fart_raft_reconnection_token', room.reconnectionToken);
  }

  room.onStateChange((state) => {
    syncRoomState(state);
    const localPlayer = state.players?.get(room.sessionId);
    if (localPlayer) {
      useGameStore.getState().setRoomInfo({
        roomCode: state.roomCode || useGameStore.getState().roomCode,
        roomId: room.id,
        playerId: room.sessionId,
        slot: localPlayer.slot,
        isHost: localPlayer.isHost,
      });
    }
  });

  room.onMessage(ServerMessage.COUNTDOWN, (data: { count: number }) => {
    useGameStore.getState().setCountdown(data.count);
    soundManager.play('countdown');
  });

  room.onMessage(ServerMessage.GAME_START, () => {
    useGameStore.getState().setCountdown(null);
    soundManager.play('game_start');
  });

  room.onMessage(ServerMessage.CHECKPOINT_REACHED, () => {
    soundManager.play('checkpoint');
  });

  room.onMessage(ServerMessage.RAFT_DAMAGED, () => {
    useGameStore.getState().setIsDamaged(true);
    soundManager.play('collision');
    soundManager.play('fail');
  });

  room.onMessage(ServerMessage.RESPAWN, () => {
    useGameStore.getState().setIsDamaged(false);
    soundManager.play('splash');
  });

  room.onMessage(ServerMessage.GAME_OVER, () => {
    soundManager.play('finish');
  });

  room.onError((code, message) => {
    console.error('[Colyseus] Room error:', code, message);
    useGameStore.getState().setError(message || `Connection error (${code})`);
    useGameStore.getState().setConnectionStatus('error');
  });

  room.onLeave(async (code) => {
    console.log('[Colyseus] Left room with code:', code);
    // 1000 = normal leave / game in progress kick
    if (code === 1000 || code === 4000) {
      currentRoom = null;
      sessionStorage.removeItem('fart_raft_reconnection_token');
      useGameStore.getState().resetRoom();
      return;
    }

    // Attempt automatic reconnect on unexpected drop
    const token = sessionStorage.getItem('fart_raft_reconnection_token');
    if (token) {
      useGameStore.getState().setConnectionStatus('reconnecting');
      try {
        const reconnected = await getClient().reconnect(token);
        attachRoomListeners(reconnected);
        useGameStore.getState().setConnectionStatus('connected');
        return;
      } catch (err) {
        console.warn('[Colyseus] Reconnect failed:', err);
      }
    }

    currentRoom = null;
    useGameStore.getState().setConnectionStatus('disconnected');
    useGameStore.getState().setError('Disconnected from room.');
  });

  store.setConnectionStatus('connected');
}

export async function createRoom(playerName: string): Promise<string> {
  const store = useGameStore.getState();
  store.setError(null);
  store.setConnectionStatus('connecting');

  try {
    const room = await getClient().create('game_room', { name: playerName.trim() });
    attachRoomListeners(room);
    store.setScreen('lobby');
    return (room.state as any)?.roomCode || '';
  } catch (err: any) {
    const msg = err?.message || 'Could not create room. Is the server running?';
    store.setConnectionStatus('error');
    store.setError(msg);
    throw new Error(msg);
  }
}

export async function joinRoom(roomCode: string, playerName: string): Promise<void> {
  const store = useGameStore.getState();
  const cleanCode = roomCode.trim().toUpperCase();

  if (cleanCode.length !== 6) {
    const msg = 'Room code must be 6 characters.';
    store.setError(msg);
    throw new Error(msg);
  }

  store.setError(null);
  store.setConnectionStatus('connecting');

  try {
    const res = await fetch(`${SERVER_HTTP_URL}/api/rooms`);
    if (!res.ok) {
      throw new Error('Failed to reach game server.');
    }
    const data = await res.json();
    const rooms: Array<{
      roomId: string;
      roomCode: string;
      clients: number;
      maxClients: number;
      locked: boolean;
    }> = data.rooms || [];

    const target = rooms.find(
      (r) => (r.roomCode || '').toUpperCase() === cleanCode
    );

    if (!target) {
      throw new Error('Room not found or expired. Check your 6-character code.');
    }
    if (target.clients >= target.maxClients || target.locked) {
      throw new Error('This room is already full (4/4 players) or in progress.');
    }

    const room = await getClient().joinById(target.roomId, {
      name: playerName.trim(),
    });
    attachRoomListeners(room);
    store.setScreen('lobby');
  } catch (err: any) {
    const msg = err?.message || 'Unable to join room.';
    store.setConnectionStatus('error');
    store.setError(msg);
    throw new Error(msg);
  }
}

export function sendInput(moveDir: number, farting: boolean): void {
  if (!currentRoom) return;
  const payload: PlayerInput = {
    moveDir,
    farting,
    timestamp: Date.now(),
    seq: ++inputSeq,
  };
  currentRoom.send(ClientMessage.PLAYER_INPUT, payload);
}

export function startGame(): void {
  if (!currentRoom) return;
  currentRoom.send(ClientMessage.START_GAME, {});
}

export function leaveRoom(): void {
  voiceManager.cleanupRoom();
  if (currentRoom) {
    sessionStorage.removeItem('fart_raft_reconnection_token');
    currentRoom.leave(true);
    currentRoom = null;
  }
  useGameStore.getState().resetRoom();
}

export function getActiveRoom(): Colyseus.Room<any> | null {
  return currentRoom;
}
