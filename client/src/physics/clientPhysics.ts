import * as THREE from 'three';
import { Vec3, Quat } from 'fart-raft-shared/types';

export const INTERPOLATION_FACTOR = 0.2;
export const SNAP_DISTANCE_THRESHOLD = 10;

export function interpolatePosition(
  current: THREE.Vector3,
  target: Vec3,
  alpha: number = INTERPOLATION_FACTOR
): THREE.Vector3 {
  const dx = target.x - current.x;
  const dy = target.y - current.y;
  const dz = target.z - current.z;
  const distSq = dx * dx + dy * dy + dz * dz;

  // Snap immediately on respawn / teleport
  if (distSq > SNAP_DISTANCE_THRESHOLD * SNAP_DISTANCE_THRESHOLD) {
    current.set(target.x, target.y, target.z);
    return current;
  }

  current.x += dx * alpha;
  current.y += dy * alpha;
  current.z += dz * alpha;
  return current;
}

export function interpolateRotation(
  current: THREE.Quaternion,
  target: Quat,
  alpha: number = INTERPOLATION_FACTOR
): THREE.Quaternion {
  const targetQ = new THREE.Quaternion(target.x, target.y, target.z, target.w);
  current.slerp(targetQ, alpha);
  return current;
}
