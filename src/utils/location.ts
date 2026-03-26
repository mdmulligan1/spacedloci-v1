/**
 * Location utilities for geocoding and device geolocation.
 * Complies with Nominatim Fair Use Policy with custom User-Agent.
 */

interface GeocodeResult {
    lat: number;
    lon: number;
    displayName: string;
}

const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org/search';
const USER_AGENT = 'SpacedLociApp/1.0 (contact@spacedloci.app)'; // Required by Nominatim policy

/**
 * Cache to avoid redundant network hits to Nominatim
 */
const geocodeCache = new Map<string, GeocodeResult>();

/**
 * Converts a location name (e.g. "Paris, France") into lat/lon coordinates.
 */
export async function geocode(locationName: string): Promise<GeocodeResult | null> {
    if (!locationName || locationName.trim() === '') return null;
    
    const query = locationName.trim();
    if (geocodeCache.has(query)) return geocodeCache.get(query)!;

    try {
        // nominatim recommends no more than 1 request per second
        // We add a small delay to be safe if called in quick succession
        await new Promise(resolve => setTimeout(resolve, 1000));

        const response = await fetch(`${NOMINATIM_BASE_URL}?q=${encodeURIComponent(query)}&format=json&limit=1`, {
            headers: {
                'User-Agent': USER_AGENT
            }
        });

        if (!response.ok) {
            throw new Error(`Nominatim error: ${response.statusText}`);
        }

        const data = await response.json();
        if (data && data.length > 0) {
            const result: GeocodeResult = {
                lat: parseFloat(data[0].lat),
                lon: parseFloat(data[0].lon),
                displayName: data[0].display_name
            };
            geocodeCache.set(query, result);
            return result;
        }

        return null;
    } catch (error) {
        console.error('Geocoding failed:', error);
        return null;
    }
}

/**
 * Wraps navigator.geolocation to return a promise
 */
export async function getCurrentLocation(): Promise<{ lat: number, lon: number } | null> {
    if (!navigator.geolocation) {
        console.error('Geolocation is not supported by this browser.');
        return null;
    }

    return new Promise((resolve) => {
        let isResolved = false;
        const timer = setTimeout(() => {
            if (!isResolved) {
                isResolved = true;
                console.error('Geolocation request timed out manually.');
                resolve(null);
            }
        }, 8000);

        try {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    if (!isResolved) {
                        isResolved = true;
                        clearTimeout(timer);
                        resolve({
                            lat: position.coords.latitude,
                            lon: position.coords.longitude
                        });
                    }
                },
                (error) => {
                    if (!isResolved) {
                        isResolved = true;
                        clearTimeout(timer);
                        console.error('Geolocation error:', error);
                        resolve(null);
                    }
                },
                { enableHighAccuracy: false, timeout: 5000, maximumAge: 1000 * 60 * 60 } // Accept cached location up to 1 hr old
            );
        } catch (e) {
            if (!isResolved) {
                isResolved = true;
                clearTimeout(timer);
                resolve(null);
            }
        }
    });
}

/**
 * Generates an open-source static map URL for a given lat/lon.
 */
export function getStaticMapUrl(lat: number, lon: number): string {
    return `https://staticmap.openstreetmap.de/staticmap.php?center=${lat},${lon}&zoom=4&size=300x200&maptype=mapnik&markers=${lat},${lon},red-pushpin`;
}
