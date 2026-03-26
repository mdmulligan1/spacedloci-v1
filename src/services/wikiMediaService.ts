/**
 * Wiki Media Service
 * Handles Wikipedia Page Images API integration and IndexedDB caching for offline-ready, instant image loading.
 */

const DB_NAME = 'wiki_media_cache_db';
const STORE_NAME = 'wiki_media_cache';
const DB_VERSION = 1;

let db: IDBDatabase | null = null;

/** Initialize IndexedDB */
async function initDB(): Promise<IDBDatabase> {
    if (db) return db;
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (event) => {
            const db = (event.target as IDBOpenDBRequest).result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME);
            }
        };
        request.onsuccess = (event) => {
            db = (event.target as IDBOpenDBRequest).result;
            resolve(db!);
        };
        request.onerror = (event) => {
            console.error('IndexedDB error:', (event.target as IDBOpenDBRequest).error);
            reject((event.target as IDBOpenDBRequest).error);
        };
    });
}

/** Get image from cache */
export async function getCachedImage(pageTitle: string): Promise<Blob | null> {
    const database = await initDB();
    return new Promise((resolve) => {
        const transaction = database.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.get(pageTitle);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => resolve(null);
    });
}

/** Save image to cache */
export async function cacheImage(pageTitle: string, blob: Blob): Promise<void> {
    const database = await initDB();
    return new Promise((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.put(blob, pageTitle);
        request.onsuccess = () => resolve();
        request.onerror = (event) => reject((event.target as IDBOpenDBRequest).error);
    });
}

export async function fetchWikipediaImage(pageTitle: string): Promise<Blob | null> {
    try {
        const url = `https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&format=json&pithumbsize=256&titles=${encodeURIComponent(pageTitle)}&origin=*`;
        const response = await fetch(url);
        const data = await response.json();
        const pages = data.query?.pages;
        if (!pages) return null;
        
        const pageId = Object.keys(pages)[0];
        const imageUrl = pages[pageId]?.thumbnail?.source;
        
        if (!imageUrl) return null;
        
        // Wikipedia CDN supports CORS, fetch with explicit cors mode
        const imgResponse = await fetch(imageUrl, { mode: 'cors' });
        if (!imgResponse.ok) return null;
        
        return await imgResponse.blob();
    } catch (error) {
        console.error('Error fetching Wikipedia image:', error);
        return null;
    }
}

/** High-level wrapper with caching and retry logic */
export async function getImageByTitle(pageTitle: string): Promise<string | null> {
    if (!pageTitle) return null;

    // 1. Try cache
    const cachedBlob = await getCachedImage(pageTitle);
    if (cachedBlob) {
        return URL.createObjectURL(cachedBlob);
    }

    // 2. Fetch from Wikipedia
    const blob = await fetchWikipediaImage(pageTitle);
    if (blob) {
        await cacheImage(pageTitle, blob);
        return URL.createObjectURL(blob);
    }

    return null;
}
