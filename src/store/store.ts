import { create } from 'zustand';
import { Card, State } from 'ts-fsrs';
import { generateNewCard, fsrsEngine } from '../utils/fsrs';
import { loadNodes, saveNodes } from '../services/storage/ProgressStorage';
import { geocode } from '../utils/location';

export type AppMode = 'landing' | 'notes' | 'review';


export interface MobileCard {
    id: string;
    front: string;
    back: string;
    lat: number | null;
    lon: number | null;
    semantic_x: number;
    semantic_y: number;
    cluster_label: string;
    front_image_url?: string;
    back_image_url?: string;
    wikiPageTitle?: string;
    notes?: string;
    location?: string;
    fsrsData: Card;
    createdAt: string;
}

interface CameraSync {
    globeTarget: [number, number] | null;
    semanticTarget: [number, number] | null;
    scale: number;
    timelineYear: number | null;
    reviewZoomedIn: boolean;
}

interface ReviewState {
    isActive: boolean;
    currentCardId: string | null;
}

interface AppState {
    cards: MobileCard[];
    levels: any[]; // To support legacy LevelDefinition logic
    appMode: AppMode;
    reviewState: ReviewState;
    cameraSync: CameraSync;
    
    setAppMode: (mode: AppMode) => void;
    fetchMapData: () => Promise<void>;
    startReview: (cardId: string) => void;
    revealAnswer: () => Promise<void>;
    nextCard: () => void;
    exitReview: () => void;
    addCard: (inputs: any[]) => Promise<void>;
    updateCard: (id: string, updates: Partial<MobileCard>) => void;
    updateCardReview: (id: string, rating: number) => void;
    deleteCard: (id: string) => void;

    // Temporary placeholder method to appease any legacy components that haven't been deleted yet
    loadFromStorage?: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
    cards: [],
    levels: [
        { level: 1, name: 'Year' },
        { level: 2, name: 'Continent' },
        { level: 3, name: 'Country' },
        { level: 4, name: 'City' },
        { level: 5, name: 'Place' },
        { level: 6, name: 'Thought' }
    ],
    appMode: 'landing',
    reviewState: { isActive: false, currentCardId: null },
    cameraSync: { globeTarget: null, semanticTarget: null, scale: 1, timelineYear: null, reviewZoomedIn: false },

    setAppMode: (mode: AppMode) => set({ appMode: mode }),

    fetchMapData: async () => {
        const storedNodes = loadNodes();
        if (storedNodes.length > 0) {
            const mappedCards: MobileCard[] = storedNodes.map(node => ({
                id: node.id,
                front: node.content,
                back: node.backContent || '',
                lat: node.lat ?? null,  // Use actual geographic lat, not semantic position
                lon: node.lon ?? null,  // Use actual geographic lon, not semantic position
                semantic_x: node.position.x,
                semantic_y: node.position.y,
                cluster_label: node.hashtag || 'General',
                front_image_url: node.frontImage || node.customImageBase64 || undefined,
                back_image_url: node.backImage || undefined,
                wikiPageTitle: node.wikiPageTitle,
                notes: node.memoryLink,
                location: node.locationInput,
                fsrsData: node.fsrsData,
                createdAt: node.createdAt,
            }));
            set({ cards: mappedCards });
            return;
        }

        // Mock data if nothing in storage
        const mockCards: MobileCard[] = [
            { id: '1', front: 'Hippocampus Function', back: 'Learning and Memory formation', lat: null, lon: null, semantic_x: 0, semantic_y: -50, cluster_label: 'Anatomy', wikiPageTitle: 'Hippocampus', fsrsData: generateNewCard(), createdAt: new Date().toISOString() },
            { id: '2', front: 'Eiffel Tower', back: 'Built in 1889', lat: 48.8584, lon: 2.2945, semantic_x: 100, semantic_y: 100, cluster_label: 'Geography', wikiPageTitle: 'Eiffel Tower', fsrsData: generateNewCard(), createdAt: new Date().toISOString() },
            { id: '3', front: 'Pyramids of Giza', back: 'Ancient Egypt', lat: 29.9792, lon: 31.1342, semantic_x: 110, semantic_y: 95, cluster_label: 'Geography', wikiPageTitle: 'Giza pyramid complex', fsrsData: generateNewCard(), createdAt: new Date().toISOString() },
            { id: '4', front: 'Amygdala Function', back: 'Emotional processing (Fear)', lat: null, lon: null, semantic_x: 10, semantic_y: -40, cluster_label: 'Anatomy', wikiPageTitle: 'Amygdala', fsrsData: generateNewCard(), createdAt: new Date().toISOString() },
        ];
        
        set({ cards: mockCards });
        // Save mock cards to storage immediately to establish FSRS states
        saveNodes(mockCards.map(c => ({
            id: c.id,
            content: c.front,
            backContent: c.back,
            position: { x: c.semantic_x, y: c.semantic_y, z: 0 },
            embeddingVector: [],
            fsrsData: c.fsrsData,
            createdAt: c.createdAt,
            wikiPageTitle: c.wikiPageTitle,
            lat: c.lat,
            lon: c.lon,
            locationInput: c.location,
            memoryLink: c.notes,
            hashtag: c.cluster_label
        })));

    },

