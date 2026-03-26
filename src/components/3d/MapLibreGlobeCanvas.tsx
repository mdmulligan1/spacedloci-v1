import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Protocol } from 'pmtiles';
import { useAppStore } from '../../store/store';

const MapLibreGlobeCanvas: React.FC = () => {
    const mapContainer = useRef<HTMLDivElement>(null);
    const mapRef = useRef<maplibregl.Map | null>(null);
    const [isAttribOpen, setIsAttribOpen] = useState(false);

    // Fallbacks just in case the store hasn't been updated yet in this run
    // @ts-ignore 
    const globeTarget = useAppStore(s => s.cameraSync?.globeTarget);
    const cards = useAppStore(s => s.cards);
    const markersRef = useRef<{ [cardId: string]: maplibregl.Marker }>({});

    useEffect(() => {
        let map: maplibregl.Map | null = null;

        const initMap = async () => {
            try {
                // 1. Prepare Protocol
                try {
                    let protocol = new Protocol();
                    maplibregl.addProtocol('pmtiles', protocol.tile);
                } catch (e) {
                    // Ignore protocol re-addition errors
                }

                if (!mapContainer.current) return;

                // 2. Fetch the style manually to inject projection and avoid the v5 crash
                const response = await fetch('https://tiles.openfreemap.org/styles/bright');
                const style = await response.json();

                // Force Mercator projection to prevent vertical tiling
                style.projection = { type: 'mercator' };

                // 3. Initialize Map
                map = new maplibregl.Map({
                    container: mapContainer.current,
                    style: style,
                    center: [0, 0],
                    zoom: 1,
                    minZoom: 0.1,
                    pitch: 45,
                    maxPitch: 45,
                    renderWorldCopies: false,
                    attributionControl: false,
                });

                mapRef.current = map;

                // Clamp latitude to prevent vertical tiling/wrapping
                // Use 83.6 (tip of Greenland) as requested
                map.on('move', () => {
                    const center = map!.getCenter();
                    if (center.lat > 83.6 || center.lat < -83.6) {
                        map!.setCenter([
                            center.lng,
                            Math.max(-83.6, Math.min(83.6, center.lat))
                        ]);
                    }
                });

                map.on('style.load', () => {
                    try {
                        const styleObj = map!.getStyle();
                        if (!styleObj || !styleObj.layers) return;

                        styleObj.layers.forEach((layer) => {
                            if (layer.type === 'symbol' && layer.layout && (layer.layout as any)['text-field']) {
                                map!.setLayoutProperty(layer.id, 'text-field', [
                                    'coalesce',
                                    ['get', 'name:en'],
                                    ['get', 'name']
                                ]);
                            }
                        });
                    } catch (styleErr) {
                        console.warn('Post-style-load processing failed:', styleErr);
                    }
                });
            } catch (err) {
                console.error('Error initializing MapLibre:', err);
            }
        };

        initMap();

        return () => {
            map?.remove();
        };
    }, []);

    useEffect(() => {
        if (!mapRef.current) return;

        const map = mapRef.current;

        // Animate the viewport over the synchronized globe target
        if (globeTarget && Array.isArray(globeTarget) && globeTarget.length === 2) {
            map.flyTo({
                center: globeTarget as [number, number],
                zoom: 6,
                pitch: 45,
                duration: 1500
            });
        } else {
            // Zoom out to default world view if no location is specified
            map.flyTo({
                center: [20, 10], // Slightly offset from 0,0 for better view
                zoom: 1.5,
                pitch: 45,
                duration: 1500
            });
        }
    }, [globeTarget]);

    // Update pins when cards change
    useEffect(() => {
        if (!mapRef.current) return;
        const map = mapRef.current;

        // Remove markers for cards that no longer exist or no longer have locations
        Object.keys(markersRef.current).forEach(id => {
            const card = cards.find(c => c.id === id);
            if (!card || card.lat === null || card.lon === null) {
                markersRef.current[id].remove();
                delete markersRef.current[id];
            }
        });

        // Add/Update markers for cards with locations
        cards.forEach(card => {
            if (card.lat !== null && card.lon !== null) {
                if (!markersRef.current[card.id]) {
                    // Create marker
                    const marker = new maplibregl.Marker({ color: '#ef4444' })
                        .setLngLat([card.lon, card.lat])
                        .setPopup(new maplibregl.Popup({ offset: 25 }).setHTML(`<b>${card.front}</b>`))
                        .addTo(map);
                    
                    markersRef.current[card.id] = marker;
                } else {
                    // Update location if it changed
                    markersRef.current[card.id].setLngLat([card.lon, card.lat]);
                }
            }
        });
    }, [cards]);

    return (
        <div className="w-full h-full relative overflow-hidden bg-black group/map">
            <div ref={mapContainer} className="w-full h-full" />

            {/* Custom Compact Attribution */}
            <div className="absolute bottom-2 right-2 z-50 flex flex-col items-end pointer-events-none">
                {isAttribOpen && (
                    <div className="mb-2 bg-black/60 backdrop-blur border border-white/20 px-3 py-1 rounded text-[11px] text-white whitespace-nowrap shadow-md pointer-events-auto font-sans">
                        <a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer" className="hover:underline">OpenFreeMap</a>
                        <span className="mx-1">©</span>
                        <a href="https://openmaptiles.org" target="_blank" rel="noopener noreferrer" className="hover:underline">OpenMapTiles</a>
                        <span className="mx-1">Data from</span>
                        <a href="https://openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="hover:underline">OpenStreetMap</a>
                    </div>
                )}
                <button
                    onClick={() => setIsAttribOpen(!isAttribOpen)}
                    title="Toggle Attribution"
                    className="w-[26px] h-[26px] rounded-full bg-white/90 hover:bg-white flex items-center justify-center transition-all active:scale-90 pointer-events-auto shadow-md text-gray-700"
                >
                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-[18px] h-[18px]">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
                    </svg>
                </button>
            </div>
        </div>
    );
};

export default MapLibreGlobeCanvas;
