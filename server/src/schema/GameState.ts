import { Schema, type, MapSchema, ArraySchema } from '@colyseus/schema';

// ============================================================
// Colyseus Schema Classes for Fart Raft Game
// ============================================================

export class Vec3Schema extends Schema {
  @type('float32') x: number = 0;
  @type('float32') y: number = 0;
  @type('float32') z: number = 0;

  set(x: number, y: number, z: number): void {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  copyFrom(v: { x: number; y: number; z: number }): void {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
  }
}

export class QuatSchema extends Schema {
  @type('float32') x: number = 0;
  @type('float32') y: number = 0;
  @type('float32') z: number = 0;
  @type('float32') w: number = 1;

  set(x: number, y: number, z: number, w: number): void {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
  }

  copyFrom(q: { x: number; y: number; z: number; w: number }): void {
    this.x = q.x;
    this.y = q.y;
    this.z = q.z;
    this.w = q.w;
  }
}

export class PlayerSchema extends Schema {
  @type('string') id: string = '';
  @type('string') name: string = '';
  @type('uint8') slot: number = 0;
  @type('string') animal: string = 'frog';
  @type('float32') raftAngle: number = 0;
  @type('boolean') isFarting: boolean = false;
  @type('float32') fartHeat: number = 0;
  @type('string') status: string = 'connected';
  @type('boolean') isHost: boolean = false;
}

export class RaftSchema extends Schema {
  @type(Vec3Schema) position: Vec3Schema = new Vec3Schema();
  @type(QuatSchema) rotation: QuatSchema = new QuatSchema();
  @type(Vec3Schema) velocity: Vec3Schema = new Vec3Schema();
  @type(Vec3Schema) angularVelocity: Vec3Schema = new Vec3Schema();
}

export class CheckpointSchema extends Schema {
  @type('int32') id: number = 0;
  @type(Vec3Schema) position: Vec3Schema = new Vec3Schema();
  @type('boolean') reached: boolean = false;
}

export class ObstacleSchema extends Schema {
  @type('string') id: string = '';
  @type(Vec3Schema) position: Vec3Schema = new Vec3Schema();
  @type(QuatSchema) rotation: QuatSchema = new QuatSchema();
  @type('string') type: string = 'rock';
  @type('float32') phase: number = 0;
}

export class GameStateSchema extends Schema {
  @type('string') phase: string = 'lobby';
  @type({ map: PlayerSchema }) players = new MapSchema<PlayerSchema>();
  @type(RaftSchema) raft: RaftSchema = new RaftSchema();
  @type([CheckpointSchema]) checkpoints = new ArraySchema<CheckpointSchema>();
  @type([ObstacleSchema]) obstacles = new ArraySchema<ObstacleSchema>();
  @type('float32') elapsedTime: number = 0;
  @type('int32') lastCheckpointId: number = -1;
  @type('string') roomCode: string = '';
  @type('string') hostId: string = '';
}