    startReview: (cardId: string) => {
        const state = get();
        const card = state.cards.find(c => c.id === cardId);
        if (!card) return;

        set({
            reviewState: { isActive: true, currentCardId: cardId },
            cameraSync: {
                ...state.cameraSync,
                globeTarget: null, // Reset zoom/target at start of new card
                reviewZoomedIn: false,
                semanticTarget: [card.semantic_x, card.semantic_y],
                scale: 3, 
            }
        });
    },

    revealAnswer: async () => {
        const state = get();
        const currentId = state.reviewState.currentCardId;
        if (!currentId) return;
        const card = state.cards.find(c => c.id === currentId);
        if (!card) return;

        let lat = card.lat;
        let lon = card.lon;

        if (lat === null && lon === null && card.location) {
            try {
                const geo = await geocode(card.location);
                if (geo) {
                    lat = geo.lat;
                    lon = geo.lon;
                    // Persist the coordinates so we don't geocode again
                    state.updateCard(card.id, { lat, lon });
                }
            } catch (e) {
                console.warn(`[Store] On-demand geocoding failed for ${card.location}`, e);
            }
        }

        if (lat !== null && lon !== null) {
            set({
                cameraSync: {
                    ...state.cameraSync,
                    globeTarget: [lon, lat],
                    reviewZoomedIn: true
                }
            });
        }
    },

    nextCard: () => {
        const state = get();
        if (!state.reviewState.isActive || !state.reviewState.currentCardId) return;

        // Smart next: find first due card that isn't the current one
        const now = new Date();
        const dueCards = state.cards.filter(c => c.id !== state.reviewState.currentCardId && fsrsEngine.repeat(c.fsrsData, now)[1].card.due.getTime() <= now.getTime());
        
        if (dueCards.length > 0) {
            state.startReview(dueCards[0].id);
            return;
        }

        // If no more due, find New cards
        const newCards = state.cards.filter(c => c.id !== state.reviewState.currentCardId && c.fsrsData.state === State.New);
        if (newCards.length > 0) {
            state.startReview(newCards[0].id);
            return;
        }

        // Default: next in index order
        const currentIndex = state.cards.findIndex(c => c.id === state.reviewState.currentCardId);
        if (currentIndex === -1) return;

        const nextIndex = (currentIndex + 1) % state.cards.length;
        const nextCard = state.cards[nextIndex];
        
        state.startReview(nextCard.id);
    },

    exitReview: () => {
        set({ reviewState: { isActive: false, currentCardId: null } });
    },

