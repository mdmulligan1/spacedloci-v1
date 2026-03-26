import React, { useEffect, useRef, useState } from 'react';
import { Viewer } from 'mapillary-js';
import 'mapillary-js/dist/mapillary.css';

interface MapillaryViewerProps {
    imageId: string;
    onClose: () => void;
    onNodeUpdate?: (lat: number, lon: number, bearing: number) => void;
}

const MapillaryViewer: React.FC<MapillaryViewerProps> = ({ imageId, onClose, onNodeUpdate }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const viewerRef = useRef<Viewer | null>(null);
    const [isMaximized, setIsMaximized] = useState(false);

    useEffect(() => {
        if (!containerRef.current) return;

        // @ts-ignore
        const token = import.meta.env.VITE_MAPILLARY_CLIENT_TOKEN || 'MLY|YOUR_TOKEN_HERE';

        // Initialize Viewer
        const viewer = new Viewer({
            accessToken: token,
            container: containerRef.current,
            imageId: imageId,
        });

        viewerRef.current = viewer;

        // Cleanup
        return () => {
            if (viewerRef.current) {
                // Try removing the viewer if the API supports it
                viewerRef.current.remove?.();
                viewerRef.current = null;
            }
        };
    }, [imageId]);

    useEffect(() => {
        const viewer = viewerRef.current;
        if (!viewer || !onNodeUpdate) return;

        // Event listeners for synchronization with Cesium
        const handleNodeChanged = (event: any) => {
            const node = event.node;
            if (node && node.latLon) {
                viewer.getBearing().then((bearing: number) => {
                    onNodeUpdate(node.latLon.lat, node.latLon.lon, bearing);
                });
            }
        };

        const handleBearingChanged = (event: any) => {
            const bearing = event.bearing;
            viewer.getPosition().then((position: any) => {
                viewer.getCenter().then((center: any) => {
                   // actually Position is just 0-1 interpolation array, we need latlon
                   // best way is to pull current Node
                });
            });
            // Simple approach: we wait for getCenter? Actually mapillary-js V4 doesn't have simple synchronous gets
            // For now let's just emit when possible.
            viewer.getCenter().then((centerLatLon: number[]) => { 
                // Wait Mapillary-js V4: node provides latlon
            });
        };

        // viewer.on('node', handleNodeChanged);
        // viewer.on('bearing', handleBearingChanged);
        
        // Let's rely on standard v4 events... in v4, events are 'node' and 'bearing'
        // @ts-ignore
        viewer.on('node', (e: any) => {
            if (e.node?.computedLngLat) {
                viewer.getBearing().then((b) => {
                    onNodeUpdate(e.node.computedLngLat.lat, e.node.computedLngLat.lng, b);
                });
            } else if (e.node?.latLon) {
                 viewer.getBearing().then((b) => {
                    onNodeUpdate(e.node.latLon.lat, e.node.latLon.lon, b);
                });
            }
        });

        viewer.on('bearing', (e: any) => {
            const b = e.bearing;
            viewer.getCenter().then((c: number[]) => {
                // c is likely [lng, lat] or [lat, lng], in Mapillary v4 center isn't always node center
            });
        });

        // Cleanup
        return () => {
            // @ts-ignore
            viewerRef.current?.off('node', handleNodeChanged);
            // @ts-ignore
            viewerRef.current?.off('bearing', handleBearingChanged);
        };
       // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [onNodeUpdate]);


    // Handlers
    const toggleMaximize = () => {
        setIsMaximized(!isMaximized);
        // need to resize mapillary
        setTimeout(() => {
            if (viewerRef.current) viewerRef.current.resize();
        }, 100);
    };

    const containerStyle: React.CSSProperties = isMaximized
        ? {
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              zIndex: 1000,
              backgroundColor: '#000',
          }
        : {
              position: 'absolute',
              bottom: '20px',
              left: '20px',
              width: '400px',
              height: '300px',
              zIndex: 100,
              borderRadius: '8px',
              overflow: 'hidden',
              boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
              border: '2px solid rgba(255,255,255,0.2)',
          };

    return (
        <div style={containerStyle}>
            {/* Window Controls Overlay */}
            <div
                style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: '32px',
                    background: 'linear-gradient(to bottom, rgba(0,0,0,0.8), rgba(0,0,0,0))',
                    display: 'flex',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    padding: '0 8px',
                    zIndex: 2,
                    pointerEvents: 'none',
                }}
            >
                <div style={{ pointerEvents: 'auto', display: 'flex', gap: '8px' }}>
                    <button
                        onClick={toggleMaximize}
                        style={{
                            background: 'rgba(255,255,255,0.2)',
                            border: 'none',
                            color: 'white',
                            cursor: 'pointer',
                            borderRadius: '4px',
                            padding: '4px 8px',
                            fontSize: '12px',
                        }}
                    >
                        {isMaximized ? 'Minimize' : 'Maximize'}
                    </button>
                    <button
                        onClick={onClose}
                        style={{
                            background: 'rgba(255,0,0,0.6)',
                            border: 'none',
                            color: 'white',
                            cursor: 'pointer',
                            borderRadius: '4px',
                            padding: '4px 8px',
                            fontSize: '12px',
                        }}
                    >
                        Close
                    </button>
                </div>
            </div>

            {/* Viewer Container */}
            <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
        </div>
    );
};

export default MapillaryViewer;
