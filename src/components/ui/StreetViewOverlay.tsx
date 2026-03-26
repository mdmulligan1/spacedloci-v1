import React, { useEffect, useState } from 'react';
import MapillaryViewer from '../3d/MapillaryViewer'; 
// @ts-ignore
const MAPILLARY_TOKEN = import.meta.env.VITE_MAPILLARY_CLIENT_TOKEN || 'MLY|YOUR_TOKEN_HERE';

const StreetViewOverlay: React.FC = () => {
    const [availableImageId, setAvailableImageId] = useState<string | null>(null);
    const [viewerOpen, setViewerOpen] = useState(false);
    const [showTrigger, setShowTrigger] = useState(false);
    const [currentCoords, setCurrentCoords] = useState<{lat: number, lon: number} | null>(null);

    useEffect(() => {
        const handleCameraUpdate = (e: any) => {
            const { lat, lon, height } = e.detail;
            
            // Trigger if altitude is under 500 meters (ground level exploring)
            if (height < 500) {
                if (!showTrigger) {
                    setShowTrigger(true);
                    setCurrentCoords({ lat, lon });
                } else if (currentCoords) {
                    // Update coords if moved significantly
                    const dist = Math.abs(lat - currentCoords.lat) + Math.abs(lon - currentCoords.lon);
                    if (dist > 0.001) {
                         setCurrentCoords({ lat, lon });
                    }
                }
            } else {
                setShowTrigger(false);
                setViewerOpen(false); // Auto close if they zoom far out
            }
        };

        window.addEventListener('cesium-camera-update', handleCameraUpdate);
        return () => window.removeEventListener('cesium-camera-update', handleCameraUpdate);
    }, [showTrigger, currentCoords]);

    useEffect(() => {
        if (!showTrigger || !currentCoords) return;

        // Mapillary BBox search (approx 100m radius)
        const offset = 0.001; 
        const min_lon = currentCoords.lon - offset;
        const max_lon = currentCoords.lon + offset;
        const min_lat = currentCoords.lat - offset;
        const max_lat = currentCoords.lat + offset;

        const bbox = `${min_lon},${min_lat},${max_lon},${max_lat}`;
        const url = `https://graph.mapillary.com/images?access_token=${MAPILLARY_TOKEN}&fields=id&bbox=${bbox}&limit=1`;

        fetch(url)
            .then(res => res.json())
            .then(data => {
                if (data.data && data.data.length > 0) {
                    setAvailableImageId(data.data[0].id);
                } else {
                    // If no data, we could hide the trigger, but let's be forgiving in case of token issues
                    // We'll set a dummy so the button shows and the viewer can show its native "No token" error
                    setAvailableImageId('dummy_or_missing');
                }
            })
            .catch((err) => {
                 console.error("Mapillary fetch error", err);
                 // Show anyway so user sees the token error in the PiP instead of feature invisiblity
                 setAvailableImageId('error_unauthorized');
            });

    }, [currentCoords, showTrigger]);

    if (!showTrigger) return null;

    return (
        <>
            {/* The Trigger Button */}
            {!viewerOpen && availableImageId && (
                <div style={{ position: 'fixed', bottom: 120, right: 20, zIndex: 100 }}>
                    <button 
                        onClick={() => setViewerOpen(true)}
                        style={{
                            padding: '12px 20px',
                            background: 'rgba(16, 185, 129, 0.2)',
                            backdropFilter: 'blur(10px)',
                            border: '1px solid rgba(16, 185, 129, 0.5)',
                            borderRadius: '12px',
                            color: '#10b981',
                            fontSize: '15px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
                        }}
                    >
                        <span>Enter Street View</span>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                    </button>
                </div>
            )}

            {/* The Viewer Overlay */}
            {viewerOpen && availableImageId && (
                <MapillaryViewer 
                    imageId={availableImageId} 
                    onClose={() => {
                        setViewerOpen(false);
                        window.dispatchEvent(new CustomEvent('mapillary-close'));
                    }} 
                    onNodeUpdate={(lat, lon, bearing) => {
                        // Dispatch custom event for CesiumCanvas to draw the cone
                        window.dispatchEvent(new CustomEvent('mapillary-sync', {
                            detail: { lat, lon, bearing }
                        }));
                    }}
                />
            )}
        </>
    );
};

export default StreetViewOverlay;
