import {
  RAFT_MASS,
  WATER_DRAG,
  ANGULAR_DRAG,
  FART_FORCE,
  RIVER_WIDTH,
  RAFT_RADIUS,
  RAFT_START_Y,
  CHARACTER_RAFT_OFFSET,
  getRiverCenterX,
  ObstacleType,
} from 'fart-raft-shared';
import { RaftSchema, Vec3Schema, ObstacleSchema } from '../schema/GameState';

// ============================================================
// Server-Side Raft Physics (lightweight, no Rapier)
// ============================================================

export interface FartInput {
  raftAngle: number;   // radians around the raft rim
  isFarting: boolean;
}

export interface CollisionResult {
  collided: boolean;
  penetration: number;
  normalX: number;
  normalZ: number;
}

/** Obstacle bounding info for collision detection */
export interface ObstacleBounds {
  id: string;
  x: number;
  z: number;
  halfWidth: number;
  halfDepth: number;
  radius: number;       // used for cylindrical obstacles
  type: string;
}

// ----- Helper math -----

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lengthXZ(x: number, z: number): number {
  return Math.sqrt(x * x + z * z);
}

// ============================================================
// RaftPhysics class
// ============================================================

export class RaftPhysics {
  // Last-checkpoint position for respawning
  private respawnX: number = 0;
  private respawnZ: number = 0;
  private respawnY: number = RAFT_START_Y;

  /** Update the respawn point (called when a checkpoint is reached) */
  setRespawnPoint(x: number, y: number, z: number): void {
    this.respawnX = x;
    this.respawnY = y;
    this.respawnZ = z;
  }

  /** Respawn the raft at the last checkpoint */
  respawn(raft: RaftSchema): void {
    raft.position.set(this.respawnX, this.respawnY, this.respawnZ);
    raft.velocity.set(0, 0, 0);
    raft.angularVelocity.set(0, 0, 0);
    raft.rotation.set(0, 0, 0, 1);
  }

