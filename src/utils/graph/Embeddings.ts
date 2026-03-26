/**
 * Lightweight client-side pseudo-embeddings for semantic clustering.
 * Cards with similar content/level names produce similar vectors,
 * causing them to cluster on the X/Y plane.
 */

const VECTOR_DIM = 8;

/** Simple hash → deterministic float in [-1, 1] */
function hashToFloat(str: string, seed: number): number {
    let hash = seed;
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
    }
    return ((hash % 1000) / 1000) * 2 - 1;
}

/** Generate a pseudo-embedding vector from text content */
export function generateEmbedding(content: string, levelName: string): number[] {
    const combined = `${levelName.toLowerCase()}::${content.toLowerCase()}`;
    const words = combined
        .replace(/[^a-z0-9\s]/g, '')
        .split(/\s+/)
        .filter((w) => w.length > 1);

    const vec = new Array(VECTOR_DIM).fill(0);

    // Hash each word into the vector dimensions
    for (const word of words) {
        for (let d = 0; d < VECTOR_DIM; d++) {
            vec[d] += hashToFloat(word, d * 31 + 7);
        }
    }

    // Normalize
    const mag = Math.sqrt(vec.reduce((sum: number, v: number) => sum + v * v, 0)) || 1;
    return vec.map((v: number) => v / mag);
}

/** Cosine similarity between two embedding vectors */
export function cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) return 0;
    let dot = 0;
    let magA = 0;
    let magB = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        magA += a[i] * a[i];
        magB += b[i] * b[i];
    }
    const denom = Math.sqrt(magA) * Math.sqrt(magB);
    return denom === 0 ? 0 : dot / denom;
}

/** Convert embedding to initial X/Z position on the level plane (spread over a range) */
export function embeddingToXZ(embedding: number[], spread: number = 20): { x: number; z: number } {
    // Use different principal components for X and Z
    const x = (embedding[0] + embedding[2] + embedding[4]) * spread;
    const z = (embedding[1] + embedding[3] + embedding[5]) * spread;
    return { x, z };
}
