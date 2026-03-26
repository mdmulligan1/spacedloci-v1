import { get, set, del } from 'idb-keyval';

/**
 * Prefix used for keys in IndexedDB
 */
const PREFIX = 'spacedloci:img:';

/**
 * Save a custom Base64 image to IndexedDB.
 */
export async function saveCustomImage(nodeId: string, base64: string): Promise<void> {
    try {
        await set(`${PREFIX}${nodeId}`, base64);
    } catch (err) {
        console.error('Failed to save custom image to IndexedDb', err);
    }
}

/**
 * Retrieve a custom Base64 image from IndexedDB.
 * Returns null if no custom image is set for this node.
 */
export async function getCustomImage(nodeId: string): Promise<string | null> {
    try {
        const val = await get(`${PREFIX}${nodeId}`);
        return val ? String(val) : null;
    } catch (err) {
        console.error('Failed to retrieve custom image from IndexedDb', err);
        return null;
    }
}

/**
 * Delete a custom Base64 image from IndexedDB.
 */
export async function deleteCustomImage(nodeId: string): Promise<void> {
    try {
        await del(`${PREFIX}${nodeId}`);
    } catch (err) {
        console.error('Failed to delete custom image from IndexedDb', err);
    }
}