  /**
   * Run one physics step.
   *
   * @param raft           - The raft schema to mutate
   * @param fartInputs     - Per-player fart data for this tick
   * @param obstacleBounds - Collision volumes for all obstacles
   * @param dt             - Delta time in seconds
   * @returns true if the raft was damaged (collision that requires respawn)
   */
  step(
    raft: RaftSchema,
    fartInputs: FartInput[],
    obstacleBounds: ObstacleBounds[],
    dt: number,
  ): boolean {
    // --- 1. Accumulate fart forces ---
    let forceX = 0;
    let forceZ = 0;
    let torqueY = 0;

    for (const input of fartInputs) {
      if (!input.isFarting) continue;

      // Player sits at `raftAngle` on the rim.
      // The fart pushes the raft AWAY from the player (outward from that angle
      // means the thrust goes in the opposite direction).
      //
      // Player position on rim (local coords):
      //   px = cos(angle) * offset,  pz = sin(angle) * offset
      // Force direction = from player toward center = -px, -pz (normalized)
      // But the FART pushes the raft AWAY from the player, which means
      // the force on the raft points from the player outward → toward -player direction
      // Actually: the fart jet shoots outward from the raft rim, and by Newton's 3rd law
      // the reaction pushes the raft in the OPPOSITE direction (toward the player's side is wrong;
      // it pushes the raft away from where the gas goes).
      //
      // Let's define it clearly:
      //   - The player sits at angle θ on the raft rim.
      //   - The fart shoots radially OUTWARD from the raft center at angle θ.
      //   - Reaction force on the raft → radially INWARD at angle θ, i.e., toward the raft center
      //     from the player's position, which means the raft accelerates AWAY from the player's side.
      //
      // Direction of thrust on raft (world-aligned, ignoring raft rotation for simplicity):
      //   dx = -cos(angle),  dz = -sin(angle)

      const angle = input.raftAngle;
      const dx = -Math.cos(angle);
      const dz = -Math.sin(angle);

      forceX += FART_FORCE * dx;
      forceZ += FART_FORCE * dz;

      // Torque: cross product of lever arm × force (Y-component only for 2D water plane)
      // lever = (cos(angle)*offset, 0, sin(angle)*offset)
      // force = (FART_FORCE*dx, 0, FART_FORCE*dz)
      // torqueY = leverX * forceZ - leverZ * forceX
      const leverX = Math.cos(angle) * CHARACTER_RAFT_OFFSET;
      const leverZ = Math.sin(angle) * CHARACTER_RAFT_OFFSET;
      torqueY += leverX * (FART_FORCE * dz) - leverZ * (FART_FORCE * dx);
    }

    // --- 2. Water drag ---
    const vx = raft.velocity.x;
    const vz = raft.velocity.z;
    const speed = lengthXZ(vx, vz);

    // Drag force opposes velocity (quadratic-ish for fun, but linear is stable)
    const dragFactor = WATER_DRAG;
    forceX -= dragFactor * vx * (1 + speed * 0.1);
    forceZ -= dragFactor * vz * (1 + speed * 0.1);

    // Angular drag
    const angDrag = ANGULAR_DRAG;
    const avY = raft.angularVelocity.y;
    const angDragTorque = -angDrag * avY;

    // --- 3. Integrate velocity ---
    const ax = forceX / RAFT_MASS;
    const az = forceZ / RAFT_MASS;
    raft.velocity.x += ax * dt;
    raft.velocity.z += az * dt;

    // Clamp max speed
    const maxSpeed = 20;
    const newSpeed = lengthXZ(raft.velocity.x, raft.velocity.z);
    if (newSpeed > maxSpeed) {
      const ratio = maxSpeed / newSpeed;
      raft.velocity.x *= ratio;
      raft.velocity.z *= ratio;
    }

    // Angular velocity (Y-axis only)
    const angularAccel = (torqueY + angDragTorque) / (RAFT_MASS * RAFT_RADIUS * RAFT_RADIUS * 0.5);
    raft.angularVelocity.y += angularAccel * dt;
    raft.angularVelocity.y = clamp(raft.angularVelocity.y, -5, 5);

    // --- 4. Integrate position ---
    raft.position.x += raft.velocity.x * dt;
    raft.position.z += raft.velocity.z * dt;
    raft.position.y = RAFT_START_Y; // keep on water surface

    // --- 5. Update rotation quaternion (Y-axis only) ---
    const dAngle = raft.angularVelocity.y * dt;
    // Apply incremental rotation around Y
    // q' = q * deltaQ
    // deltaQ = (0, sin(dAngle/2), 0, cos(dAngle/2))
    const halfAngle = dAngle * 0.5;
    const sinH = Math.sin(halfAngle);
    const cosH = Math.cos(halfAngle);
    const qx = raft.rotation.x;
    const qy = raft.rotation.y;
    const qz = raft.rotation.z;
    const qw = raft.rotation.w;
    // Hamilton product: q * (0, sinH, 0, cosH)
    raft.rotation.x = qx * cosH + qz * sinH;
    raft.rotation.y = qy * cosH + qw * sinH;
    raft.rotation.z = qz * cosH - qx * sinH;
    raft.rotation.w = qw * cosH - qy * sinH;
    // Normalize quaternion
    const qLen = Math.sqrt(
      raft.rotation.x ** 2 + raft.rotation.y ** 2 +
      raft.rotation.z ** 2 + raft.rotation.w ** 2,
    );
    if (qLen > 0.0001) {
      raft.rotation.x /= qLen;
      raft.rotation.y /= qLen;
      raft.rotation.z /= qLen;
      raft.rotation.w /= qLen;
    }

    // --- 6. Obstacle collisions ---
    let damaged = false;
    for (const obs of obstacleBounds) {
      const col = this.testCollision(raft.position, RAFT_RADIUS, obs);
      if (col.collided) {
        // Rocks act as solid barriers/bumpers without popping the raft
        if (obs.type !== ObstacleType.ROCK) {
          damaged = true;
        }

        // Push raft out of obstacle
        raft.position.x += col.normalX * col.penetration;
        raft.position.z += col.normalZ * col.penetration;

        // Reflect velocity along collision normal
        const dot = raft.velocity.x * col.normalX + raft.velocity.z * col.normalZ;
        if (dot < 0) {
          raft.velocity.x -= 2 * dot * col.normalX * 0.5;
          raft.velocity.z -= 2 * dot * col.normalZ * 0.5;
        }

        if (damaged) {
          break;
        }
      }
    }

    // --- 7. River bank collision (perpendicular distance to curved river banks) ---
    // Keep raft ahead of the start boundary
    if (raft.position.z > 6) {
      raft.position.z = 6;
      if (raft.velocity.z > 0) raft.velocity.z = -raft.velocity.z * 0.3;
    }

    const z = raft.position.z;
    const riverCenterX = getRiverCenterX(z);
    // Tangent slope dX/dz of the river centerline
    const slope = (getRiverCenterX(z + 0.5) - getRiverCenterX(z - 0.5));
    const normLen = Math.hypot(1, slope);
    const nx = 1 / normLen;
    const nz = -slope / normLen;

    // Perpendicular signed distance from centerline to raft center
    const perpDist = (raft.position.x - riverCenterX) * nx;
    // Account for outer torus + grass trim overhang (3.0 + 0.25) so raft never clips into banks
    const maxPerpOffset = RIVER_WIDTH / 2 - (RAFT_RADIUS + 0.25);

    if (Math.abs(perpDist) > maxPerpOffset) {
      const sign = perpDist > 0 ? 1 : -1;
      const penetration = Math.abs(perpDist) - maxPerpOffset;

      // Push raft strictly inside the river along the true bank normal
      raft.position.x -= sign * nx * penetration;
      raft.position.z -= sign * nz * penetration;

      // Bounce velocity off the bank normal
      const outwardX = sign * nx;
      const outwardZ = sign * nz;
      const vn = raft.velocity.x * outwardX + raft.velocity.z * outwardZ;
      if (vn > 0) {
        raft.velocity.x -= 1.3 * vn * outwardX;
        raft.velocity.z -= 1.3 * vn * outwardZ;
      }
    }

    return damaged;
  }