    addCard: async (inputs: any[]) => {
        const state = get();
        const batchCoords: { x: number, y: number }[] = [];
        
        const newCards: MobileCard[] = await Promise.all(inputs.map(async (input, index) => {
            const clusterLabel = input.levelName || 'General';
            const clusterCards = state.cards.filter(c => c.cluster_label === clusterLabel);
            
            let x = 0, y = 0;
            if (clusterCards.length > 0) {
                const avgX = clusterCards.reduce((sum, c) => sum + c.semantic_x, 0) / clusterCards.length;
                const avgY = clusterCards.reduce((sum, c) => sum + c.semantic_y, 0) / clusterCards.length;
                
                // Attempt to find a non-overlapping spot
                let found = false;
                for (let attempt = 0; attempt < 20; attempt++) {
                    const angle = Math.random() * Math.PI * 2;
                    const dist = 80 + Math.random() * 100;
                    const tx = avgX + Math.cos(angle) * dist;
                    const ty = avgY + Math.sin(angle) * dist;
                    
                    // Check against existing cards AND other cards in this same batch
                    const overlapExisting = state.cards.some(c => 
                        Math.abs(c.semantic_x - tx) < 95 && Math.abs(c.semantic_y - ty) < 75
                    );
                    const overlapBatch = batchCoords.some(c => 
                        Math.abs(c.x - tx) < 95 && Math.abs(c.y - ty) < 75
                    );
                    
                    if (!overlapExisting && !overlapBatch) {
                        x = tx;
                        y = ty;
                        found = true;
                        break;
                    }
                }
                
                if (!found) {
                    const angle = Math.random() * Math.PI * 2;
                    const dist = 250 + Math.random() * 100;
                    x = avgX + Math.cos(angle) * dist;
                    y = avgY + Math.sin(angle) * dist;
                }
            } else {
                x = (Math.random() - 0.5) * 1200;
                y = (Math.random() - 0.5) * 1200;
            }

            batchCoords.push({ x, y });

            // Geocode location if name provided but no coordinates
            let lat = input.lat || null;
            let lon = input.lon || null;
            if (!lat && !lon && input.location) {
                try {
                    const geo = await geocode(input.location);
                    if (geo) {
                        lat = geo.lat;
                        lon = geo.lon;
                    }
                } catch (e) {
                    console.warn(`Geocoding failed for ${input.location}`, e);
                }
            }

            return {
                id: crypto.randomUUID(),
                front: input.content || 'New Fact',
                back: input.back || '',
                lat,
                lon,
                semantic_x: x,
                semantic_y: y,
                cluster_label: clusterLabel,
                front_image_url: input.front_image_url,
                back_image_url: input.back_image_url,
                wikiPageTitle: input.wikiPageTitle,
                notes: input.notes,
                location: input.location,
                fsrsData: generateNewCard(),
                createdAt: new Date().toISOString(),
            };
        }));
        
        const updatedCards = [...state.cards, ...newCards];
        set({ cards: updatedCards });
        saveNodes(updatedCards.map(c => ({
            id: c.id,
            content: c.front,
            backContent: c.back,
            position: { x: c.semantic_x, y: c.semantic_y, z: 0 },
            embeddingVector: [],
            fsrsData: c.fsrsData,
            createdAt: c.createdAt,
            wikiPageTitle: c.wikiPageTitle,
            frontImage: c.front_image_url,
            backImage: c.back_image_url,
            lat: c.lat,
            lon: c.lon,
            locationInput: c.location,
            memoryLink: c.notes,
            hashtag: c.cluster_label
        })));

    },

    updateCard: (id: string, updates: Partial<MobileCard>) => {
        set(state => {
            const nextCards = state.cards.map(c => c.id === id ? { ...c, ...updates } : c);
            saveNodes(nextCards.map(c => ({
                id: c.id,
                content: c.front,
                backContent: c.back,
                position: { x: c.semantic_x, y: c.semantic_y, z: 0 },
                embeddingVector: [],
                fsrsData: c.fsrsData,
                createdAt: c.createdAt,
                wikiPageTitle: c.wikiPageTitle,
                frontImage: c.front_image_url,
                backImage: c.back_image_url,
                lat: c.lat,
                lon: c.lon,
                locationInput: c.location,
                memoryLink: c.notes,
                hashtag: c.cluster_label
            })));

            return { cards: nextCards };
        });
    },

    updateCardReview: (id: string, rating: number) => {
        set(state => {
            const card = state.cards.find(c => c.id === id);
            if (!card) return state;

            const schedulingCards = fsrsEngine.repeat(card.fsrsData, new Date()) as any;
            // rating is 1-4 (Again, Hard, Good, Easy)
            const newFsrsCard = schedulingCards[rating].card;

            const nextCards = state.cards.map(c => c.id === id ? { ...c, fsrsData: newFsrsCard } : c);
            saveNodes(nextCards.map(c => ({
                id: c.id,
                content: c.front,
                backContent: c.back,
                position: { x: c.semantic_x, y: c.semantic_y, z: 0 },
                embeddingVector: [],
                fsrsData: c.fsrsData,
                createdAt: c.createdAt,
                wikiPageTitle: c.wikiPageTitle,
                frontImage: c.front_image_url,
                backImage: c.back_image_url,
                lat: c.lat,
                lon: c.lon,
                locationInput: c.location,
                memoryLink: c.notes,
                hashtag: c.cluster_label
            })));

            return { cards: nextCards };
        });
    },

    deleteCard: (id: string) => {
        set(state => {
            const nextCards = state.cards.filter(c => c.id !== id);
            saveNodes(nextCards.map(c => ({
                id: c.id,
                content: c.front,
                backContent: c.back,
                position: { x: c.semantic_x, y: c.semantic_y, z: 0 },
                embeddingVector: [],
                fsrsData: c.fsrsData,
                createdAt: c.createdAt,
                wikiPageTitle: c.wikiPageTitle,
                frontImage: c.front_image_url,
                backImage: c.back_image_url,
                lat: c.lat,
                lon: c.lon,
                locationInput: c.location,
                memoryLink: c.notes,
                hashtag: c.cluster_label
            })));

            return {
                cards: nextCards,
                reviewState: state.reviewState.currentCardId === id 
                    ? { isActive: false, currentCardId: null } 
                    : state.reviewState
            };
        });
    },

    loadFromStorage: async () => {
        // Dummy method so legacy components don't crash instantly before they are pruned
    }
}));
