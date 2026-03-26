import React, { useState, useEffect } from 'react';
import { getImageByTitle } from '../../services/wikiMediaService';

interface CachableWikiImageProps {
    pageTitle?: string;
    alt?: string;
    style?: React.CSSProperties;
    placeholderColor?: string;
}

const CachableWikiImage: React.FC<CachableWikiImageProps> = ({ 
    pageTitle, 
    alt = "Wiki Image", 
    style, 
    placeholderColor = '#2a2a2d' 
}) => {
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [error, setError] = useState(false);
    const [loading, setLoading] = useState(false);

    const loadImage = async () => {
        if (!pageTitle) return;
        setLoading(true);
        setError(false);
        try {
            const url = await getImageByTitle(pageTitle);
            if (url) {
                setImageUrl(url);
            } else {
                setError(true);
            }
        } catch (err) {
            console.error('Failed to load wiki image:', err);
            setError(true);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadImage();
        // Cleanup if necessary (URL.revokeObjectURL is handled inside service if we want, 
        // but here we just let it stay for the session or manage it better)
    }, [pageTitle]);

    if (!pageTitle || error) {
        return (
            <div 
                style={{ 
                    ...style, 
                    backgroundColor: placeholderColor, 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    borderRadius: 8,
                    fontSize: 10,
                    color: 'rgba(255,255,255,0.2)'
                }}
                onClick={loadImage}
                title={error ? "Click to retry" : ""}
            >
                {error ? "Retry" : ""}
            </div>
        );
    }

    if (loading && !imageUrl) {
        return (
            <div style={{ ...style, backgroundColor: placeholderColor, borderRadius: 8 }} />
        );
    }

    return (
        <img 
            src={imageUrl || ''} 
            alt={alt} 
            style={{ ...style, objectFit: 'cover', borderRadius: 8 }} 
            onError={() => setError(true)}
        />
    );
};

export default CachableWikiImage;
