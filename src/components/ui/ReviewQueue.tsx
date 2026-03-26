import React from 'react';
import { MobileCard } from '../../store/store';
import { isCardDueNow } from '../../utils/fsrs';
import { State } from 'ts-fsrs';

interface ReviewQueueProps {
    cards: MobileCard[];
    currentCardId: string | null;
}

const ReviewQueue: React.FC<ReviewQueueProps> = ({ cards, currentCardId }) => {
    const now = new Date();
    
    // Sort cards for the queue: Due first, then New, then future
    // For simplicity, we'll just show the next 7-8 cards in the stack
    const sortedCards = [...cards].sort((a, b) => {
        const aDue = a.fsrsData.due.getTime();
        const bDue = b.fsrsData.due.getTime();
        return aDue - bDue;
    });

    // Find the current card in the sorted list to prioritize it or its surroundings
    const currentIndex = sortedCards.findIndex(c => c.id === currentCardId);
    const displayCards = sortedCards.slice(Math.max(0, currentIndex), Math.max(0, currentIndex) + 8);

    return (
        <div style={styles.container}>
            <div style={styles.stackWrapper}>
                {displayCards.reverse().map((card, index) => {
                    const reverseIndex = displayCards.length - 1 - index;
                    const isCurrent = card.id === currentCardId;
                    
                    // "3D" stack effect
                    const translateX = reverseIndex * 25;
                    const translateZ = -reverseIndex * 30;
                    const opacity = 1 - (reverseIndex * 0.12);
                    
                    return (
                        <div 
                            key={card.id}
                            style={{
                                ...styles.cardItem,
                                transform: `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(-15deg)`,
                                opacity,
                                zIndex: 100 - reverseIndex,
                                borderColor: getBorderColor(card.fsrsData.state),
                                boxShadow: isCurrent ? '0 0 20px rgba(180, 134, 0, 0.4)' : 'none',
                            }}
                        >
                            <div style={styles.label}>
                                {getIntervalLabel(card, now)}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

const getBorderColor = (state: State): string => {
    switch (state) {
        case State.New: return '#60a5fa'; // Blue
        case State.Learning:
        case State.Relearning: return '#f87171'; // Red
        case State.Review: return '#4ade80'; // Green
        default: return '#ffffff';
    }
};

const getIntervalLabel = (card: MobileCard, now: Date): string => {
    if (card.fsrsData.state === State.New) return 'New';
    if (card.fsrsData.due.getTime() <= now.getTime()) return 'Due';
    
    const diffMs = card.fsrsData.due.getTime() - now.getTime();
    const diffMin = Math.round(diffMs / 60000);
    const diffDay = Math.round(diffMs / 86400000);
    
    if (diffMin < 60) return `${diffMin}m`;
    if (diffDay < 1) return '<1d';
    return `${diffDay} day`;
};

const styles: Record<string, React.CSSProperties> = {
    container: {
        width: '100%',
        height: '140px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        perspective: '1000px',
        paddingTop: '20px',
        pointerEvents: 'none',
    },
    stackWrapper: {
        position: 'relative',
        width: '100px',
        height: '120px',
        transformStyle: 'preserve-3d',
    },
    cardItem: {
        position: 'absolute',
        width: '80px',
        height: '110px',
        background: 'rgba(20, 20, 24, 0.8)',
        backdropFilter: 'blur(8px)',
        border: '3px solid',
        borderRadius: '12px',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        paddingBottom: '12px',
        transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
    },
    label: {
        fontSize: '13px',
        fontWeight: 800,
        color: '#fff',
        textShadow: '0 2px 4px rgba(0,0,0,0.5)',
    }
};

export default ReviewQueue;
