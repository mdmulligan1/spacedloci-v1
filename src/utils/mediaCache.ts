import { get, set } from 'idb-keyval';

/**
 * Media Cache Utility
 * Uses IndexedDB (via idb-keyval) to store image Blobs for offline use and performance.
 */

export const mediaCache = {
    /**
     * Retrieves a Blob from the cache and returns an Object URL.
     * Returns null if not found.
     */
    async getMedia(url: string): Promise<string | null> {
        try {
            const blob = await get(url);
            if (blob instanceof Blob) {
                return URL.createObjectURL(blob);
            }
        } catch (err) {
            console.warn('MediaCache: Failed to get from cache', url, err);
        }
        return null;
    },

    /**
     * Saves a Blob to the cache.
     */
    async setMedia(url: string, blob: Blob): Promise<void> {
        try {
            await set(url, blob);
            console.log('MediaCache: Saved to cache', url);
        } catch (err) {
            console.warn('MediaCache: Failed to save to cache', url, err);
        }
    },

    /**
     * Fetches an image from a URL, converts it to a Blob, and saves it to the cache.
     * Returns the Object URL.
     */
    async fetchAndCache(url: string): Promise<string | null> {
        if (!url) return null;
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            const blob = await response.blob();
            await this.setMedia(url, blob);
            return URL.createObjectURL(blob);
        } catch (err) {
            console.warn('MediaCache: Failed to fetch and cache', url, err);
            return null;
        }
    }
};
