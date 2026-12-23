import { Room, Client } from 'colyseus';
import {
  GameStateSchema,
  PlayerSchema,
  RaftSchema,
  CheckpointSchema,
  ObstacleSchema,
  Vec3Schema,
  QuatSchema,
} from '../schema/GameState';
import { RaftPhysics, FartInput, ObstacleBounds } from '../physics/RaftPhysics';
import {
  GamePhase,
  ConnectionStatus,
  AnimalType,
  ObstacleType,
  ClientMessage,
  ServerMessage,
  PlayerInput,
  VoiceSignalPayload,
} from 'fart-raft-shared';
import {
  MAX_PLAYERS,
  TICK_RATE,
  RAFT_RADIUS,
  RAFT_START_Y,
  FART_HEAT_RATE,
  FART_COOL_RATE,
  FART_MAX_HEAT,
  FART_OVERHEAT_DURATION,
  CHARACTER_MOVE_SPEED,
  COUNTDOWN_SECONDS,
  RECONNECT_GRACE_PERIOD,
  ROOM_IDLE_TIMEOUT,
  DEFAULT_SLOT_ANGLES,
  SLOT_ANIMALS,
  RIVER_WIDTH,
  getPlayerSector,
  getRiverCenterX,
} from 'fart-raft-shared';

// ============================================================
// GameRoom – Full Colyseus Room implementation
// ============================================================

/** Per-player server-side bookkeeping (not synced) */
interface PlayerMeta {
  sessionId: string;
  slot: number;
  lastInput: PlayerInput | null;
  overheatTimer: number;        // seconds remaining in overheat lockout
  reconnectTimer: NodeJS.Timeout | null;
}

/** Obstacle definition used to build the course */
interface ObstacleDef {
  id: string;
  x: number;
  y: number;
  z: number;
  type: ObstacleType;
  halfWidth: number;
  halfDepth: number;
  radius: number;
  // Animation params (for moving obstacles)
  animAxis: 'x' | 'z' | 'rotY';
  animAmplitude: number;
  animSpeed: number;
  animPhase: number;
}