  /**
   * Sphere (raft) vs axis-aligned box or cylinder (obstacle) collision.
   */
  testCollision(
    raftPos: Vec3Schema,
    raftRadius: number,
    obs: ObstacleBounds,
  ): CollisionResult {
    const noCollision: CollisionResult = { collided: false, penetration: 0, normalX: 0, normalZ: 0 };

    // If obstacle uses a radius (cylindrical), do sphere-sphere in XZ
    if (obs.radius > 0) {
      return this.sphereSphereXZ(raftPos, raftRadius, obs.x, obs.z, obs.radius);
    }

    // Otherwise treat as an axis-aligned box in XZ
    return this.sphereBoxXZ(raftPos, raftRadius, obs.x, obs.z, obs.halfWidth, obs.halfDepth);
  }

  /** Sphere vs sphere in XZ plane */
  private sphereSphereXZ(
    pos: Vec3Schema,
    radius: number,
    ox: number,
    oz: number,
    oRadius: number,
  ): CollisionResult {
    const dx = pos.x - ox;
    const dz = pos.z - oz;
    const dist = lengthXZ(dx, dz);
    const minDist = radius + oRadius;

    if (dist >= minDist || dist < 0.0001) {
      return { collided: false, penetration: 0, normalX: 0, normalZ: 0 };
    }

    const nx = dx / dist;
    const nz = dz / dist;
    return { collided: true, penetration: minDist - dist, normalX: nx, normalZ: nz };
  }

  /** Sphere vs axis-aligned box in XZ plane */
  private sphereBoxXZ(
    pos: Vec3Schema,
    radius: number,
    bx: number,
    bz: number,
    halfW: number,
    halfD: number,
  ): CollisionResult {
    // Find closest point on box to sphere center
    const closestX = clamp(pos.x, bx - halfW, bx + halfW);
    const closestZ = clamp(pos.z, bz - halfD, bz + halfD);

    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const dist = lengthXZ(dx, dz);

    if (dist >= radius || dist < 0.0001) {
      return { collided: false, penetration: 0, normalX: 0, normalZ: 0 };
    }

    // If center is inside the box, dist might be ~0 → push out along shortest axis
    if (dist < 0.001) {
      const overlapX = halfW - Math.abs(pos.x - bx);
      const overlapZ = halfD - Math.abs(pos.z - bz);
      if (overlapX < overlapZ) {
        const nx = pos.x > bx ? 1 : -1;
        return { collided: true, penetration: overlapX + radius, normalX: nx, normalZ: 0 };
      } else {
        const nz = pos.z > bz ? 1 : -1;
        return { collided: true, penetration: overlapZ + radius, normalX: 0, normalZ: nz };
      }
    }

    const nx = dx / dist;
    const nz = dz / dist;
    return { collided: true, penetration: radius - dist, normalX: nx, normalZ: nz };
  }
}
