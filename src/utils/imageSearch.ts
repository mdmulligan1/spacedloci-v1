/// <reference types="vite/client" />
/**
 * Image Search Utility
 * Search for images using Wikipedia, Unsplash, and Pixabay APIs.
 */

export const searchWikipedia = async (query: string, offset: number = 0): Promise<string | null> => {
    if (!query.trim()) return null;
    try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&source=wiki&offset=${offset}`, {
            headers: { 'X-App-Check-Token': 'mock-secure-token-v1' }
        });
        const data = await res.json();
        return data.results?.[0] || null;
    } catch (err) {
        console.error("Wikipedia Search Error:", err);
        return null;
    }
};

export const searchUnsplash = async (query: string): Promise<string[]> => {
    try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&source=unsplash`, {
            headers: { 'X-App-Check-Token': 'mock-secure-token-v1' }
        });
        const data = await res.json();
        return data.results || [];
    } catch (err) {
        console.error("Unsplash Search Error:", err);
        return [];
    }
};

export const searchPixabay = async (query: string): Promise<string[]> => {
    try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&source=pixabay`, {
            headers: { 'X-App-Check-Token': 'mock-secure-token-v1' }
        });
        const data = await res.json();
        return data.results || [];
    } catch (err) {
        console.error("Pixabay Search Error:", err);
        return [];
    }
};
