/**
 * Force-directed layout for the 3D knowledge graph sequentially or clustered globally.
 * Coordinate system (Three.js convention):
 *   X = left/right
 *   Y = altitude
 *   Z = forward/back
 */

import type { KnowledgeNode, Vec3 } from '../../types/types';

const MIN_SEPARATION = 14.0;
const REPULSION_STRENGTH = 6.0;
const DAMPING = 0.85;
const ITERATIONS = 100;

export interface LayoutResult {
    positions: Map<string, Vec3>;
}

export function runForceLayout(nodes: KnowledgeNode[]): LayoutResult {
    if (nodes.length === 0) return { positions: new Map() };

    const pos = new Map<string, { x: number; y: number; z: number }>();
    const velX = new Map<string, number>();
    const velZ = new Map<string, number>();

    for (const node of nodes) {
        pos.set(node.id, { ...node.position });
        velX.set(node.id, 0);
        velZ.set(node.id, 0);
    }

    const nodeArray = Array.from(pos.values());
    const ids = Array.from(pos.keys());

    for (let iter = 0; iter < ITERATIONS; iter++) {
        // Repulsion
        for (let i = 0; i < nodeArray.length; i++) {
            for (let j = i + 1; j < nodeArray.length; j++) {
                const a = nodeArray[i];
                const b = nodeArray[j];

                let dx = a.x - b.x;
                let dz = a.z - b.z;

                if (Math.abs(dx) < 0.01 && Math.abs(dz) < 0.01) {
                    dx = (Math.random() - 0.5) * 2.0;
                    dz = (Math.random() - 0.5) * 2.0;
                }

                const dist = Math.sqrt(dx * dx + dz * dz);
                if (dist < MIN_SEPARATION) {
                    const force = (REPULSION_STRENGTH * (MIN_SEPARATION - dist)) / (dist || 0.1);
                    const fx = (dx / (dist || 0.1)) * force;
                    const fz = (dz / (dist || 0.1)) * force;

                    velX.set(ids[i], velX.get(ids[i])! + fx);
                    velZ.set(ids[i], velZ.get(ids[i])! + fz);
                    velX.set(ids[j], velX.get(ids[j])! - fx);
                    velZ.set(ids[j], velZ.get(ids[j])! - fz);
                }
            }
        }

        // Global gravity to (0,0) so they don't drift into deep space
        for (let i = 0; i < nodeArray.length; i++) {
            const cp = nodeArray[i];
            const gravity = 0.02;
            velX.set(ids[i], velX.get(ids[i])! - cp.x * gravity);
            velZ.set(ids[i], velZ.get(ids[i])! - cp.z * gravity);
        }

        // Apply velocities
        const MAX_SPEED = 5.0;
        for (let i = 0; i < nodeArray.length; i++) {
            const p = nodeArray[i];
            const id = ids[i];
            let vx = velX.get(id)!;
            let vz = velZ.get(id)!;

            const speed = Math.sqrt(vx * vx + vz * vz);
            if (speed > MAX_SPEED) {
                vx = (vx / speed) * MAX_SPEED;
                vz = (vz / speed) * MAX_SPEED;
            }

            p.x += vx;
            p.z += vz;
            velX.set(id, vx * DAMPING);
            velZ.set(id, vz * DAMPING);
        }
    }

    // Always ensure the final graph is centered exactly at X=0, Z=0
    let sumX = 0, sumZ = 0;
    let validCount = 0;
    for (const p of nodeArray) {
        if (!isNaN(p.x) && !isNaN(p.z)) {
            sumX += p.x;
            sumZ += p.z;
            validCount++;
        }
    }
    
    if (validCount > 0) {
        const cenX = sumX / validCount;
        const cenZ = sumZ / validCount;
        for (const p of nodeArray) {
            if (!isNaN(p.x)) p.x -= cenX;
            if (!isNaN(p.z)) p.z -= cenZ;
        }
    }

    const result = new Map<string, Vec3>();
    for (let i = 0; i < ids.length; i++) {
        const p = nodeArray[i];
        result.set(ids[i], { x: p.x, y: p.y, z: p.z });
    }
    return { positions: result };
}

export function calculateNewNodePosition(
    existingNodes: KnowledgeNode[],
    newPosition: Vec3
): Vec3 {
    let { x, y, z } = newPosition;

    for (let iter = 0; iter < 20; iter++) {
        let moved = false;
        for (const node of existingNodes) {
            const dx = x - node.position.x;
            const dz = z - node.position.z;
            const dist = Math.sqrt(dx * dx + dz * dz);
            if (dist < MIN_SEPARATION) {
                const pushDist = MIN_SEPARATION - dist + 0.5;
                const normX = dx / (dist || 0.1);
                const normZ = dz / (dist || 0.1);
                x += normX * pushDist;
                z += normZ * pushDist;
                moved = true;
            }
        }
        if (!moved) break;
    }

    return { x, y, z };
}
