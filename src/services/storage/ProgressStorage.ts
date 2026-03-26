/**
 * Persists app state to localStorage (web).
 * Handles serialization/deserialization of KnowledgeNode[] and LevelDefinition[].
 */

import { TypeConvert, Card, createEmptyCard } from 'ts-fsrs';
import type { KnowledgeNode } from '../../types/types';

const NODES_KEY = 'spacedloci:nodes';
const SPEED_KEY = 'spacedloci:cameraSpeed';
const CAMERA_MODE_KEY = 'spacedloci:cameraMode';

interface StoredFsrsCard {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review?: string;
}

interface StoredNode {
  id: string;
  content: string;
  backContent?: string;
  position: { x: number; y: number; z: number };
  embeddingVector: number[];
  fsrsData?: StoredFsrsCard;
  fsrsCard?: StoredFsrsCard; // For backwards compatibility
  createdAt: string;
  updatedAt?: string;
  wikiSearchTerm?: string;
  wikiOffset?: number;
  wikiPageTitle?: string;
  frontImage?: string | null;
  backImage?: string | null;
  locationInput?: string;
  lat?: number | null;
  lon?: number | null;
  memoryLink?: string;
  hashtag?: string;
}

function serializeFsrsCard(card: Card): StoredFsrsCard {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review?.toISOString(),
  };
}

function deserializeFsrsCard(stored: StoredFsrsCard): Card {
  return TypeConvert.card({
    ...stored,
    due: stored.due,
    last_review: stored.last_review ?? null,
    state: stored.state,
  });
}

function serializeNode(node: KnowledgeNode): StoredNode {
  return {
    ...node,
    fsrsData: serializeFsrsCard(node.fsrsData),
  };
}

function deserializeNode(stored: StoredNode): KnowledgeNode {
  let storedFsrsData = stored.fsrsData || stored.fsrsCard;

  if (!storedFsrsData) {
    // Legacy support: generate new FSRS data if missing
    return {
      ...stored,
      updatedAt: stored.updatedAt || stored.createdAt || new Date().toISOString(),
      fsrsData: TypeConvert.card(createEmptyCard()),
    };
  }

  return {
    ...stored,
    wikiPageTitle: stored.wikiPageTitle,
    updatedAt: stored.updatedAt || stored.createdAt || new Date().toISOString(),
    fsrsData: deserializeFsrsCard(storedFsrsData),
  };
}

export function saveNodes(nodes: KnowledgeNode[]): void {
  try {
    const serialized = nodes.map(serializeNode);
    localStorage.setItem(NODES_KEY, JSON.stringify(serialized));
  } catch {
    console.warn('Failed to save nodes to localStorage');
  }
}

export function loadNodes(): KnowledgeNode[] {
  try {
    const raw = localStorage.getItem(NODES_KEY);
    if (!raw) return [];
    const stored: StoredNode[] = JSON.parse(raw);
    if (!Array.isArray(stored)) return [];
    return stored.map(deserializeNode);
  } catch {
    return [];
  }
}

export function saveCameraSpeed(speed: number): void {
  try {
    localStorage.setItem(SPEED_KEY, speed.toString());
  } catch {
    console.warn('Failed to save camera speed to localStorage');
  }
}

export function loadCameraSpeed(): number | null {
  try {
    const raw = localStorage.getItem(SPEED_KEY);
    if (!raw) return null;
    const speed = parseFloat(raw);
    if (isNaN(speed)) return null;
    return speed;
  } catch {
    return null;
  }
}

export function saveCameraMode(mode: 'auto' | 'click'): void {
  try {
    localStorage.setItem(CAMERA_MODE_KEY, mode);
  } catch {
    console.warn('Failed to save camera mode to localStorage');
  }
}

export function loadCameraMode(): 'auto' | 'click' | null {
  try {
    const raw = localStorage.getItem(CAMERA_MODE_KEY);
    if (raw === 'auto' || raw === 'click') return raw;
    return null;
  } catch {
    return null;
  }
}
