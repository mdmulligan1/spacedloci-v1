import React, { useState, useEffect, useCallback } from 'react';
import { useAppStore, MobileCard } from '../../store/store';
import { X, Trash2, Edit3, Search, ChevronLeft, ChevronRight, Upload, Pencil, Filter } from 'lucide-react';
import ImagePickerBox from './ImagePickerBox';
import { State } from 'ts-fsrs';
import { isCardDueNow } from '../../utils/fsrs';

interface BrowseModalProps {
    open: boolean;
    onClose: () => void;
}

const BrowseModal: React.FC<BrowseModalProps> = ({ open, onClose }) => {
    const cards = useAppStore(s => s.cards);
    const updateCard = useAppStore(s => s.updateCard);
    const deleteCard = useAppStore(s => s.deleteCard);

    const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
    const [filter, setFilter] = useState<'all' | 'due'>('all');
    const [isDeleting, setIsDeleting] = useState(false);

    // Editing state for the selected card
    const [editFront, setEditFront] = useState('');
    const [editBack, setEditBack] = useState('');
    const [editLocation, setEditLocation] = useState('');
    const [editNotes, setEditNotes] = useState('');
    const [editFrontImage, setEditFrontImage] = useState<string | null>(null);
    const [editBackImage, setEditBackImage] = useState<string | null>(null);

    const filteredCards = filter === 'due' 
        ? cards.filter(c => isCardDueNow(c.fsrsData)) 
        : cards;

    const selectedCard = cards.find(c => c.id === selectedCardId) || null;

    useEffect(() => {
        if (open && cards.length > 0 && !selectedCardId) {
            setSelectedCardId(cards[0].id);
        }
    }, [open, cards, selectedCardId]);

    useEffect(() => {
        if (selectedCard) {
            setEditFront(selectedCard.front || '');
            setEditBack(selectedCard.back || '');
            setEditLocation(selectedCard.location || '');
            setEditNotes(selectedCard.notes || '');
            setEditFrontImage(selectedCard.front_image_url || null);
            setEditBackImage(selectedCard.back_image_url || null);
        }
    }, [selectedCardId]);

    const handleUpdate = (updates: Partial<MobileCard>) => {
        if (selectedCardId) {
            updateCard(selectedCardId, updates);
        }
    };

    const handleDelete = () => {
        if (selectedCardId) {
            if (window.confirm('Delete this card?')) {
                deleteCard(selectedCardId);
                setSelectedCardId(cards[0]?.id || null);
            }
        }
    };

    // Keyboard listener for Backspace
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (!open || !selectedCardId) return;
            // Only trigger if not typing in an input/textarea
            if (e.key === 'Backspace' && e.target instanceof HTMLElement && !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
                handleDelete();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open, selectedCardId, cards]);

    if (!open) return null;

    return (
        <div style={styles.overlay} onClick={onClose}>
            <div style={styles.modal} onClick={e => e.stopPropagation()}>
                {/* Top Header Row */}
                <div style={styles.topBar}>
                    <div style={styles.headerLeft}>
                        Browse Cards ({filteredCards.length})
                        <button 
                            style={{
                                ...styles.filterBtn,
                                color: filter === 'due' ? '#fbbf24' : 'rgba(255,255,255,0.4)',
                                borderColor: filter === 'due' ? '#fbbf24' : 'rgba(255,255,255,0.1)',
                            }} 
                            onClick={() => setFilter(f => f === 'all' ? 'due' : 'all')}
                        >
                            <Filter size={14} style={{ marginRight: 6 }} />
                            {filter === 'due' ? 'Showing Due' : 'All Cards'}
                        </button>
                    </div>
                    <div style={styles.headerRight}>
                        <button style={styles.deleteBtn} onClick={handleDelete}>
                            Delete card
                        </button>
                        <button style={styles.closeBtn} onClick={onClose}>
                            <X size={20} />
                        </button>
                    </div>
                </div>

                <div style={styles.content}>
                    {/* Left Sidebar: Card List */}
                    <div style={styles.sidebar}>
                        {filteredCards.length === 0 ? (
                            <div style={styles.empty}>{filter === 'due' ? 'No cards due for review.' : 'No cards found.'}</div>
                        ) : (
                            filteredCards.map(card => (
                                <div 
                                    key={card.id} 
                                    style={{
                                        ...styles.listItem,
                                        backgroundColor: selectedCardId === card.id ? 'rgba(255, 255, 255, 0.05)' : 'transparent',
                                        borderLeft: selectedCardId === card.id ? '3px solid #b48600' : `3px solid ${getStateColor(card.fsrsData.state)}`,
                                    }}
                                    onClick={() => setSelectedCardId(card.id)}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                        <div style={styles.itemTitle}>{card.front}</div>
                                        {isCardDueNow(card.fsrsData) && (
                                            <div style={styles.dueBadge}>DUE</div>
                                        )}
                                    </div>
                                    <div style={styles.itemSubtitle}>{card.back || 'No description'}</div>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Right Panel: Card Editor */}
                    <div style={styles.editor}>
                        {selectedCard ? (
                            <div style={styles.form}>
                                <div style={styles.sectionLabel}>FRONT SIDE</div>
                                <div style={styles.fieldRow}>
                                    <input
                                        style={styles.input}
                                        value={editFront}
                                        onChange={e => {
                                            setEditFront(e.target.value);
                                            handleUpdate({ front: e.target.value });
                                        }}
                                        placeholder="Card front"
                                    />
                                    <ImagePickerBox 
                                        watchText={editFront} 
                                        initialImageUrl={editFrontImage}
                                        onImageChange={(url) => {
                                            setEditFrontImage(url);
                                            handleUpdate({ front_image_url: url || undefined });
                                        }}
                                    />
                                </div>

                                <div style={{ height: 40 }} />

                                <div style={styles.sectionLabel}>BACK SIDE</div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                                    <div style={styles.fieldRow}>
                                        <input
                                            style={styles.input}
                                            value={editBack}
                                            onChange={e => {
                                                setEditBack(e.target.value);
                                                handleUpdate({ back: e.target.value });
                                            }}
                                            placeholder="Time (e.g. 1916)"
                                        />
                                        <ImagePickerBox 
                                            watchText={editBack} 
                                            initialImageUrl={editBackImage}
                                            onImageChange={(url) => {
                                                setEditBackImage(url);
                                                handleUpdate({ back_image_url: url || undefined });
                                            }}
                                        />
                                    </div>
                                    
                                    <input
                                        style={styles.input}
                                        value={editLocation}
                                        onChange={e => {
                                            setEditLocation(e.target.value);
                                            handleUpdate({ location: e.target.value });
                                        }}
                                        placeholder="Location"
                                    />
                                    
                                    <textarea
                                        style={{ ...styles.input, resize: 'none', height: 120 }}
                                        value={editNotes}
                                        onChange={e => {
                                            setEditNotes(e.target.value);
                                            handleUpdate({ notes: e.target.value });
                                        }}
                                        placeholder="Detailed description or notes..."
                                    />
                                </div>
                            </div>
                        ) : (
                            <div style={styles.emptyCenter}>Select a card to view or edit details.</div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

const getStateColor = (state: State): string => {
    switch (state) {
        case State.New: return '#60a5fa';
        case State.Learning:
        case State.Relearning: return '#f87171';
        case State.Review: return '#4ade80';
        default: return 'transparent';
    }
};

const styles: Record<string, React.CSSProperties> = {
    overlay: {
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.9)',
        backdropFilter: 'blur(20px)',
        zIndex: 1000,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '20px',
    },
    modal: {
        background: '#121214',
        borderRadius: '24px',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        width: '100%',
        maxWidth: '1000px',
        height: '85vh',
        display: 'flex', flexDirection: 'column',
        boxShadow: '0 50px 120px -20px rgba(0, 0, 0, 1)',
        overflow: 'hidden',
    },
    topBar: {
        padding: '0 32px',
        height: '72px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: 'rgba(255, 255, 255, 0.01)',
    },
    headerLeft: {
        fontSize: '16px', fontWeight: 700, color: '#f5f5f7',
        display: 'flex', alignItems: 'center', gap: '16px',
    },
    filterBtn: {
        background: 'transparent',
        border: '1px solid',
        borderRadius: '8px',
        padding: '4px 10px',
        fontSize: '12px',
        fontWeight: 600,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        transition: 'all 0.2s',
    },
    dueBadge: {
        fontSize: '9px',
        fontWeight: 900,
        backgroundColor: '#b48600',
        color: '#fff',
        padding: '2px 4px',
        borderRadius: '4px',
        marginLeft: '8px',
    },
    headerRight: {
        width: '240px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 16,
    },
    deleteBtn: {
        background: 'transparent', border: 'none',
        color: 'rgba(255, 255, 255, 0.8)', fontSize: '15px', fontWeight: 600,
        cursor: 'pointer', transition: 'color 0.2s',
    },
    closeBtn: {
        background: 'transparent', border: 'none',
        color: 'rgba(255, 255, 255, 0.4)', cursor: 'pointer',
        padding: '8px', display: 'flex', alignItems: 'center',
    },
    content: {
        flex: 1, display: 'flex', overflow: 'hidden',
    },
    sidebar: {
        width: '300px',
        borderRight: '1px solid rgba(255, 255, 255, 0.05)',
        overflowY: 'auto',
        background: 'rgba(255, 255, 255, 0.01)',
    },
    editor: {
        flex: 1, overflowY: 'auto', padding: '48px',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
    },
    listItem: {
        padding: '20px 24px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.03)',
        cursor: 'pointer',
        transition: 'all 0.2s',
    },
    itemTitle: {
        fontSize: '14px', fontWeight: 600, color: '#f5f5f7',
        marginBottom: '6px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
    },
    itemSubtitle: {
        fontSize: '12px', color: 'rgba(255, 255, 255, 0.4)',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
    },
    sectionLabel: {
        fontSize: '11px', fontWeight: 800, color: 'rgba(255, 255, 255, 0.25)',
        letterSpacing: '0.1em', marginBottom: '16px',
    },
    fieldRow: {
        display: 'flex', gap: '24px', alignItems: 'flex-start', width: '100%',
    },
    input: {
        flex: 1, background: '#1c1c1e',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '12px', padding: '14px 18px',
        color: '#f5f5f7', fontSize: '15px', outline: 'none',
        fontFamily: 'inherit', transition: 'border-color 0.2s',
    },
    empty: {
        padding: '60px 24px', textAlign: 'center',
        color: 'rgba(255, 255, 255, 0.2)', fontSize: '14px',
    },
    emptyCenter: {
        height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'rgba(255, 255, 255, 0.2)', fontSize: '16px',
    },
    form: {
        width: '100%', maxWidth: '600px',
    }
};

export default BrowseModal;
