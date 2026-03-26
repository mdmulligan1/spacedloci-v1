import React, { useState, useEffect, useRef, useCallback } from 'react';
import { fetchWikipediaImage } from '../../utils/wikipedia';
import DrawingCanvasModal from './DrawingCanvasModal';

interface ImagePickerBoxProps {
    /** The query text watched to auto-fetch an image */
    watchText: string;
    /** Optional initial image URL */
    initialImageUrl?: string | null;
    /** Callback when image changes */
    onImageChange?: (url: string | null) => void;
    /** Callback when Wikipedia page title changes */
    onWikiTitleChange?: (title: string | null) => void;
}

type Mode = 'idle' | 'search';

const DEBOUNCE_MS = 800;

const ImagePickerBox: React.FC<ImagePickerBoxProps> = ({ watchText, initialImageUrl, onImageChange, onWikiTitleChange }) => {
    const [imageUrl, setImageUrl] = useState<string | null>(initialImageUrl || null);

    useEffect(() => {
        if (initialImageUrl !== undefined) {
            setImageUrl(initialImageUrl);
        }
    }, [initialImageUrl]);

    const updateImage = (url: string | null, title: string | null = null) => {
        setImageUrl(url);
        onImageChange?.(url);
        if (title !== undefined) {
            onWikiTitleChange?.(title);
        }
    };

    const [loading, setLoading] = useState(false);
    const [offset, setOffset] = useState(0);
    const [mode, setMode] = useState<Mode>('idle');
    const [searchQuery, setSearchQuery] = useState('');
    const [searching, setSearching] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isDrawingModalOpen, setIsDrawingModalOpen] = useState(false);

    // File attach
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Auto-fetch on watchText change (debounced)
    const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(() => {
        if (!watchText.trim()) {
            setImageUrl(null);
            setOffset(0);
            return;
        }
        if (debounceTimer.current) clearTimeout(debounceTimer.current);
        debounceTimer.current = setTimeout(async () => {
            if (initialImageUrl) return; // Don't auto-fetch if we already have an initial image (editing)
            setLoading(true);
            setOffset(0);
            const { imageUrl, pageTitle } = await fetchWikipediaImage(watchText.trim(), 0);
            updateImage(imageUrl, pageTitle);
            setLoading(false);
        }, DEBOUNCE_MS);
        return () => {
            if (debounceTimer.current) clearTimeout(debounceTimer.current);
        };
    }, [watchText]);

    // Fetch at a specific offset (prev/next)
    const fetchAtOffset = useCallback(async (newOffset: number) => {
        if (!watchText.trim() && !searchQuery.trim()) return;
        setLoading(true);
        const q = searchQuery.trim() || watchText.trim();
        const { imageUrl, pageTitle } = await fetchWikipediaImage(q, newOffset);
        updateImage(imageUrl, pageTitle);
        setLoading(false);
        setOffset(newOffset);
    }, [watchText, searchQuery]);

    const handlePrev = () => {
        const newOffset = Math.max(0, offset - 1);
        fetchAtOffset(newOffset);
    };

    const handleNext = () => {
        fetchAtOffset(offset + 1);
    };

    // Search submit
    const handleSearch = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!searchQuery.trim()) return;
        setSearching(true);
        setOffset(0);
        const { imageUrl, pageTitle } = await fetchWikipediaImage(searchQuery.trim(), 0);
        updateImage(imageUrl, pageTitle);
        setSearching(false);
        setMode('idle');
    };

    // File attach
    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            updateImage(ev.target?.result as string);
            setMode('idle');
        };
        reader.readAsDataURL(file);
        // Reset so same file can be chosen again
        e.target.value = '';
    };

    // ── Render ──────────────────────────────────────────────────────────────

    if (mode === 'search') {
        return (
            <div style={styles.box}>
                <form onSubmit={handleSearch} style={{ display: 'flex', flexDirection: 'column', gap: 4, width: '100%' }}>
                    <input
                        autoFocus
                        style={styles.searchInput}
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        placeholder="Search Wikipedia…"
                    />
                    <div style={{ display: 'flex', gap: 4 }}>
                        <button type="submit" style={styles.tinyBtn} disabled={searching}>
                            {searching ? '…' : 'Go'}
                        </button>
                        <button type="button" style={styles.tinyBtnGhost} onClick={() => setMode('idle')}>✕</button>
                    </div>
                </form>
            </div>
        );
    }

    // Default / idle mode — show the square thumbnail with action bar
    return (
        <div style={styles.container}>
            {/* Thumbnail / placeholder */}
            <div 
                style={{ ...styles.box, cursor: imageUrl ? 'pointer' : 'default' }}
                onClick={() => { if (imageUrl) setIsFullscreen(true); }}
            >
                {loading ? (
                    <div style={styles.spinner} />
                ) : imageUrl ? (
                    <img src={imageUrl} alt="preview" style={styles.img} />
                ) : (
                    <span style={styles.placeholder}>
                        <span style={{ color: '#555', fontSize: 9 }}>Q</span>
                        <span style={{ color: '#888', fontSize: 9, marginLeft: 2 }}>Wi</span>
                    </span>
                )}
            </div>

            {/* Action bar below the box */}
            <div style={styles.bar}>
                {/* Search */}
                <button
                    style={styles.iconBtn}
                    title="Search Wikipedia"
                    onClick={() => setMode('search')}
                >
                    <svg width="10" height="10" viewBox="0 0 16 16" fill="none">
                        <circle cx="6.5" cy="6.5" r="5" stroke="#aaa" strokeWidth="1.8" />
                        <line x1="10.5" y1="10.5" x2="14.5" y2="14.5" stroke="#aaa" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                </button>

                {/* Prev */}
                <button style={styles.iconBtn} title="Previous image" onClick={handlePrev} disabled={offset === 0}>
                    <svg width="10" height="10" viewBox="0 0 16 16" fill="none">
                        <polyline points="10,3 5,8 10,13" stroke={offset === 0 ? '#444' : '#aaa'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </button>

                {/* Next */}
                <button style={styles.iconBtn} title="Next image" onClick={handleNext} disabled={loading}>
                    <svg width="10" height="10" viewBox="0 0 16 16" fill="none">
                        <polyline points="6,3 11,8 6,13" stroke={loading ? '#444' : '#aaa'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </button>

                {/* Draw */}
                <button style={styles.iconBtn} title="Draw on canvas" onClick={() => setIsDrawingModalOpen(true)}>
                    <svg width="10" height="10" viewBox="0 0 16 16" fill="none">
                        <path d="M2 12 L10 4 L13 7 L5 15 Z" stroke="#aaa" strokeWidth="1.6" strokeLinejoin="round" fill="none" />
                        <line x1="8" y1="6" x2="11" y2="9" stroke="#aaa" strokeWidth="1.4" />
                        <line x1="2" y1="14" x2="5" y2="15" stroke="#aaa" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                </button>

                {/* Attach */}
                <button style={styles.iconBtn} title="Attach image from computer" onClick={() => fileInputRef.current?.click()}>
                    <svg width="10" height="10" viewBox="0 0 16 16" fill="none">
                        <path d="M3 8 L8 3 L13 8" stroke="#aaa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                        <line x1="8" y1="3" x2="8" y2="13" stroke="#aaa" strokeWidth="1.8" strokeLinecap="round" />
                        <line x1="2" y1="14" x2="14" y2="14" stroke="#aaa" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                </button>

                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                />
            </div>

            {/* Drawing Modal */}
            <DrawingCanvasModal
                open={isDrawingModalOpen}
                onClose={() => setIsDrawingModalOpen(false)}
                onSave={(dataUrl) => {
                    updateImage(dataUrl);
                    setIsDrawingModalOpen(false);
                }}
            />

            {/* Fullscreen Lightbox */}
            {isFullscreen && imageUrl && (
                <div style={styles.lightboxOverlay} onClick={() => setIsFullscreen(false)}>
                    <div style={styles.lightboxContent} onClick={e => e.stopPropagation()}>
                        <button style={styles.lightboxClose} onClick={() => setIsFullscreen(false)}>✕</button>
                        <img src={imageUrl} alt="fullscreen preview" style={styles.lightboxImg} />
                    </div>
                </div>
            )}
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    container: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        flexShrink: 0,
        gap: 4,
    },
    box: {
        width: 52,
        height: 52,
        background: '#2a2a2d',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 8,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        flexShrink: 0,
        position: 'relative',
    },
    img: {
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        borderRadius: 6,
    },
    placeholder: {
        display: 'flex',
        alignItems: 'center',
    },
    spinner: {
        width: 16,
        height: 16,
        border: '2px solid rgba(255,255,255,0.1)',
        borderTop: '2px solid #fbbf24',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite',
    },
    bar: {
        display: 'flex',
        gap: 2,
        alignItems: 'center',
    },
    iconBtn: {
        background: 'rgba(255,255,255,0.04)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 5,
        width: 18,
        height: 18,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        padding: 0,
    },
    searchInput: {
        background: '#1a1a1c',
        border: '1px solid rgba(255,255,255,0.15)',
        borderRadius: 5,
        color: '#f5f5f7',
        fontSize: 10,
        outline: 'none',
        padding: '3px 6px',
        width: '100%',
        boxSizing: 'border-box' as const,
    },
    tinyBtn: {
        background: '#b48600',
        border: 'none',
        borderRadius: 5,
        color: '#fff',
        fontSize: 10,
        fontWeight: 700,
        padding: '2px 6px',
        cursor: 'pointer',
    },
    tinyBtnGhost: {
        background: 'rgba(255,255,255,0.06)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: 5,
        color: '#aaa',
        fontSize: 10,
        padding: '2px 6px',
        cursor: 'pointer',
    },
    lightboxOverlay: {
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.85)',
        zIndex: 2000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    lightboxContent: {
        position: 'relative',
        maxWidth: '90vw',
        maxHeight: '90vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    lightboxImg: {
        maxWidth: '100%',
        maxHeight: '90vh',
        objectFit: 'contain',
        borderRadius: 8,
    },
    lightboxClose: {
        position: 'absolute',
        top: -12,
        right: -12,
        background: '#b48600',
        border: '2px solid #fff',
        color: '#fff',
        fontSize: 14,
        fontWeight: 'bold',
        width: 32,
        height: 32,
        borderRadius: '50%',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 0,
        boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
        zIndex: 2010,
    },
};

export default ImagePickerBox;
