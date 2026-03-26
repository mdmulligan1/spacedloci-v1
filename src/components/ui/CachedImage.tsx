import React, { useState, useEffect } from 'react';
import { mediaCache } from '../../utils/mediaCache';

interface CachedImageProps {
    src: string;
    alt?: string;
    style?: React.CSSProperties;
    className?: string;
    fallback?: React.ReactNode;
}

/**
 * CachedImage Component
 * Implements the "Lazy Sync" model: 
 * 1. Checks IndexedDB for a local Blob.
 * 2. If found, displays it instantly.
 * 3. If not found, loads from URL and saves to IndexedDB for next time.
 */
const CachedImage: React.FC<CachedImageProps> = ({ src, alt, style, className, fallback }) => {
    const [displayUrl, setDisplayUrl] = useState<string | null>(null);
    const [error, setError] = useState(false);

    useEffect(() => {
        let isMounted = true;
        const load = async () => {
            if (!src) return;
            
            try {
                // 1. Try Cache
                const cached = await mediaCache.getMedia(src);
                if (cached && isMounted) {
                    setDisplayUrl(cached);
                    return;
                }

                // 2. Cache Miss -> Use original URL
                if (isMounted) setDisplayUrl(src);

                // 3. Background Cache
                mediaCache.fetchAndCache(src);
            } catch (err) {
                console.error('CachedImage: Load failed', src, err);
                if (isMounted) setError(true);
            }
        };

        load();
        return () => { isMounted = false; };
    }, [src]);

    if (!displayUrl || error) {
        return fallback ? <>{fallback}</> : <div style={{ ...style, background: '#333' }} className={className} />;
    }

    return (
        <img 
            src={displayUrl} 
            alt={alt} 
            style={style} 
            className={className} 
            onError={() => setError(true)}
        />
    );
};

export default CachedImage;
