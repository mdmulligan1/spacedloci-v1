import { Card, State } from 'ts-fsrs';

/** A single node in the 3D knowledge graph */
export interface KnowledgeNode {
    id: string;
    content: string; // Used as Front Content
    timeInput?: string; // e.g. Year or Date
    locationInput?: string; // e.g. Paris
    lat?: number | null; // Geographic latitude
    lon?: number | null; // Geographic longitude
    backContent?: string; // Text for back of the card
    position: Vec3;
    embeddingVector: number[];
    fsrsData: Card;
    createdAt: string; // ISO
    updatedAt?: string;
    wikiSearchTerm?: string;
    wikiOffset?: number;
    wikiPageTitle?: string;
    frontImage?: string | null;
    backImage?: string | null;
    customImageBase64?: string | null; // Deprecated: use frontImage
    memoryLink?: string;
    hashtag?: string;
    sentenceId?: string; // Lines connect nodes within the same sentence
}

export interface Vec3 {
    x: number;
    y: number;
    z: number;
}

// Flat nodes have no level, default color can be white or themed
export const getLevelColor = (): number => {
    return 0xffffff;
};

export const getLevelBorderColor = (): string => {
    return '#a0a0a0'; // neutral border
};

/** Input for creating a flat card */
export interface NewCardInput {
    content: string; // The text content on the front
    timeInput?: string;
    locationInput?: string;
    backContent?: string;
    customImageBase64?: string | null;
    wikiSearchTerm?: string;
    wikiOffset?: number;
    hashtag?: string;
    sentenceId?: string;
}

/** Review mode state */
export type ReviewState =
    | { mode: 'idle'; isEditing?: boolean }
    | { mode: 'focusing'; nodeId: string; isEditing?: boolean }
    | { mode: 'question'; nodeId: string; isEditing?: boolean }
    | { mode: 'answer'; nodeId: string; isEditing?: boolean; isSequencePlaying?: boolean };
