import { create } from 'zustand';
import { get, set } from 'idb-keyval';

export type ReadingItemType = 'url' | 'pdf' | 'epub';

export interface ReadingItem {
    id: string;
    type: ReadingItemType;
    title: string;
    urlOrData: string; // URL for webpages, base64 data URL for local files
    priority: number;
    createdAt: number;
}

const STORAGE_KEY = 'spacedloci:readingList';

export interface ReadingListStore {
    items: ReadingItem[];
    isLoading: boolean;
    loadList: () => Promise<void>;
    addItem: (item: Omit<ReadingItem, 'id' | 'createdAt'>) => Promise<void>;
    removeItem: (id: string) => Promise<void>;
    updatePriority: (id: string, newPriority: number) => Promise<void>;
    reorderItems: (startIndex: number, endIndex: number) => Promise<void>;
}

export const useReadingListStore = create<ReadingListStore>((setStore, getStore) => ({
    items: [],
    isLoading: true,

    loadList: async () => {
        try {
            const data = await get<ReadingItem[]>(STORAGE_KEY);
            if (data) {
                // Sort by priority (lowest number first), then by creation date
                const sorted = data.sort((a, b) => {
                    if (a.priority !== b.priority) return a.priority - b.priority;
                    return a.createdAt - b.createdAt;
                });
                setStore({ items: sorted, isLoading: false });
            } else {
                setStore({ items: [], isLoading: false });
            }
        } catch (error) {
            console.error('Failed to load reading list from IndexedDB', error);
            setStore({ items: [], isLoading: false });
        }
    },

    addItem: async (itemData) => {
        const newItem: ReadingItem = {
            ...itemData,
            id: `rl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            createdAt: Date.now(),
        };

        const currentItems = getStore().items;

        // Ensure priority makes sense (if null/undefined, put at end)
        if (typeof newItem.priority !== 'number') {
            const maxPriority = currentItems.length > 0 ? Math.max(...currentItems.map(i => i.priority)) : 0;
            newItem.priority = maxPriority + 1;
        }

        const newItems = [...currentItems, newItem].sort((a, b) => {
            if (a.priority !== b.priority) return a.priority - b.priority;
            return a.createdAt - b.createdAt;
        });

        // Normalize priorities
        const normalizedItems = newItems.map((item, index) => ({
            ...item,
            priority: index + 1
        }));

        setStore({ items: normalizedItems });
        try {
            await set(STORAGE_KEY, normalizedItems);
        } catch (error) {
            console.error('Failed to save reading list', error);
        }
    },

    removeItem: async (id) => {
        const currentItems = getStore().items;
        const newItems = currentItems.filter(i => i.id !== id);

        // Re-normalize priorities
        const normalizedItems = newItems.map((item, index) => ({
            ...item,
            priority: index + 1
        }));

        setStore({ items: normalizedItems });
        try {
            await set(STORAGE_KEY, normalizedItems);
        } catch (error) {
            console.error('Failed to save reading list after removal', error);
        }
    },

    updatePriority: async (id, newPriority) => {
        const currentItems = getStore().items;
        const item = currentItems.find(i => i.id === id);
        if (!item) return;

        const otherItems = currentItems.filter(i => i.id !== id);

        // Insert item at the new priority position conceptually.
        // We do this by modifying its priority and re-sorting
        item.priority = newPriority - 0.5; // Slight offset to enforce insertion order before sorting normalize

        const newItems = [...otherItems, item].sort((a, b) => {
            if (a.priority !== b.priority) return a.priority - b.priority;
            return a.createdAt - b.createdAt;
        });

        const normalizedItems = newItems.map((item, index) => ({
            ...item,
            priority: index + 1
        }));

        setStore({ items: normalizedItems });
        try {
            await set(STORAGE_KEY, normalizedItems);
        } catch (error) {
            console.error('Failed to save reading list after priority update', error);
        }
    },

    reorderItems: async (startIndex, endIndex) => {
        const currentItems = Array.from(getStore().items);
        const [removed] = currentItems.splice(startIndex, 1);
        currentItems.splice(endIndex, 0, removed);

        const normalizedItems = currentItems.map((item, index) => ({
            ...item,
            priority: index + 1
        }));

        setStore({ items: normalizedItems });
        try {
            await set(STORAGE_KEY, normalizedItems);
        } catch (error) {
            console.error('Failed to save reading list after reorder', error);
        }
    }
}));