// ============================================================
// Room code generator
// ============================================================
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I,O,0,1 for clarity
function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export class GameRoom extends Room<GameStateSchema> {
  // ----- Server-side only state -----
  private playerMeta: Map<string, PlayerMeta> = new Map();
  private voicePeers: Set<string> = new Set();
  private physics!: RaftPhysics;
  private obstacleDefs: ObstacleDef[] = [];
  private countdownRemaining: number = 0;
  private respawnCooldown: number = 0;
  private damageCount: number = 0;

  // Finish z coordinate
  private readonly FINISH_Z = -500;

  // ================================================================
  //  onCreate
  // ================================================================
  onCreate(_options: any): void {
    const state = new GameStateSchema();
    state.phase = GamePhase.LOBBY;
    state.roomCode = generateRoomCode();
    state.raft = new RaftSchema();
    state.raft.position.set(0, RAFT_START_Y, 0);
    state.raft.rotation.set(0, 0, 0, 1);
    this.setState(state);
    this.setMetadata({ roomCode: state.roomCode });

    this.physics = new RaftPhysics();

    // Max clients
    this.maxClients = MAX_PLAYERS;

    // Auto-dispose after idle timeout
    this.autoDispose = true;

    // Build the obstacle course
    this.buildCourse();

    // Register message handlers
    this.onMessage(ClientMessage.PLAYER_INPUT, (client, data: PlayerInput) => {
      this.handlePlayerInput(client, data);
    });

    this.onMessage(ClientMessage.START_GAME, (client, _data) => {
      this.handleStartGame(client);
    });

    this.onMessage(ClientMessage.VOICE_JOIN, (client) => {
      this.voicePeers.add(client.sessionId);
      const existingPeers = Array.from(this.voicePeers).filter((id) => id !== client.sessionId);
      client.send(ServerMessage.VOICE_PEERS, { peers: existingPeers });
    });

    this.onMessage(ClientMessage.VOICE_LEAVE, (client) => {
      if (this.voicePeers.delete(client.sessionId)) {
        this.broadcast(ServerMessage.VOICE_LEFT, { peerId: client.sessionId }, { except: client });
      }
    });

    this.onMessage(ClientMessage.VOICE_SIGNAL, (client, data: VoiceSignalPayload) => {
      if (!data || !data.targetId || !data.signal) return;
      const target = this.clients.find((c) => c.sessionId === data.targetId);
      if (target) {
        target.send(ServerMessage.VOICE_SIGNAL, {
          fromId: client.sessionId,
          signal: data.signal,
        });
      }
    });

    // Simulation loop at 20 Hz (50ms)
    this.setSimulationInterval((dt) => this.gameLoop(dt), 1000 / TICK_RATE);

    this.clock.start();

    console.log(`[GameRoom] Created room ${state.roomCode}`);
  }

  // ================================================================
  //  onJoin
  // ================================================================
  onJoin(client: Client, options: any): void {
    const state = this.state;

    // Block joins if game already in progress
    if (state.phase !== GamePhase.LOBBY) {
      // Check if this is a reconnecting player
      const existing = state.players.get(client.sessionId);
      if (!existing) {
        client.leave(1000);  // code for game_in_progress
        return;
      }
    }

    // Find available slot
    const usedSlots = new Set<number>();
    state.players.forEach((p) => usedSlots.add(p.slot));

    let slot = -1;
    for (let i = 0; i < MAX_PLAYERS; i++) {
      if (!usedSlots.has(i)) { slot = i; break; }
    }
    if (slot === -1) {
      client.leave(1001); // code for room_full
      return;
    }

    // Create player schema
    const player = new PlayerSchema();
    player.id = client.sessionId;
    player.name = (options && options.name) ? String(options.name).substring(0, 16) : `Player${slot + 1}`;
    player.slot = slot;
    player.animal = SLOT_ANIMALS[slot] || AnimalType.FROG;
    player.raftAngle = DEFAULT_SLOT_ANGLES[slot] || 0;
    player.isFarting = false;
    player.fartHeat = 0;
    player.status = ConnectionStatus.CONNECTED;
    player.isHost = false;

    state.players.set(client.sessionId, player);

    // Store server-side meta
    this.playerMeta.set(client.sessionId, {
      sessionId: client.sessionId,
      slot,
      lastInput: null,
      overheatTimer: 0,
      reconnectTimer: null,
    });

    // Assign host if none
    if (!state.hostId || !state.players.has(state.hostId)) {
      state.hostId = client.sessionId;
      player.isHost = true;
    }

    this.rebalancePlayerAngles();

    this.broadcast(ServerMessage.PLAYER_JOINED, {
      playerId: client.sessionId,
      name: player.name,
      slot,
      animal: player.animal,
    });

    console.log(`[GameRoom] ${player.name} joined slot ${slot} (session: ${client.sessionId})`);
  }

  /** Return all players sorted by slot so sector assignments are deterministic */
  private getOrderedPlayers(): PlayerSchema[] {
    const list: PlayerSchema[] = [];
    this.state.players.forEach((p) => list.push(p));
    list.sort((a, b) => a.slot - b.slot);
    return list;
  }

  /** Position players evenly around the raft (2->180°, 3->120°, 4->90°) */
  private rebalancePlayerAngles(): void {
    const ordered = this.getOrderedPlayers();
    const count = ordered.length;
    ordered.forEach((p, idx) => {
      p.raftAngle = getPlayerSector(idx, count).baseAngle;
    });
  }

  // ================================================================
  //  onLeave
  // ================================================================
  async onLeave(client: Client, consented: boolean): Promise<void> {
    const state = this.state;
    const player = state.players.get(client.sessionId);
    if (!player) return;

    player.status = ConnectionStatus.DISCONNECTED;

    // If the game is in progress, allow reconnection
    if (!consented && (state.phase === GamePhase.PLAYING || state.phase === GamePhase.COUNTDOWN)) {
      player.status = ConnectionStatus.RECONNECTING;

      try {
        // Allow reconnection within grace period
        await this.allowReconnection(client, RECONNECT_GRACE_PERIOD);
        // Player reconnected!
        player.status = ConnectionStatus.CONNECTED;
        console.log(`[GameRoom] ${player.name} reconnected`);
        return;
      } catch {
        // Reconnection timed out – remove the player
        console.log(`[GameRoom] ${player.name} reconnection timed out`);
      }
    }

    // Remove player
    this.removePlayer(client.sessionId);
  }

  private removePlayer(sessionId: string): void {
    const state = this.state;
    const player = state.players.get(sessionId);
    if (!player) return;

    const name = player.name;
    state.players.delete(sessionId);
    this.playerMeta.delete(sessionId);
    if (this.voicePeers.delete(sessionId)) {
      this.broadcast(ServerMessage.VOICE_LEFT, { peerId: sessionId });
    }

    this.broadcast(ServerMessage.PLAYER_LEFT, { playerId: sessionId, name });

    // Reassign host if needed
    if (state.hostId === sessionId) {
      state.hostId = '';
      let first = true;
      state.players.forEach((p, id) => {
        if (first) {
          state.hostId = id;
          p.isHost = true;
          first = false;
        } else {
          p.isHost = false;
        }
      });
    }

    // If no players left during lobby, room will auto-dispose
    if (state.players.size === 0 && state.phase === GamePhase.PLAYING) {
      state.phase = GamePhase.FAILED;
    } else if (state.phase === GamePhase.LOBBY) {
      this.rebalancePlayerAngles();
    }

    console.log(`[GameRoom] ${name} removed`);
  }

  // ================================================================
  //  Message handlers
  // ================================================================
  private handlePlayerInput(client: Client, data: PlayerInput): void {
    const meta = this.playerMeta.get(client.sessionId);
    if (!meta) return;
    meta.lastInput = data;
  }

  private handleStartGame(client: Client): void {
    const state = this.state;
    if (state.phase !== GamePhase.LOBBY) return;
    if (state.hostId !== client.sessionId) return; // only host can start

    // Start countdown
    state.phase = GamePhase.COUNTDOWN;
    this.countdownRemaining = COUNTDOWN_SECONDS;

    this.broadcast(ServerMessage.COUNTDOWN, { seconds: COUNTDOWN_SECONDS });
    console.log(`[GameRoom] Countdown started`);
  }

  // ================================================================
  //  Game loop (called at 20 Hz)
  // ================================================================
  private gameLoop(deltaMs: number): void {
    const dt = deltaMs / 1000; // convert to seconds
    const state = this.state;

    // --- COUNTDOWN ---
    if (state.phase === GamePhase.COUNTDOWN) {
      this.countdownRemaining -= dt;
      if (this.countdownRemaining <= 0) {
        state.phase = GamePhase.PLAYING;
        state.elapsedTime = 0;
        this.damageCount = 0;
        // Reset raft position
        state.raft.position.set(0, RAFT_START_Y, 0);
        state.raft.velocity.set(0, 0, 0);
        state.raft.angularVelocity.set(0, 0, 0);
        state.raft.rotation.set(0, 0, 0, 1);
        this.physics.setRespawnPoint(0, RAFT_START_Y, 0);
        this.rebalancePlayerAngles();
        this.broadcast(ServerMessage.GAME_START, {});
        console.log(`[GameRoom] Game started!`);
      }
      return;
    }

    // --- PLAYING ---
    if (state.phase !== GamePhase.PLAYING) return;

    state.elapsedTime += dt;

    // Respawn cooldown
    if (this.respawnCooldown > 0) {
      this.respawnCooldown -= dt;
      if (this.respawnCooldown <= 0) {
        this.respawnCooldown = 0;
        this.physics.respawn(state.raft);
        this.broadcast(ServerMessage.RESPAWN, {});
      }
      return; // skip physics while respawning
    }

    // 1. Process player inputs & fart heat
    const fartInputs: FartInput[] = [];
    const orderedPlayers = this.getOrderedPlayers();
    const playerCount = orderedPlayers.length;

    orderedPlayers.forEach((player, playerIndex) => {
      const sessionId = player.id;
      if (player.status !== ConnectionStatus.CONNECTED) return;

      const meta = this.playerMeta.get(sessionId);
      if (!meta) return;

      const input = meta.lastInput;

      // Movement locked to the player's sector:
      // 2 players -> 180° each (opposite), 3 players -> 120° each, 4 players -> 90° each
      if (input && input.moveDir !== 0) {
        const { baseAngle, halfSpan } = getPlayerSector(playerIndex, playerCount);
        const minAngle = baseAngle - halfSpan;
        const maxAngle = baseAngle + halfSpan;
        player.raftAngle = Math.max(
          minAngle,
          Math.min(maxAngle, player.raftAngle + input.moveDir * CHARACTER_MOVE_SPEED * dt)
        );
      }

      // Overheat lockout
      if (meta.overheatTimer > 0) {
        meta.overheatTimer -= dt;
        player.isFarting = false;
        player.fartHeat = Math.max(0, player.fartHeat - FART_COOL_RATE * dt);
        fartInputs.push({ raftAngle: player.raftAngle, isFarting: false });
        return;
      }

      // Farting
      const wantsFart = input ? input.farting : false;
      if (wantsFart && player.fartHeat < FART_MAX_HEAT) {
        player.isFarting = true;
        player.fartHeat += FART_HEAT_RATE * dt;

        if (player.fartHeat >= FART_MAX_HEAT) {
          player.fartHeat = FART_MAX_HEAT;
          meta.overheatTimer = FART_OVERHEAT_DURATION;
          player.isFarting = false;
        }
      } else {
        player.isFarting = false;
        player.fartHeat = Math.max(0, player.fartHeat - FART_COOL_RATE * dt);
      }

      fartInputs.push({
        raftAngle: player.raftAngle,
        isFarting: player.isFarting,
      });
    });

    // 2. Animate obstacles & build collision bounds
    const obstacleBounds: ObstacleBounds[] = [];
    for (let i = 0; i < this.obstacleDefs.length; i++) {
      const def = this.obstacleDefs[i];
      const schema = state.obstacles[i];
      if (!schema) continue;

      // Skip obstacles far from the raft (simple culling)
      const dz = Math.abs(def.z - state.raft.position.z);
      if (dz > 60) {
        // Still set static position for schema sync, but skip collision
        schema.position.set(def.x, def.y, def.z);
        continue;
      }

      // Animate
      let ax = def.x;
      let az = def.z;
      let rotY = 0;
      const t = state.elapsedTime;

      if (def.animAmplitude > 0) {
        const wave = Math.sin(t * def.animSpeed + def.animPhase) * def.animAmplitude;
        if (def.animAxis === 'x') {
          ax += wave;
        } else if (def.animAxis === 'z') {
          az += wave;
        } else if (def.animAxis === 'rotY') {
          rotY = wave;
        }
      }

      schema.position.set(ax, def.y, az);

      // Rotation as quaternion (Y-axis rotation)
      if (rotY !== 0) {
        const sinH = Math.sin(rotY * 0.5);
        const cosH = Math.cos(rotY * 0.5);
        schema.rotation.set(0, sinH, 0, cosH);
      } else {
        schema.rotation.set(0, 0, 0, 1);
      }

      schema.phase = t * def.animSpeed + def.animPhase;

      obstacleBounds.push({
        id: def.id,
        x: ax,
        z: az,
        halfWidth: def.halfWidth,
        halfDepth: def.halfDepth,
        radius: def.radius,
        type: def.type,
      });
    }

    // 3. Physics step
    const damaged = this.physics.step(state.raft, fartInputs, obstacleBounds, dt);

    if (damaged) {
      this.damageCount++;
      this.broadcast(ServerMessage.RAFT_DAMAGED, { count: this.damageCount });

      // Respawn at last checkpoint after a delay
      this.respawnCooldown = 1.5; // seconds
    }

    // 4. Checkpoint progress
    for (let i = 0; i < state.checkpoints.length; i++) {
      const cp = state.checkpoints[i];
      if (!cp || cp.reached) continue;

      // Check if raft passed the checkpoint z
      if (state.raft.position.z <= cp.position.z) {
        cp.reached = true;
        state.lastCheckpointId = cp.id;
        this.physics.setRespawnPoint(getRiverCenterX(cp.position.z), RAFT_START_Y, cp.position.z);
        this.broadcast(ServerMessage.CHECKPOINT_REACHED, { id: cp.id, z: cp.position.z });
        console.log(`[GameRoom] Checkpoint ${cp.id} reached at z=${cp.position.z}`);
      }
    }

    // 5. Finish line
    if (state.raft.position.z <= this.FINISH_Z) {
      state.phase = GamePhase.FINISHED;
      this.broadcast(ServerMessage.GAME_OVER, {
        result: 'win',
        time: state.elapsedTime,
        damages: this.damageCount,
      });
      console.log(`[GameRoom] Game finished in ${state.elapsedTime.toFixed(1)}s!`);
    }
  }

  // ================================================================
  //  Build obstacle course
  // ================================================================
  private buildCourse(): void {
    const state = this.state;
    this.obstacleDefs = [];

    // ----- Checkpoints -----
    const checkpointZs = [-60, -130, -210, -290, -370, -440, -500];
    for (let i = 0; i < checkpointZs.length; i++) {
      const cp = new CheckpointSchema();
      cp.id = i;
      cp.position = new Vec3Schema();
      cp.position.set(getRiverCenterX(checkpointZs[i]), 0, checkpointZs[i]);
      cp.reached = false;
      state.checkpoints.push(cp);
    }

    let obstacleId = 0;
    const addObstacle = (def: Omit<ObstacleDef, 'id'>): void => {
      const id = `obs_${obstacleId++}`;
      // Offset X by the curved river centerline at def.z
      const cx = getRiverCenterX(def.z);
      const worldX = def.x + cx;
      this.obstacleDefs.push({ ...def, x: worldX, id });

      const schema = new ObstacleSchema();
      schema.id = id;
      schema.type = def.type;
      schema.position = new Vec3Schema();
      schema.position.set(worldX, def.y, def.z);
      schema.rotation = new QuatSchema();
      schema.phase = 0;
      state.obstacles.push(schema);
    };

    // ===== SECTION 1: z=0 to -50 (Tutorial – gentle bends + first side thorns) =====
    addObstacle({ x: 3.5, y: 0, z: -22, type: ObstacleType.ROCK, halfWidth: 0, halfDepth: 0, radius: 1.2, animAxis: 'x', animAmplitude: 0, animSpeed: 0, animPhase: 0 });
    addObstacle({ x: -7.2, y: 0, z: -34, type: ObstacleType.SPIKED_WALL, halfWidth: 1.1, halfDepth: 2.2, radius: 0, animAxis: 'x', animAmplitude: 0, animSpeed: 0, animPhase: 0 });
    addObstacle({ x: 7.2, y: 0, z: -42, type: ObstacleType.SPIKED_WALL, halfWidth: 1.1, halfDepth: 2.2, radius: 0, animAxis: 'x', animAmplitude: 0, animSpeed: 0, animPhase: 0 });

    // ===== SECTION 2: z=-50 to -120 (Mix of few rocks & side thorns along bends) =====
    const rockPositions: [number, number, number][] = [
      [-2.5, 0, -58], [3.0, 0, -76], [-1.5, 0, -96], [2.5, 0, -112],
    ];
    for (const [rx, ry, rz] of rockPositions) {
      addObstacle({ x: rx, y: ry, z: rz, type: ObstacleType.ROCK, halfWidth: 0, halfDepth: 0, radius: 1.25, animAxis: 'x', animAmplitude: 0, animSpeed: 0, animPhase: 0 });
    }
    const sideThornSpots: Array<{ side: -1 | 1; z: number }> = [
      { side: 1, z: -55 },
      { side: -1, z: -68 },
      { side: 1, z: -84 },
      { side: -1, z: -102 },
    ];
    for (const spot of sideThornSpots) {
      addObstacle({
        x: spot.side * 7.2, y: 0, z: spot.z,
        type: ObstacleType.SPIKED_WALL,
        halfWidth: 1.1, halfDepth: 2.4, radius: 0,
        animAxis: 'x', animAmplitude: 0, animSpeed: 0, animPhase: 0,
      });
    }

    // ===== SECTION 3: z=-120 to -200 (Spiked walls narrowing) =====
    const wallZPositions = [-125, -140, -155, -170, -185, -195];
    const wallNarrowing = [6.5, 6.0, 5.5, 5.0, 4.5, 4.0]; // half gap
    for (let i = 0; i < wallZPositions.length; i++) {
      const wz = wallZPositions[i];
      const halfGap = wallNarrowing[i];
      const wallHalfWidth = 1.5;
      // Left wall
      addObstacle({
        x: -halfGap - wallHalfWidth, y: 0, z: wz,
        type: ObstacleType.SPIKED_WALL,
        halfWidth: wallHalfWidth, halfDepth: 1.0, radius: 0,
        animAxis: 'x', animAmplitude: 0, animSpeed: 0, animPhase: 0,
      });
      // Right wall
      addObstacle({
        x: halfGap + wallHalfWidth, y: 0, z: wz,
        type: ObstacleType.SPIKED_WALL,
        halfWidth: wallHalfWidth, halfDepth: 1.0, radius: 0,
        animAxis: 'x', animAmplitude: 0, animSpeed: 0, animPhase: 0,
      });
    }

    // ===== SECTION 4: z=-200 to -280 (Moving gates) =====
    const gateZPositions = [-210, -225, -240, -255, -270];
    for (let i = 0; i < gateZPositions.length; i++) {
      const gz = gateZPositions[i];
      const phase = i * 1.2; // stagger phases
      const amp = 3.0 + (i % 2) * 1.5;
      // Left gate post
      addObstacle({
        x: -2, y: 0, z: gz,
        type: ObstacleType.MOVING_GATE,
        halfWidth: 2.5, halfDepth: 0.8, radius: 0,
        animAxis: 'x', animAmplitude: amp, animSpeed: 1.5, animPhase: phase,
      });
      // Right gate post (moves opposite)
      addObstacle({
        x: 2, y: 0, z: gz,
        type: ObstacleType.MOVING_GATE,
        halfWidth: 2.5, halfDepth: 0.8, radius: 0,
        animAxis: 'x', animAmplitude: -amp, animSpeed: 1.5, animPhase: phase,
      });
    }

    // ===== SECTION 5: z=-280 to -360 (Swinging spiked logs) =====
    const logZPositions = [-285, -300, -315, -330, -345, -355];
    for (let i = 0; i < logZPositions.length; i++) {
      const lz = logZPositions[i];
      const side = (i % 2 === 0) ? -3 : 3;
      const amp = 5.0 + (i % 3) * 1.0;
      addObstacle({
        x: side, y: 0, z: lz,
        type: ObstacleType.SWINGING_LOG,
        halfWidth: 0, halfDepth: 0, radius: 1.0,
        animAxis: 'x', animAmplitude: amp, animSpeed: 2.0, animPhase: i * 0.8,
      });
    }

    // ===== SECTION 6: z=-360 to -430 (Rotating obstacles) =====
    const rotZPositions = [-370, -385, -400, -415, -425];
    for (let i = 0; i < rotZPositions.length; i++) {
      const rz = rotZPositions[i];
      // Large rotating blade in the center or offset
      const xOff = (i % 2 === 0) ? 0 : ((i % 4 === 1) ? 3 : -3);
      addObstacle({
        x: xOff, y: 0, z: rz,
        type: ObstacleType.ROTATING_BLADE,
        halfWidth: 3.0, halfDepth: 0.6, radius: 0,
        animAxis: 'rotY', animAmplitude: Math.PI, animSpeed: 1.8 + i * 0.2, animPhase: i * 0.5,
      });
    }

    // ===== SECTION 7: z=-430 to -500 (Final gauntlet – mixed) =====
    // Rocks
    addObstacle({ x: -5, y: 0, z: -435, type: ObstacleType.ROCK, halfWidth: 0, halfDepth: 0, radius: 1.5, animAxis: 'x', animAmplitude: 0, animSpeed: 0, animPhase: 0 });
    addObstacle({ x: 4, y: 0, z: -442, type: ObstacleType.ROCK, halfWidth: 0, halfDepth: 0, radius: 1.2, animAxis: 'x', animAmplitude: 0, animSpeed: 0, animPhase: 0 });

    // Narrowing spiked walls
    addObstacle({ x: -5.0, y: 0, z: -450, type: ObstacleType.SPIKED_WALL, halfWidth: 1.5, halfDepth: 1.0, radius: 0, animAxis: 'x', animAmplitude: 0, animSpeed: 0, animPhase: 0 });
    addObstacle({ x: 5.0, y: 0, z: -450, type: ObstacleType.SPIKED_WALL, halfWidth: 1.5, halfDepth: 1.0, radius: 0, animAxis: 'x', animAmplitude: 0, animSpeed: 0, animPhase: 0 });

    // Moving gate
    addObstacle({ x: -1, y: 0, z: -460, type: ObstacleType.MOVING_GATE, halfWidth: 2.0, halfDepth: 0.8, radius: 0, animAxis: 'x', animAmplitude: 3.5, animSpeed: 2.0, animPhase: 0 });
    addObstacle({ x: 1, y: 0, z: -460, type: ObstacleType.MOVING_GATE, halfWidth: 2.0, halfDepth: 0.8, radius: 0, animAxis: 'x', animAmplitude: -3.5, animSpeed: 2.0, animPhase: 0 });

    // Swinging logs
    addObstacle({ x: -3, y: 0, z: -472, type: ObstacleType.SWINGING_LOG, halfWidth: 0, halfDepth: 0, radius: 1.0, animAxis: 'x', animAmplitude: 5.0, animSpeed: 2.5, animPhase: 0 });
    addObstacle({ x: 3, y: 0, z: -480, type: ObstacleType.SWINGING_LOG, halfWidth: 0, halfDepth: 0, radius: 1.0, animAxis: 'x', animAmplitude: 4.5, animSpeed: 2.5, animPhase: 1.5 });

    // Rotating blade
    addObstacle({ x: 0, y: 0, z: -490, type: ObstacleType.ROTATING_BLADE, halfWidth: 3.5, halfDepth: 0.6, radius: 0, animAxis: 'rotY', animAmplitude: Math.PI, animSpeed: 2.5, animPhase: 0 });

    console.log(`[GameRoom] Built course with ${this.obstacleDefs.length} obstacles and ${state.checkpoints.length} checkpoints`);
  }

  // ================================================================
  //  Dispose
  // ================================================================
  onDispose(): void {
    console.log(`[GameRoom] Room ${this.state.roomCode} disposed`);
  }
}
