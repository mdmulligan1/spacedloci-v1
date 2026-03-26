import React, { useState, useEffect } from 'react';
import { useAppStore, MobileCard } from '../../store/store';
import { previewIntervals } from '../../utils/fsrs';
import { ChevronRight, X } from 'lucide-react';

const ReviewOverlay: React.FC = () => {
    const isActive = useAppStore(s => s.reviewState.isActive);
    const currentCardId = useAppStore(s => s.reviewState.currentCardId);
    const cards = useAppStore(s => s.cards);
    const updateCardReview = useAppStore(s => s.updateCardReview);
    const revealAnswer = useAppStore(s => s.revealAnswer);
    const nextCard = useAppStore(s => s.nextCard);
    const exitReview = useAppStore(s => s.exitReview);

    const [isShowingAnswer, setIsShowingAnswer] = useState(false);

    const activeCard = cards.find(c => c.id === currentCardId);

    // Reset showing answer when card changes
    useEffect(() => {
        setIsShowingAnswer(false);
    }, [currentCardId]);

    if (!isActive || !activeCard) return null;

    const intervals = previewIntervals(activeCard.fsrsData);

    const handleRating = (rating: number) => {
        updateCardReview(activeCard.id, rating);
        nextCard();
    };

    return (
        <div style={styles.overlay}>
            {/* Top Close Button */}
            <button style={styles.closeBtn} onClick={exitReview}>
                <X size={24} />
            </button>

            {/* Top Queue - Hidden as per user request */}
            <div style={styles.topQueue}>
                {/* <ReviewQueue cards={cards} currentCardId={currentCardId} /> */}
            </div>

            {/* Center Card */}
            <div style={styles.centerContainer}>
                <div 
                    style={{
                        ...styles.card,
                        transform: isShowingAnswer ? 'rotateY(10deg)' : 'rotateY(0deg)',
                    }}
                    onClick={async () => {
                        if (!isShowingAnswer) {
                            setIsShowingAnswer(true);
                            await revealAnswer();
                        }
                    }}
                >
                    {/* Front side content */}
                    {!isShowingAnswer ? (
                        <div style={styles.cardSide}>
                            {activeCard.front_image_url && (
                                <img src={activeCard.front_image_url} style={styles.image} alt="Card Front" />
                            )}
                            <div style={styles.frontText}>{activeCard.front}</div>
                            <div style={styles.clickPrompt}>Click to show answer</div>
                        </div>
                    ) : (
                        <div style={styles.cardSide}>
                            <div style={styles.frontSummary}>{activeCard.front}</div>
                            <div style={styles.divider} />
                            {activeCard.back_image_url && (
                                <img src={activeCard.back_image_url} style={styles.image} alt="Card Back" />
                            )}
                            <div style={styles.backText}>{activeCard.back}</div>
                            {activeCard.location && (
                                <div style={styles.metaText}>📍 {activeCard.location}</div>
                            )}
                            {activeCard.notes && (
                                <div style={styles.notesText}>{activeCard.notes}</div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Buttons */}
            {isShowingAnswer && (
                <div style={styles.bottomButtons}>
                    <button style={styles.ratingBtn} onClick={() => handleRating(1)}>
                        <div style={styles.interval}>{intervals.again}</div>
                        <div style={styles.ratingLabel}>Again</div>
                    </button>
                    <button style={styles.ratingBtn} onClick={() => handleRating(2)}>
                        <div style={styles.interval}>{intervals.hard}</div>
                        <div style={styles.ratingLabel}>Hard</div>
                    </button>
                    <button style={styles.ratingBtn} onClick={() => handleRating(3)}>
                        <div style={styles.interval}>{intervals.good}</div>
                        <div style={styles.ratingLabel}>Good</div>
                    </button>
                    <button style={styles.ratingBtn} onClick={() => handleRating(4)}>
                        <div style={styles.interval}>{intervals.easy}</div>
                        <div style={styles.ratingLabel}>Easy</div>
                    </button>
                </div>
            )}
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    overlay: {
        position: 'absolute',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        display: 'flex', flexDirection: 'column',
        zIndex: 9999,
        pointerEvents: 'auto',
    },
    closeBtn: {
        position: 'absolute', top: 20, right: 20,
        background: 'rgba(255, 255, 255, 0.1)',
        border: 'none', borderRadius: '50%',
        color: '#fff', cursor: 'pointer',
        width: 44, height: 44,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        backdropFilter: 'blur(10px)',
        pointerEvents: 'auto',
    },
    topQueue: {
        height: '0px', width: '100%', pointerEvents: 'none',
    },
    centerContainer: {
        flex: 1,
        minHeight: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '10px',
        pointerEvents: 'auto',
    },
    card: {
        width: '100%', maxWidth: '600px',
        minHeight: '150px',
        maxHeight: '100%',
        overflowY: 'auto',
        background: 'rgba(28, 28, 30, 0.95)',
        backdropFilter: 'blur(20px)',
        borderRadius: '24px',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        display: 'flex', flexDirection: 'column',
        padding: '16px',
        cursor: 'pointer',
        transition: 'all 0.3s ease',
        boxShadow: '0 40px 100px -20px rgba(0,0,0,0.8)',
        pointerEvents: 'auto',
    },
    cardSide: {
        display: 'flex', flexDirection: 'column', gap: '16px', height: '100%',
    },
    image: {
        width: '100%', maxHeight: '120px', objectFit: 'contain',
        borderRadius: '12px', background: '#000',
    },
    frontText: {
        fontSize: '22px', fontWeight: 800, textAlign: 'center', color: '#fff',
        margin: '5px 0',
    },
    frontSummary: {
        fontSize: '16px', fontWeight: 600, color: 'rgba(255,255,255,0.5)', textAlign: 'center',
    },
    divider: {
        height: '1px', background: 'rgba(255,255,255,0.1)', width: '100%',
    },
    backText: {
        fontSize: '20px', fontWeight: 700, textAlign: 'center', color: '#4ade80',
    },
    metaText: {
        fontSize: '15px', color: 'rgba(255,255,255,0.6)', textAlign: 'center',
    },
    notesText: {
        fontSize: '12px', color: 'rgba(255,255,255,0.4)', textAlign: 'center', fontStyle: 'italic',
    },
    clickPrompt: {
        marginTop: 'auto', textAlign: 'center', fontSize: '10px', color: 'rgba(255,255,255,0.3)',
        letterSpacing: '0.1em', fontWeight: 700, textTransform: 'uppercase',
    },
    bottomButtons: {
        height: '80px',
        display: 'flex', gap: '12px', justifyContent: 'center', padding: '0 20px 20px',
        pointerEvents: 'auto',
    },
    ratingBtn: {
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '12px',
        padding: '8px 16px',
        minWidth: '80px',
        cursor: 'pointer',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
        transition: 'all 0.2s ease',
    },
    interval: {
        fontSize: '12px', color: 'rgba(255,255,255,0.4)', fontWeight: 700,
    },
    ratingLabel: {
        fontSize: '15px', color: '#fff', fontWeight: 700,
    }
};

export default ReviewOverlay;
